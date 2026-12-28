import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function verifyCsrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  if (req.method === 'POST' && req.path === '/api/feedback') return next();
  if (req.method === 'POST' && /^\/api\/public\/websites\/[^/]+\/unlock$/.test(req.path)) return next();
  if ((req.method === 'POST' || req.method === 'DELETE') && req.path === '/api/consent/cookies') return next();
  const cookieToken = req.cookies?.[env.csrfCookieName];
  const headerToken = req.get('x-csrf-token');
  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length
    || !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))) {
    return res.status(403).json({ error: 'CSRF_INVALID', message: 'Invalid or missing CSRF token' });
  }
  next();
}
