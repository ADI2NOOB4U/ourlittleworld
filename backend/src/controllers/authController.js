import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { authenticateUser, registerUser } from '../services/authService.js';
import { createSession, destroySession, sessionCookieOptions, csrfCookieOptions, newCsrfToken } from '../services/sessionService.js';
import {
  isLoginBlocked,
  consumeLoginAttempt,
  clearLoginFailures,
  consumeRegisterAttempt,
  consumeOtpAttempt,
  consumePasswordResetAttempt,
} from '../services/rateLimitService.js';
import { getTurnstilePublicConfig } from '../services/turnstileService.js';
import { sendVerification, verifyCode, requestPasswordReset, resetPassword as applyPasswordReset } from '../services/verificationService.js';
import { findUserByEmail, findUserById, updateUserEmail } from '../models/userModel.js';
import { deleteUserAccount } from '../services/accountDeletionService.js';
import { recordLoginActivity, updateUserLastLogin } from '../models/loginActivityModel.js';
import { verifyGoogleCredential } from '../services/googleAuthService.js';
import { resolveGoogleIdentity, linkGoogleToAuthenticatedUser } from '../services/googleAccountService.js';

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
    const ipKey = (req.ip || '').replace(/[^a-zA-Z0-9:.]/g, '_');
    const regLimit = await consumeRegisterAttempt(ipKey);
    if (!regLimit.allowed) {
      res.set('Retry-After', String(regLimit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many signup attempts. Try again later.' });
    }
    try {
      const user = await registerUser(req.validatedBody);
      await sendVerification(user);
    } catch (err) {
      if (err?.code !== 'EMAIL_IN_USE') throw err;
    }
    res.status(201).json({
      verificationRequired: true,
      email: req.validatedBody.email,
      message: 'If this email can be registered, a verification code has been sent.',
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  const { email, password } = req.validatedBody;
  const ipKey = (req.ip || '').replace(/[^a-zA-Z0-9:.]/g, '_');
  const emailIpKey = `${email}:${ipKey}`;
  try {
    const ipCheck = await isLoginBlocked(`ip:${ipKey}`);
    if (!ipCheck.allowed) {
      res.set('Retry-After', String(ipCheck.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' });
    }

    const emailCheck = await isLoginBlocked(`email:${emailIpKey}`);
    if (!emailCheck.allowed) {
      res.set('Retry-After', String(emailCheck.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' });
    }

    let user;
    try {
      user = await authenticateUser({ email, password });
    } catch (authError) {
      if (authError?.status === 401 || authError?.status === 403) {
        await Promise.all([
          consumeLoginAttempt(`ip:${ipKey}`),
          consumeLoginAttempt(`email:${emailIpKey}`),
          recordLoginActivity({
            email,
            eventType: 'login_failed',
            ipAddress: req.ip || null,
            userAgent: req.get('user-agent') || null,
            failureReason: authError.code || 'INVALID_CREDENTIALS',
          }).catch(() => {}),
        ]);
      }
      throw authError;
    }

    await Promise.all([
      clearLoginFailures(`ip:${ipKey}`),
      clearLoginFailures(`email:${emailIpKey}`),
      updateUserLastLogin(user.id).catch(() => {}),
      recordLoginActivity({
        userId: user.id,
        email: user.email,
        eventType: 'login_success',
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent') || null,
      }).catch(() => {}),
    ]);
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
    if (req.user) {
      await recordLoginActivity({
        userId: req.user.id,
        email: req.user.email,
        eventType: 'logout',
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent') || null,
      }).catch(() => {});
    }
  } catch (error) {
    return next(error);
  }
  res.clearCookie(env.sessionCookieName, { path: '/', httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax' });
  res.clearCookie(env.csrfCookieName, { path: '/', secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax' });
  res.status(204).end();
}

export async function verifyEmail(req, res, next) {
  try {
    const { email, code } = req.validatedBody;
    const userByEmail = await findUserByEmail(email);
    if (!userByEmail) {
      return res.status(400).json({ error: 'INVALID_VERIFICATION_CODE', message: 'Invalid or expired verification code' });
    }
    const user = await verifyCode(userByEmail.id, email, code);
    const sessionId = await createSession(user);
    res.cookie(env.sessionCookieName, sessionId, sessionCookieOptions());
    res.json({ user: safeUser(user), verified: true });
  } catch (error) { next(error); }
}

export async function resendVerification(req, res, next) {
  try {
    const ipKey = req.ip.replace(/[^a-zA-Z0-9:.]/g, '_');
    const limit = await consumeOtpAttempt(`resend:${ipKey}:${req.validatedBody.email}`);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many verification requests. Please wait before trying again.' });
    }
    const user = await findUserByEmail(req.validatedBody.email);
    if (user) await sendVerification(user);
    res.json({ sent: true, message: 'If the account needs verification, a code has been sent' });
  } catch (error) { next(error); }
}

export async function correctVerificationEmail(req, res, next) {
  try {
    const ipKey = req.ip.replace(/[^a-zA-Z0-9:.]/g, '_');
    const limit = await consumeOtpAttempt(`correct:${ipKey}:${req.user.id}`);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many verification requests. Please wait before trying again.' });
    }
    const { email } = req.validatedBody;
    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'EMAIL_IN_USE', message: 'An account with that email already exists' });
    }
    const user = await updateUserEmail(req.user.id, email);
    await sendVerification(user, email);
    res.json({ email: user.email, sent: true });
  } catch (error) { next(error); }
}

export function googleConfig(req, res) {
  res.json({ clientId: env.google.clientId || '' });
}

export function turnstileConfig(req, res) {
  res.json(getTurnstilePublicConfig());
}

export async function googleAuth(req, res, next) {
  try {
    const identity = await verifyGoogleCredential(req.validatedBody.credential);
    const resolved = await resolveGoogleIdentity(identity);
    if (resolved.conflict) {
      return res.status(409).json({
        error: 'ACCOUNT_LINK_REQUIRED',
        message: resolved.message,
        email: resolved.email,
      });
    }
    await Promise.all([
      updateUserLastLogin(resolved.user.id).catch(() => {}),
      recordLoginActivity({
        userId: resolved.user.id,
        email: resolved.user.email || identity.email,
        eventType: 'google_login_success',
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent') || null,
      }).catch(() => {}),
    ]);
    const sessionId = await createSession(resolved.user);
    res.cookie(env.sessionCookieName, sessionId, sessionCookieOptions());
    res.json({ user: safeUser(resolved.user), verified: true });
  } catch (error) { next(error); }
}

export async function linkGoogle(req, res, next) {
  try {
    const identity = await verifyGoogleCredential(req.validatedBody.credential);
    const user = await linkGoogleToAuthenticatedUser(req.user, identity);
    res.json({ user: safeUser(user), linked: true });
  } catch (error) { next(error); }
}

export async function forgotPassword(req, res, next) {
  try {
    const ipKey = req.ip.replace(/[^a-zA-Z0-9:.]/g, '_');
    const limit = await consumePasswordResetAttempt(`forgot:${ipKey}:${req.validatedBody.email}`);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many password recovery requests. Please try again later.' });
    }
    await requestPasswordReset(req.validatedBody.email);
    res.json({ sent: true, message: 'If an account exists, password recovery instructions have been sent' });
  } catch (error) { next(error); }
}

export async function resetPassword(req, res, next) {
  try {
    const ipKey = req.ip.replace(/[^a-zA-Z0-9:.]/g, '_');
    const limit = await consumePasswordResetAttempt(`reset:${ipKey}`);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many password reset attempts. Please try again later.' });
    }
    const reset = await applyPasswordReset(req.validatedBody.token, req.validatedBody.password);
    const resetUser = reset?.userId ? await findUserById(reset.userId).catch(() => null) : null;
    await recordLoginActivity({
      userId: reset?.userId || null,
      email: resetUser?.email || '',
      eventType: 'password_reset',
      ipAddress: req.ip || null,
      userAgent: req.get('user-agent') || null,
    }).catch(() => {});
    res.json({ reset: true, message: 'Password updated. Sign in with your new password.' });
  } catch (error) { next(error); }
}

export async function devVerification(req, res) {
  if (env.nodeEnv === 'production' || !env.localTestMode) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint not found' });
  }
  const email = req.params.email?.trim().toLowerCase();
  const { redis } = await import('../config/redis.js');
  const code = await redis.get(`dev-verification:${email}`);
  res.json({ code: code || null });
}

export async function devPasswordReset(req, res) {
  if (env.nodeEnv === 'production' || !env.localTestMode) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint not found' });
  }
  const email = req.params.email?.trim().toLowerCase();
  const { redis } = await import('../config/redis.js');
  const token = await redis.get(`dev-password-reset:${email}`);
  res.json({ token: token || null });
}

export function me(req, res) {
  res.json({ user: safeUser(req.user) });
}

export async function deleteAccount(req, res, next) {
  try {
    if (req.body?.confirm !== 'DELETE') {
      return res.status(400).json({
        error: 'CONFIRMATION_REQUIRED',
        message: 'Send confirm: "DELETE" to permanently delete your account.',
      });
    }
    const result = await deleteUserAccount(req.user.id);
    res.clearCookie(env.sessionCookieName, {
      path: '/',
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    });
    res.clearCookie(env.csrfCookieName, {
      path: '/',
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    });
    res.json(result);
  } catch (error) { next(error); }
}
