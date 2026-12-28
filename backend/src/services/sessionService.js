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

export async function createSession(user) {
  await redis.ping();
  const sessionId = newSessionId();
  const nowIso = new Date().toISOString();
  await redis.set(
    `session:${sessionId}`,
    JSON.stringify({
      userId: user.id,
      username: user.username,
      email: user.email,
      createdAt: nowIso,
      lastSeenAt: nowIso,
    }),
    'EX',
    env.sessionTtlSeconds,
  );
  await redis.sadd(`user-sessions:${user.id}`, sessionId);
  await redis.expire(`user-sessions:${user.id}`, env.sessionTtlSeconds);
  return sessionId;
}

export async function getSession(sessionId) {
  if (!sessionId) return null;
  await redis.ping();
  const value = await redis.get(`session:${sessionId}`);
  if (!value) return null;
  const parsed = JSON.parse(value);
  parsed.lastSeenAt = new Date().toISOString();
  await redis.set(`session:${sessionId}`, JSON.stringify(parsed), 'EX', env.sessionTtlSeconds);
  if (parsed?.userId) {
    await redis.expire(`user-sessions:${parsed.userId}`, env.sessionTtlSeconds);
  }
  return parsed;
}

export async function destroySession(sessionId) {
  if (!sessionId) return;
  await redis.ping();
  const value = await redis.get(`session:${sessionId}`);
  await redis.del(`session:${sessionId}`);
  if (value) {
    try {
      const parsed = JSON.parse(value);
      if (parsed?.userId) await redis.srem(`user-sessions:${parsed.userId}`, sessionId);
    } catch {
      // Ignore malformed session payloads during cleanup
    }
  }
}

export async function revokeAllUserSessions(userId, client = redis) {
  if (!userId) return 0;
  await client.ping();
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
  await client.ping();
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
