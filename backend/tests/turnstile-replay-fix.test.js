import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { app } from '../src/server.js';
import { redis } from '../src/config/redis.js';
import { dbPool } from '../src/config/database.js';
import { verifyTurnstileToken } from '../src/services/turnstileService.js';

test.after(async () => {
  redis.disconnect();
  await dbPool.end().catch(() => {});
});

test('signupForm resets Turnstile in finally, clears Google status, and expired-callback clears widgetId', async () => {
  const [authSrc, turnstileSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/turnstile.js', import.meta.url), 'utf8'),
  ]);

  assert.match(authSrc, /Please complete the security check before creating your account\./);
  assert.match(
    authSrc,
    /authTurnstile\.reset\(\);\s*submit\.disabled = false;\s*submit\.textContent = "Create account";/,
  );
  assert.match(authSrc, /async function handleGoogleCredential\(response\) \{\s*authStatus\.textContent = "Signing in with Google…";/);
  assert.match(
    turnstileSrc,
    /"expired-callback"\(\)\s*\{\s*token = "";\s*widgetId = null;\s*renderFallback\("Security check expired\."\);/,
  );
});

test('verifyTurnstileToken rejects replayed tokens, accepts valid tokens, and surfaces Siteverify failures', async () => {
  const origGet = redis.get;
  const origSet = redis.set;
  const origFetch = globalThis.fetch;

  const store = new Map();
  redis.get = async (k) => (store.has(k) ? store.get(k) : null);
  redis.set = async (k, v) => { store.set(k, String(v)); return 'OK'; };

  try {
    // Missing token
    const missing = await verifyTurnstileToken({ token: '' });
    assert.equal(missing.ok, false);
    assert.equal(missing.code, 'CAPTCHA_REQUIRED');

    // Valid token -> succeeds and records replay key
    globalThis.fetch = async () => ({
      async json() { return { success: true }; },
    });
    const okRes = await verifyTurnstileToken({ token: 'fresh-valid-token-123' });
    assert.equal(okRes.ok, true);

    // Replayed token -> rejected with 400 CAPTCHA_REPLAYED message
    const replayRes = await verifyTurnstileToken({ token: 'fresh-valid-token-123' });
    assert.equal(replayRes.ok, false);
    assert.equal(replayRes.code, 'CAPTCHA_REPLAYED');
    assert.equal(replayRes.message, 'Security check expired. Please try again.');

    // Failed Siteverify token -> CAPTCHA_FAILED
    globalThis.fetch = async () => ({
      async json() { return { success: false, 'error-codes': ['invalid-input-response'] }; },
    });
    const failRes = await verifyTurnstileToken({ token: 'bad-token-456' });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.code, 'CAPTCHA_FAILED');
  } finally {
    redis.get = origGet;
    redis.set = origSet;
    globalThis.fetch = origFetch;
  }
});

test('register and google signup routes enforce CSRF validation before auth/turnstile', async () => {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const regNoCsrf = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Test', email: 'test@example.com', password: 'Password123!' }),
    });
    assert.equal(regNoCsrf.status, 403);

    const googleNoCsrf = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'fake-credential' }),
    });
    assert.equal(googleNoCsrf.status, 403);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});
