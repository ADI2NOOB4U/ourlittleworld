import { env } from '../config/env.js';
import { getSession } from '../services/sessionService.js';
import { findUserById } from '../models/userModel.js';

export async function requireAuth(req, res, next) {
  try {
    const sessionId = req.cookies?.[env.sessionCookieName];
    const session = await getSession(sessionId);
    if (!session) return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
    const user = await findUserById(session.userId);
    if (!user || user.account_status !== 'active') {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
    }
    if (!Boolean(user.email_verified) && req.method !== 'GET') {
      return res.status(403).json({ error: 'EMAIL_NOT_VERIFIED', message: 'Verify your email before managing websites or media' });
    }
    req.user = user;
    next();
  } catch (error) {
    if (error?.name === 'RedisConnectionError' || error?.message?.includes('Redis')) {
      return res.status(503).json({ error: 'SESSION_STORE_UNAVAILABLE', message: 'Session service is temporarily unavailable' });
    }
    next(error);
  }
}

export function isAdminUser(user, adminEmails = env.adminEmails) {
  if (!user || !Boolean(user.email_verified) || !user.email) return false;
  if (!Array.isArray(adminEmails) || !adminEmails.length) return false;
  return adminEmails.includes(String(user.email).trim().toLowerCase());
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
  }
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next();
}
