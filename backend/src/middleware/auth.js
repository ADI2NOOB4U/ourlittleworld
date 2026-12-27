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
    req.user = user;
    next();
  } catch (error) {
    if (error?.name === 'RedisConnectionError' || error?.message?.includes('Redis')) {
      return res.status(503).json({ error: 'SESSION_STORE_UNAVAILABLE', message: 'Session service is temporarily unavailable' });
    }
    next(error);
  }
}
