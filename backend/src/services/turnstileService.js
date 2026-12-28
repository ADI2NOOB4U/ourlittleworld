import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TOKEN_REPLAY_TTL_SECONDS = 600;
export const LOCAL_TURNSTILE_TEST_TOKEN = 'OLW-LOCAL-TURNSTILE-MOCK-ONLY';

const LOCAL_MOCK_HOSTS = new Set(['127.0.0.1', 'localhost']);

export function isLocalTurnstileMockEnabled(config = env) {
  return config.nodeEnv === 'development'
    && config.localTestMode === true
    && config.turnstile.localMockRequested === true
    && LOCAL_MOCK_HOSTS.has(config.host)
    && config.mysql.database === 'our_little_world_rehearsal';
}

export function getTurnstilePublicConfig() {
  const localMock = isLocalTurnstileMockEnabled();
  return {
    enabled: localMock || Boolean(env.turnstile.siteKey && env.turnstile.secretKey),
    localMock,
    siteKey: localMock ? '' : env.turnstile.siteKey || '',
  };
}

export async function verifyTurnstileToken({ token, remoteIp = '' }) {
  if (isLocalTurnstileMockEnabled()) {
    const localToken = String(token || '').trim();
    if (!localToken || localToken.length > 2048) {
      return { ok: false, code: 'CAPTCHA_REQUIRED', message: 'Please complete the security check and try again.' };
    }
    if (localToken !== LOCAL_TURNSTILE_TEST_TOKEN) {
      return { ok: false, code: 'CAPTCHA_FAILED', message: 'The local security test token is invalid.' };
    }
    return { ok: true };
  }

  const secret = env.turnstile.secretKey;
  if (!secret) {
    return { ok: false, code: 'TURNSTILE_NOT_CONFIGURED', message: 'Security verification is not configured.' };
  }
  const cleanToken = String(token || '').trim();
  if (!cleanToken || cleanToken.length > 2048) {
    return { ok: false, code: 'CAPTCHA_REQUIRED', message: 'Please complete the security check and try again.' };
  }

  // Prevent token replay within TTL window (skip for Cloudflare's static test token in dev)
  const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');
  const replayKey = `turnstile:used:${tokenHash}`;
  const isDevTestToken = env.nodeEnv !== 'production' && cleanToken === 'XXXX.DUMMY.TOKEN.XXXX';
  if (!isDevTestToken) {
    const alreadyUsed = await redis.get(replayKey).catch(() => null);
    if (alreadyUsed) {
      return { ok: false, code: 'CAPTCHA_REPLAYED', message: 'Security check expired. Please try again.' };
    }
  }

  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', cleanToken);
  if (remoteIp) form.set('remoteip', remoteIp);

  let data = null;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    data = await response.json().catch(() => null);
  } catch {
    return { ok: false, code: 'CAPTCHA_UNREACHABLE', message: 'Could not verify the security check. Please try again.' };
  }

  if (!data?.success) {
    return {
      ok: false,
      code: 'CAPTCHA_FAILED',
      message: 'Security verification failed or expired. Please try again.',
      errorCodes: data?.['error-codes'] || [],
    };
  }

  if (!isDevTestToken) {
    await redis.set(replayKey, '1', 'EX', TOKEN_REPLAY_TTL_SECONDS).catch(() => {});
  }
  return { ok: true };
}
