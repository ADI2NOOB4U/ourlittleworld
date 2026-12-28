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
  await redis.set(
    `session:${sessionId}`,
    JSON.stringify({ userId: user.id, username: user.username, email: user.email }),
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
  await redis.expire(`session:${sessionId}`, env.sessionTtlSeconds);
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
