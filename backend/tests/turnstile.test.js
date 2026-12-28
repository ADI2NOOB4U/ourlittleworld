import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const isolatedEnvDir = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-turnstile-test-'));
const isolatedEnvPath = path.join(isolatedEnvDir, 'empty.env');
await fs.writeFile(isolatedEnvPath, '');
process.env.DOTENV_CONFIG_PATH = isolatedEnvPath;

for (const name of [
  'MYSQL_PASSWORD',
  'REDIS_URL',
  'REDIS_PASSWORD',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'RESEND_API_KEY',
  'SESSION_SECRET',
  'TURNSTILE_SECRET_KEY',
  'GOOGLE_CLIENT_ID',
]) {
  delete process.env[name];
}

Object.assign(process.env, {
  NODE_ENV: 'development',
  HOST: '127.0.0.1',
  LOCAL_TEST_MODE: 'isolated',
  TURNSTILE_LOCAL_MOCK: 'true',
  MYSQL_DATABASE: 'our_little_world_rehearsal',
  TURNSTILE_SECRET_KEY: 'unit-test-secret',
});

const { env } = await import('../src/config/env.js');
const { redis } = await import('../src/config/redis.js');
const {
  getTurnstilePublicConfig,
  isLocalTurnstileMockEnabled,
  LOCAL_TURNSTILE_TEST_TOKEN,
  verifyTurnstileToken,
} = await import('../src/services/turnstileService.js');

const validConfig = {
  nodeEnv: 'development',
  localTestMode: true,
  host: '127.0.0.1',
  mysql: { database: 'our_little_world_rehearsal' },
  turnstile: { localMockRequested: true },
};

async function withConfig(overrides, run) {
  const original = {
    nodeEnv: env.nodeEnv,
    localTestMode: env.localTestMode,
    host: env.host,
    database: env.mysql.database,
    localMockRequested: env.turnstile.localMockRequested,
    secretKey: env.turnstile.secretKey,
  };
  const { mysql, turnstile, ...topLevel } = overrides;
  Object.assign(env, topLevel);
  if (mysql) Object.assign(env.mysql, mysql);
  if (turnstile) Object.assign(env.turnstile, turnstile);
  try {
    return await run();
  } finally {
    env.nodeEnv = original.nodeEnv;
    env.localTestMode = original.localTestMode;
    env.host = original.host;
    env.mysql.database = original.database;
    env.turnstile.localMockRequested = original.localMockRequested;
    env.turnstile.secretKey = original.secretKey;
  }
}

async function withRealVerificationMock(run) {
  const originalFetch = globalThis.fetch;
  const originalRedisGet = Object.getOwnPropertyDescriptor(redis, 'get');
  const calls = [];
  redis.get = async () => null;
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { json: async () => ({ success: false }) };
  };
  try {
    return await run(calls);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalRedisGet) Object.defineProperty(redis, 'get', originalRedisGet);
    else delete redis.get;
  }
}

test('local rehearsal mode accepts only its fixed token without contacting Cloudflare', async () => {
  await withConfig(validConfig, async () => {
    assert.equal(isLocalTurnstileMockEnabled(), true);
    assert.deepEqual(getTurnstilePublicConfig(), {
      enabled: true,
      localMock: true,
      siteKey: '',
    });

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new Error('Cloudflare must not be contacted in local mock mode');
    };
    try {
      assert.deepEqual(await verifyTurnstileToken({ token: LOCAL_TURNSTILE_TEST_TOKEN }), { ok: true });
      const rejected = await verifyTurnstileToken({ token: 'not-the-local-test-token' });
      assert.equal(rejected.ok, false);
      assert.equal(rejected.code, 'CAPTCHA_FAILED');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

test('local mock is disabled when any required condition is missing', async () => {
  const unsafeConfigurations = [
    { nodeEnv: 'test' },
    { localTestMode: false },
    { turnstile: { localMockRequested: false } },
    { host: '0.0.0.0' },
    { mysql: { database: 'our_little_world' } },
  ];

  for (const overrides of unsafeConfigurations) {
    await withConfig(overrides, async () => {
      assert.equal(isLocalTurnstileMockEnabled(), false);
      await withRealVerificationMock(async (calls) => {
        const result = await verifyTurnstileToken({ token: LOCAL_TURNSTILE_TEST_TOKEN });
        assert.equal(result.ok, false);
        assert.equal(result.code, 'CAPTCHA_FAILED');
        assert.equal(calls.length, 1);
        assert.match(calls[0].url, /turnstile\/v0\/siteverify$/);
      });
    });
  }
});

test('production always uses real Siteverify even when local mock settings are present', async () => {
  await withConfig({
    ...validConfig,
    nodeEnv: 'production',
    localTestMode: false,
    turnstile: { localMockRequested: true },
  }, async () => {
    await withRealVerificationMock(async (calls) => {
      const result = await verifyTurnstileToken({ token: LOCAL_TURNSTILE_TEST_TOKEN });
      assert.equal(result.ok, false);
      assert.equal(result.code, 'CAPTCHA_FAILED');
      assert.equal(calls.length, 1);
      assert.match(calls[0].options.body, /response=OLW-LOCAL-TURNSTILE-MOCK-ONLY/);
    });
  });
});

test('frontend displays local-test state and submits the fixed token without the Cloudflare script', async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalFetch = globalThis.fetch;
  globalThis.window = {
    location: { protocol: 'http:', hostname: '127.0.0.1', port: '8765' },
  };
  globalThis.document = {
    documentElement: { getAttribute: () => null },
  };
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ enabled: true, localMock: true, siteKey: '' }),
  });

  try {
    const { createTurnstileWidget } = await import(`../../frontend/js/turnstile.js?local-mock-test=${Date.now()}`);
    const container = { hidden: true, innerHTML: '' };
    const widget = createTurnstileWidget(container);
    assert.equal(await widget.mount(), true);
    assert.equal(container.hidden, false);
    assert.match(container.innerHTML, /Local Turnstile mock active \(rehearsal only\)/);
    assert.equal(widget.getToken(), LOCAL_TURNSTILE_TEST_TOKEN);
    widget.reset();
    assert.equal(widget.getToken(), LOCAL_TURNSTILE_TEST_TOKEN);
    assert.equal(globalThis.window.turnstile, undefined);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  }
});

test('frontend Turnstile retries after config failure, catches render throws, and handles error-callback', async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalFetch = globalThis.fetch;

  let fetchCalls = 0;
  let capturedCallbacks = null;
  let shouldThrowRender = true;

  globalThis.window = {
    location: { protocol: 'https:', hostname: 'example.test', port: '' },
    setInterval,
    clearInterval,
    turnstile: {
      render(container, opts) {
        if (shouldThrowRender) throw new Error('render boom');
        capturedCallbacks = opts;
        return 'widget-1';
      },
      getResponse: () => '',
      reset() {},
    },
  };
  globalThis.document = {
    documentElement: { getAttribute: () => null },
    querySelector: () => null,
  };
  globalThis.fetch = async () => {
    fetchCalls += 1;
    if (fetchCalls === 1) return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, json: async () => ({ enabled: true, localMock: false, siteKey: '0xPUBLICTESTKEY' }) };
  };

  try {
    const { createTurnstileWidget } = await import(`../../frontend/js/turnstile.js?retry-test=${Date.now()}`);
    const container = { hidden: true, innerHTML: '', querySelector: () => null };
    const widget = createTurnstileWidget(container);

    // 1. First mount fails config -> visible fallback, NOT permanently cached
    assert.equal(await widget.mount(), false);
    assert.equal(container.hidden, false);
    assert.match(container.innerHTML, /could not be loaded/i);
    assert.match(container.innerHTML, /data-turnstile-retry="true"/);

    // 2. Retry fetches again, succeeds config, but render() throws -> visible fallback
    assert.equal(await widget.mount(), false);
    assert.equal(fetchCalls, 2);
    assert.match(container.innerHTML, /failed to initialize/i);

    // 3. Subsequent mount renders cleanly, error-callback clears token & shows message
    shouldThrowRender = false;
    assert.equal(await widget.mount(), true);
    assert.ok(capturedCallbacks);
    capturedCallbacks.callback('tok_ok');
    assert.equal(widget.getToken(), 'tok_ok');
    capturedCallbacks['error-callback']();
    assert.equal(widget.getToken(), '');
    assert.match(container.innerHTML, /could not verify/i);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  }
});

test('auth.js blocks login and signup submit without a Turnstile token when enabled', async () => {
  const authSrc = await fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8');
  const matches = authSrc.match(/Please complete the security check before (?:signing in|creating your account)\./g) || [];
  assert.equal(matches.length, 2);
});

after(async () => {
  await fs.rm(isolatedEnvDir, { recursive: true, force: true });
});
