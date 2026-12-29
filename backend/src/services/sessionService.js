import crypto from 'node:crypto';
import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    path: '/',
    maxAge: env.sessionTtlSeconds * 1000,
  };
}

export function csrfCookieOptions() {
  return {
    httpOnly: false,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    path: '/',
    maxAge: 2 * 60 * 60 * 1000,
  };
}

export function newSessionId() {
  return crypto.randomBytes(32).toString('base64url');
}

export function newCsrfToken() {
  return crypto.randomBytes(32).toString('base64url');
}

async function execTransaction(transaction) {
  const results = await transaction.exec();
  const failedCommand = results?.find(([error]) => error);
  if (failedCommand) throw failedCommand[0];
}

function canBatchSessionWrites(client) {
  return typeof client?.multi === 'function'
    && (client.status === undefined || client.status === 'ready');
}

export async function createSession(user, client = redis) {
  const sessionId = newSessionId();
  const nowIso = new Date().toISOString();
  const sessionValue = JSON.stringify({
    userId: user.id,
    username: user.username,
    email: user.email,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  });
  if (canBatchSessionWrites(client)) {
    const transaction = client.multi()
      .set(`session:${sessionId}`, sessionValue, 'EX', env.sessionTtlSeconds)
      .sadd(`user-sessions:${user.id}`, sessionId)
      .expire(`user-sessions:${user.id}`, env.sessionTtlSeconds);
    await execTransaction(transaction);
  } else {
    await client.set(`session:${sessionId}`, sessionValue, 'EX', env.sessionTtlSeconds);
    await client.sadd(`user-sessions:${user.id}`, sessionId);
    await client.expire(`user-sessions:${user.id}`, env.sessionTtlSeconds);
  }
  return sessionId;
}

export async function getSession(sessionId, client = redis) {
  if (!sessionId) return null;
  const value = await client.get(`session:${sessionId}`);
  if (!value) return null;
  const parsed = JSON.parse(value);
  parsed.lastSeenAt = new Date().toISOString();
  const sessionValue = JSON.stringify(parsed);
  if (canBatchSessionWrites(client)) {
    const transaction = client.multi()
      .set(`session:${sessionId}`, sessionValue, 'EX', env.sessionTtlSeconds);
    if (parsed?.userId) {
      transaction.expire(`user-sessions:${parsed.userId}`, env.sessionTtlSeconds);
    }
    await execTransaction(transaction);
  } else {
    await client.set(`session:${sessionId}`, sessionValue, 'EX', env.sessionTtlSeconds);
    if (parsed?.userId) {
      await client.expire(`user-sessions:${parsed.userId}`, env.sessionTtlSeconds);
    }
  }
  return parsed;
}

export async function destroySession(sessionId, client = redis) {
  if (!sessionId) return;
  const value = await client.get(`session:${sessionId}`);
  let userId = null;
  if (value) {
    try {
      userId = JSON.parse(value)?.userId || null;
    } catch {
      // Ignore malformed session payloads during cleanup
    }
  }
  if (canBatchSessionWrites(client)) {
    const transaction = client.multi().del(`session:${sessionId}`);
    if (userId) transaction.srem(`user-sessions:${userId}`, sessionId);
    await execTransaction(transaction);
  } else {
    await client.del(`session:${sessionId}`);
    if (userId) await client.srem(`user-sessions:${userId}`, sessionId);
  }
}

export async function revokeAllUserSessions(userId, client = redis) {
  if (!userId) return 0;
  const setKey = `user-sessions:${userId}`;
  const sessionIds = await client.smembers(setKey);
  if (Array.isArray(sessionIds) && sessionIds.length) {
    await client.del(...sessionIds.map((sid) => `session:${sid}`));
  }
  await client.del(setKey);
  return Array.isArray(sessionIds) ? sessionIds.length : 0;
}

/**
 * Returns safe, non-secret metadata for a user's active Redis sessions.
 * Never exposes raw sessionId tokens.
 */
export async function listUserActiveSessions(userId, client = redis) {
  if (!userId) return [];
  const setKey = `user-sessions:${userId}`;
  const sessionIds = await client.smembers(setKey);
  if (!Array.isArray(sessionIds) || !sessionIds.length) return [];

  const active = [];
  for (const sid of sessionIds) {
    const key = `session:${sid}`;
    const [raw, ttl] = await Promise.all([client.get(key), client.ttl(key)]);
    if (!raw || ttl <= 0) {
      await client.srem(setKey, sid).catch(() => {});
      continue;
    }
    try {
      const parsed = JSON.parse(raw);
      const fingerprint = crypto.createHash('sha256').update(sid).digest('hex').slice(0, 12);
      active.push({
        fingerprint,
        createdAt: parsed.createdAt || null,
        lastSeenAt: parsed.lastSeenAt || null,
        ttlSeconds: Number(ttl),
        expiresAt: new Date(Date.now() + Number(ttl) * 1000).toISOString(),
      });
    } catch {
      // Skip malformed session payloads
    }
  }
  return active;
}
