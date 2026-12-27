import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';
import { consumeFeedbackAttempt } from '../services/rateLimitService.js';

export async function submitFeedback(req, res, next) {
  try {
    if (req.validatedBody.website) {
      return res.status(400).json({ error: 'SPAM_REJECTED', message: 'Unable to accept this submission.' });
    }

    const ipKey = req.ip.replace(/[^a-zA-Z0-9:.]/g, '_');
    const limit = await consumeFeedbackAttempt(`ip:${ipKey}`);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many submissions. Please try again later.' });
    }

    const { name, email, category, message, contactPermission } = req.validatedBody;
    const id = crypto.randomUUID();
    await dbPool.execute(
      `INSERT INTO feedback
       (id, name, email, category, message, contact_permission, status)
       VALUES (?, ?, ?, ?, ?, ?, 'new')`,
      [id, name || null, email || null, category, message, contactPermission ? 1 : 0],
    );

    res.status(201).json({
      message: 'Thank you. Your feedback has been saved.',
      id,
    });
  } catch (error) {
    next(error);
  }
}
