import { verifyTurnstileToken } from '../services/turnstileService.js';

export async function requireTurnstile(req, res, next) {
  try {
    const token = req.body?.turnstileToken || req.headers['x-turnstile-token'];
    const result = await verifyTurnstileToken({
      token,
      remoteIp: req.ip || '',
    });
    if (!result.ok) {
      return res.status(400).json({
        error: result.code || 'CAPTCHA_FAILED',
        message: result.message || 'Please complete the security check and try again.',
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
