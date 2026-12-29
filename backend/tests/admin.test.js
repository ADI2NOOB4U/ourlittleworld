import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/server.js';
import { redis } from '../src/config/redis.js';
import { dbPool } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { isAdminUser } from '../src/middleware/auth.js';
import { listUserActiveSessions } from '../src/services/sessionService.js';

test.after(async () => {
  redis.disconnect();
  await dbPool.end().catch(() => {});
});

test('isAdminUser requires verified email present in ADMIN_EMAILS allowlist', () => {
  const admins = ['owner@example.com'];
  assert.equal(isAdminUser({ email: 'owner@example.com', email_verified: 1 }, admins), true);
  assert.equal(isAdminUser({ email: 'OWNER@example.com', email_verified: true }, admins), true);
  assert.equal(isAdminUser({ email: 'owner@example.com', email_verified: 0 }, admins), false);
  assert.equal(isAdminUser({ email: 'user@example.com', email_verified: 1 }, admins), false);
  assert.equal(isAdminUser({ email: 'owner@example.com', email_verified: 1 }, []), false);
});

test('listUserActiveSessions returns safe metadata and never exposes raw session IDs', async () => {
  const mockRedis = {
    async ping() { return 'PONG'; },
    async smembers() { return ['super-secret-session-token-123']; },
    async get() {
      return JSON.stringify({
        userId: 'u-1',
        createdAt: '2026-12-28T10:00:00.000Z',
        lastSeenAt: '2026-12-28T11:00:00.000Z',
      });
    },
    async ttl() { return 3600; },
    async srem() { return 1; },
  };
  const sessions = await listUserActiveSessions('u-1', mockRedis);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].ttlSeconds, 3600);
  const serialized = JSON.stringify(sessions);
  assert.equal(serialized.includes('super-secret-session-token-123'), false);
  assert.match(sessions[0].fingerprint, /^[a-f0-9]{12}$/);
});

test('admin API enforces 401 unauthenticated, 403 ordinary user, and 200 admin with no secret fields', async () => {
  const origAdmins = env.adminEmails;
  const origRedisGet = redis.get;
  const origRedisMulti = redis.multi;
  const origRedisPing = redis.ping;
  const origRedisSet = redis.set;
  const origRedisExpire = redis.expire;
  const origRedisSmembers = redis.smembers;
  const origRedisTtl = redis.ttl;
  const origDbExecute = dbPool.execute;

  env.adminEmails = ['admin@example.com'];
  redis.ping = async () => 'PONG';
  redis.multi = () => {
    const commands = [];
    const transaction = {
      set: (...args) => { commands.push(['set', ...args]); return transaction; },
      expire: (...args) => { commands.push(['expire', ...args]); return transaction; },
      async exec() { return commands.map(() => [null, 'OK']); },
    };
    return transaction;
  };
  redis.set = async () => 'OK';
  redis.expire = async () => 1;
  redis.smembers = async () => ['secret-sid-abc'];
  redis.ttl = async () => 1800;
  redis.get = async (key) => {
    if (key === 'session:tok-user') return JSON.stringify({ userId: 'u-norm' });
    if (key === 'session:tok-admin') return JSON.stringify({ userId: 'u-admin' });
    if (key === 'session:secret-sid-abc') return JSON.stringify({ userId: 'u-norm', createdAt: '2026-12-28T10:00:00Z' });
    return null;
  };
  dbPool.execute = async (sql, params = []) => {
    const q = String(sql);
    if (q.includes('FROM users WHERE id = ?')) {
      if (params[0] === 'u-admin') {
        return [[{ id: 'u-admin', username: 'Admin', email: 'admin@example.com', email_verified: 1, account_status: 'active' }]];
      }
      return [[{ id: 'u-norm', username: 'User', email: 'user@example.com', email_verified: 1, account_status: 'active' }]];
    }
    if (q.includes('SELECT COUNT(*) AS total FROM users')) return [[{ total: 1 }]];
    if (q.includes('FROM users') && /LIMIT \d+ OFFSET \d+/.test(q)) {
      return [[{
        id: 'u-norm',
        username: 'User',
        email: 'user@example.com',
        auth_provider: 'password',
        email_verified: 1,
        account_status: 'active',
        created_at: '2026-12-20T00:00:00.000Z',
        last_login_at: '2026-12-28T09:00:00.000Z',
      }]];
    }
    if (q.includes('SELECT COUNT(*) AS total FROM login_activity')) return [[{ total: 1 }]];
    if (q.includes('FROM login_activity')) {
      return [[{
        id: 'ev-1',
        user_id: 'u-norm',
        email: 'user@example.com',
        event_type: 'login_success',
        ip_address: '127.0.0.1',
        user_agent: 'TestAgent',
        failure_reason: null,
        created_at: '2026-12-28T09:00:00.000Z',
      }]];
    }
    return [[]];
  };

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    // 1. Unauthenticated -> 401
    assert.equal((await fetch(`${baseUrl}/api/admin/users`)).status, 401);

    // 2. Ordinary user -> 403
    assert.equal((await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Cookie: `${env.sessionCookieName}=tok-user` },
    })).status, 403);

    // 3. Verified admin -> 200 and no sensitive fields
    const usersRes = await fetch(`${baseUrl}/api/admin/users?page=1&limit=10&search=user`, {
      headers: { Cookie: `${env.sessionCookieName}=tok-admin` },
    });
    assert.equal(usersRes.status, 200);
    const usersBody = await usersRes.json();
    assert.equal(usersBody.users.length, 1);
    assert.equal(usersBody.users[0].activeSessionCount, 1);
    const rawUsers = JSON.stringify(usersBody);
    for (const forbidden of ['password_hash', 'google_subject', 'secret-sid-abc', 'token_hash', 'code_hash']) {
      assert.equal(rawUsers.includes(forbidden), false, `Admin response leaked ${forbidden}`);
    }

    const actRes = await fetch(`${baseUrl}/api/admin/login-activity?page=1&limit=10`, {
      headers: { Cookie: `${env.sessionCookieName}=tok-admin` },
    });
    assert.equal(actRes.status, 200);
    const actBody = await actRes.json();
    assert.equal(actBody.events[0].eventType, 'login_success');
  } finally {
    env.adminEmails = origAdmins;
    redis.get = origRedisGet;
    redis.multi = origRedisMulti;
    redis.ping = origRedisPing;
    redis.set = origRedisSet;
    redis.expire = origRedisExpire;
    redis.smembers = origRedisSmembers;
    redis.ttl = origRedisTtl;
    dbPool.execute = origDbExecute;
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});
