import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { authenticateUser, registerUser } from '../services/authService.js';
import { createSession, destroySession, sessionCookieOptions, csrfCookieOptions, newCsrfToken } from '../services/sessionService.js';
import { consumeLoginAttempt } from '../services/rateLimitService.js';

function safeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    emailVerified: Boolean(user.email_verified),
    accountStatus: user.account_status,
  };
}

export async function csrfToken(req, res) {
  const token = newCsrfToken();
  res.cookie(env.csrfCookieName, token, csrfCookieOptions());
  res.json({ csrfToken: token });
}

export async function register(req, res, next) {
  try {
    const user = await registerUser(req.validatedBody);
    const sessionId = await createSession(user);
    res.cookie(env.sessionCookieName, sessionId, sessionCookieOptions());
    res.status(201).json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;
    const ipKey = req.ip.replace(/[^a-zA-Z0-9:.]/g, '_');
    const ipLimit = await consumeLoginAttempt(`ip:${ipKey}`);
    if (!ipLimit.allowed) {
      res.set('Retry-After', String(ipLimit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' });
    }

    const emailLimit = await consumeLoginAttempt(`email:${email}`);
    if (!emailLimit.allowed) {
      res.set('Retry-After', String(emailLimit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' });
    }

    const user = await authenticateUser({ email, password });
    const sessionId = await createSession(user);
    res.cookie(env.sessionCookieName, sessionId, sessionCookieOptions());
    res.json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await destroySession(req.cookies?.[env.sessionCookieName]);
  } catch (error) {
    return next(error);
  }
  res.clearCookie(env.sessionCookieName, { path: '/', httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax' });
  res.clearCookie(env.csrfCookieName, { path: '/', secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax' });
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: safeUser(req.user) });
}
