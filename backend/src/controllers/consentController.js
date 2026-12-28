import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { dbPool } from '../config/database.js';
import { getSession } from '../services/sessionService.js';

export const CONSENT_COOKIE_NAME = 'olw_consent';
export const CONSENT_POLICY_VERSION = '2026-12-28';
const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // 1 year

function hashConsentToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function consentCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: CONSENT_MAX_AGE_MS,
  };
}

function parseConsentCookieValue(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const parts = raw.split('~');
  if (parts.length !== 3) return null;
  const [version, acceptedAt, token] = parts;
  if (!version || !acceptedAt || !token || token.length < 16) return null;
  return { version, acceptedAt, token };
}

export async function getCookieConsent(req, res) {
  const parsed = parseConsentCookieValue(req.cookies?.[CONSENT_COOKIE_NAME]);
  const valid = Boolean(parsed && parsed.version === CONSENT_POLICY_VERSION);
  res.json({
    policyVersion: CONSENT_POLICY_VERSION,
    consented: valid,
    acceptedAt: valid ? parsed.acceptedAt : null,
  });
}

export async function recordCookieConsent(req, res, next) {
  try {
    const requestedVersion = String(req.body?.policyVersion || '').trim();
    if (requestedVersion !== CONSENT_POLICY_VERSION) {
      return res.status(400).json({
        error: 'POLICY_VERSION_MISMATCH',
        message: 'Cookie policy version has updated. Please review and accept the latest policy.',
        policyVersion: CONSENT_POLICY_VERSION,
      });
    }
    const acceptedAt = new Date().toISOString();
    const token = crypto.randomBytes(24).toString('base64url');
    const cookieVal = `${CONSENT_POLICY_VERSION}~${acceptedAt}~${token}`;

    // Best-effort DB persistence (safe before migration 014 is executed on production)
    let userId = null;
    try {
      const sessionId = req.cookies?.[env.sessionCookieName];
      const session = sessionId ? await getSession(sessionId).catch(() => null) : null;
      userId = session?.userId || null;
      await dbPool.execute(
        `INSERT INTO cookie_consents (id, consent_token_hash, user_id, policy_version)
         VALUES (?, ?, ?, ?)`,
        [crypto.randomUUID(), hashConsentToken(token), userId, CONSENT_POLICY_VERSION],
      );
    } catch {
      // Cookie still holds the server-issued HttpOnly consent record
    }

    res.cookie(CONSENT_COOKIE_NAME, cookieVal, consentCookieOptions());
    res.status(201).json({
      policyVersion: CONSENT_POLICY_VERSION,
      consented: true,
      acceptedAt,
    });
  } catch (error) { next(error); }
}

export function clearCookieConsent(req, res) {
  res.clearCookie(CONSENT_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
  });
  res.json({ policyVersion: CONSENT_POLICY_VERSION, consented: false });
}
