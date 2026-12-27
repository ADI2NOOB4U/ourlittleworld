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
  return sessionId;
}

export async function getSession(sessionId) {
  if (!sessionId) return null;
  await redis.ping();
  const value = await redis.get(`session:${sessionId}`);
  if (!value) return null;
  await redis.expire(`session:${sessionId}`, env.sessionTtlSeconds);
  return JSON.parse(value);
}

export async function destroySession(sessionId) {
  if (!sessionId) return;
  await redis.ping();
  await redis.del(`session:${sessionId}`);
}
