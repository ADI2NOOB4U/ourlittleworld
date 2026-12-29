import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { buildPoolOptions } from '../src/config/database.js';
import { buildRedisClientArgs } from '../src/config/redis.js';
import { handleRequest } from '../../worker/worker.mjs';

test('production frontend source uses the same-origin API base', async () => {
  const html = await fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8');
  assert.match(html, /<meta name="api-base" content="">/);
  assert.doesNotMatch(html, /<meta name="api-base" content="https?:\/\/(?:127\.0\.0\.1|localhost)/i);
});

test('production CSP allows the Google Identity Services stylesheet', async () => {
  const headers = await fs.readFile(new URL('../../frontend/_headers', import.meta.url), 'utf8');
  assert.match(headers, /style-src[^\r\n]*https:\/\/accounts\.google\.com/);
});
import {
  LocalMediaStorageAdapter,
  R2MediaStorageAdapter,
  createMediaStorageAdapter,
} from '../src/services/mediaStorageService.js';

test('MYSQL_SSL enables TLSv1.2 and strict certificate verification', () => {
  const opts = buildPoolOptions({
    host: 'db.example.com',
    port: 4000,
    database: 'olw',
    user: 'u',
    password: 'p',
    ssl: true,
  });
  assert.deepEqual(opts.ssl, { minVersion: 'TLSv1.2', rejectUnauthorized: true });
});

test('local MySQL configuration keeps ssl omitted when MYSQL_SSL is false', () => {
  const opts = buildPoolOptions({
    host: '127.0.0.1',
    port: 3306,
    database: 'olw',
    user: 'u',
    password: 'p',
    ssl: false,
  });
  assert.equal(opts.ssl, undefined);
  assert.equal(opts.host, '127.0.0.1');
});

test('REDIS_URL rediss:// enables TLS automatically', () => {
  const args = buildRedisClientArgs({
    url: 'rediss://default:secret@redis.example.com:6379',
    host: '127.0.0.1',
    port: 6379,
  });
  assert.equal(args.url, 'rediss://default:secret@redis.example.com:6379');
  assert.deepEqual(args.options.tls, {});
  assert.equal(args.options.lazyConnect, true);
  assert.equal(args.options.enableOfflineQueue, false);
  assert.equal(args.options.host, undefined);
  assert.equal(args.options.port, undefined);
});

test('local Redis host/port config stays intact when REDIS_URL is empty', () => {
  const args = buildRedisClientArgs({
    url: '',
    host: '127.0.0.1',
    port: 6379,
    password: 'local',
  });
  assert.equal(args.url, null);
  assert.equal(args.options.host, '127.0.0.1');
  assert.equal(args.options.port, 6379);
  assert.equal(args.options.password, 'local');
  assert.equal(args.options.tls, undefined);
  assert.equal(args.options.enableOfflineQueue, false);
});

test('rehearsal Redis config uses the authenticated loopback endpoint', () => {
  const args = buildRedisClientArgs({
    url: '',
    host: '127.0.0.1',
    port: 6380,
    password: 'test-only-rehearsal-password',
  });
  assert.equal(args.url, null);
  assert.equal(args.options.host, '127.0.0.1');
  assert.equal(args.options.port, 6380);
  assert.equal(args.options.password, 'test-only-rehearsal-password');
  assert.equal(args.options.enableOfflineQueue, false);
});

test('invalid Redis URL or host/port fails without exposing the supplied URL', () => {
  assert.throws(
    () => buildRedisClientArgs({ url: 'redis://user:private-password@', host: '127.0.0.1', port: 6379 }),
    (error) => error.code === 'REDIS_CONFIG_INVALID'
      && !error.message.includes('private-password')
      && !error.message.includes('redis://'),
  );
  assert.throws(
    () => buildRedisClientArgs({ url: '', host: '', port: 70000 }),
    { code: 'REDIS_CONFIG_INVALID' },
  );
});

test('createMediaStorageAdapter defaults to local storage', () => {
  const adapter = createMediaStorageAdapter({ driver: 'local' }, os.tmpdir());
  assert.ok(adapter instanceof LocalMediaStorageAdapter);
});

test('LocalMediaStorageAdapter supports put/get/stat/remove and blocks traversal', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-storage-'));
  const adapter = new LocalMediaStorageAdapter(dir);
  try {
    const data = Buffer.from('hello-local-media');
    await adapter.put('images/user1/test.bin', data);
    assert.deepEqual(await adapter.get('images/user1/test.bin'), data);
    assert.equal((await adapter.stat('images/user1/test.bin')).size, data.length);
    assert.throws(() => adapter.resolveSafe('../escape.txt'), /Unsafe storage path/);
    await adapter.remove('images/user1/test.bin');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('R2MediaStorageAdapter handles put/get/stat/range/remove with mock client and blocks unsafe keys', async () => {
  const store = new Map();
  let lastRange = null;
  const mockCommands = {
    PutObjectCommand: class { constructor(p) { this.type = 'put'; this.p = p; } },
    GetObjectCommand: class { constructor(p) { this.type = 'get'; this.p = p; } },
    HeadObjectCommand: class { constructor(p) { this.type = 'head'; this.p = p; } },
    DeleteObjectCommand: class { constructor(p) { this.type = 'del'; this.p = p; } },
  };
  const mockClient = {
    async send(cmd) {
      if (cmd.type === 'put') { store.set(cmd.p.Key, cmd.p.Body); return {}; }
      if (cmd.type === 'head') { return { ContentLength: store.get(cmd.p.Key)?.length || 0 }; }
      if (cmd.type === 'get') {
        lastRange = cmd.p.Range || null;
        return { Body: store.get(cmd.p.Key) };
      }
      if (cmd.type === 'del') { store.delete(cmd.p.Key); return {}; }
      return {};
    },
  };
  const adapter = new R2MediaStorageAdapter({
    bucket: 'test-private-bucket',
    endpoint: 'https://acct.r2.cloudflarestorage.com',
    accessKeyId: 'test-key',
    secretAccessKey: 'test-secret',
    client: mockClient,
    commands: mockCommands,
  });

  const payload = Buffer.from('0123456789');
  await adapter.put('music/u1/track.mp3', payload, 'audio/mpeg');
  assert.equal((await adapter.stat('music/u1/track.mp3')).size, 10);
  assert.deepEqual(await adapter.get('music/u1/track.mp3'), payload);
  await adapter.openReadStreamAsync('music/u1/track.mp3', { start: 2, end: 5 });
  assert.equal(lastRange, 'bytes=2-5');
  assert.throws(() => adapter.validateKey('../secret'), /Unsafe storage key/);
  assert.throws(() => adapter.validateKey('/abs/key'), /Unsafe storage key/);
  await adapter.remove('music/u1/track.mp3');
  assert.equal(store.size, 0);
});

test('dev auth routes are disabled when NODE_ENV=production', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevTest = process.env.LOCAL_TEST_MODE;
  try {
    process.env.NODE_ENV = 'production';
    process.env.LOCAL_TEST_MODE = 'isolated';
    const { authRoutes } = await import(`../src/routes/authRoutes.js?prodcheck=${Date.now()}`);
    const paths = authRoutes.stack
      .map((layer) => layer.route?.path)
      .filter(Boolean);
    assert.ok(!paths.includes('/dev/verification/:email'));
    assert.ok(!paths.includes('/dev/password-reset/:email'));
  } finally {
    process.env.NODE_ENV = prevEnv;
    process.env.LOCAL_TEST_MODE = prevTest;
  }
});

test('Cloudflare worker serves frontend requests through the assets binding', async () => {
  let assetRequest = null;
  const response = await handleRequest(
    new Request('https://ourlittleworld.example/'),
    { ASSETS: { fetch: async (request) => { assetRequest = request; return new Response('frontend'); } } },
  );

  assert.equal(await response.text(), 'frontend');
  assert.equal(assetRequest.url, 'https://ourlittleworld.example/');
});

test('Cloudflare worker proxies API requests to a validated HTTPS origin', async () => {
  const originalFetch = globalThis.fetch;
  try {
    let upstreamRequest = null;
    globalThis.fetch = async (request) => {
      upstreamRequest = request;
      return new Response('ok', { status: 200 });
    };

    const request = new Request('https://ourlittleworld.example/api/auth/login?flow=creator', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://ourlittleworld.example',
        Cookie: 'olw_csrf=test-token',
        'X-CSRF-Token': 'test-token',
      },
      body: JSON.stringify({ email: 'creator@example.test', password: 'not-a-real-password' }),
    });
    const response = await handleRequest(request, {
      API_ORIGIN: 'https://api.example.test',
      ASSETS: { fetch: async () => new Response('unexpected asset request', { status: 500 }) },
    });

    assert.equal(response.status, 200);
    assert.equal(upstreamRequest.url, 'https://api.example.test/api/auth/login?flow=creator');
    assert.equal(upstreamRequest.method, 'POST');
    assert.equal(upstreamRequest.headers.get('origin'), 'https://ourlittleworld.example');
    assert.equal(upstreamRequest.headers.get('cookie'), 'olw_csrf=test-token');
    assert.equal(upstreamRequest.headers.get('x-csrf-token'), 'test-token');
    assert.deepEqual(await upstreamRequest.json(), { email: 'creator@example.test', password: 'not-a-real-password' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Cloudflare worker rate limits feedback bursts before proxying to the API', async () => {
  const originalFetch = globalThis.fetch;
  try {
    let upstreamCalls = 0;
    let limiterKey = null;
    globalThis.fetch = async () => {
      upstreamCalls += 1;
      return new Response('ok', { status: 200 });
    };

    const request = new Request('https://ourlittleworld.example/api/feedback', {
      method: 'POST',
      headers: { 'cf-connecting-ip': '203.0.113.8' },
      body: '{}',
    });
    const response = await handleRequest(request, {
      API_ORIGIN: 'https://api.example.test',
      FEEDBACK_RATE_LIMITER: {
        limit: async ({ key }) => {
          limiterKey = key;
          return { success: false };
        },
      },
      ASSETS: { fetch: async () => new Response('unexpected asset request', { status: 500 }) },
    });

    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '60');
    assert.equal(limiterKey, '203.0.113.8');
    assert.equal(upstreamCalls, 0);
    assert.equal((await response.json()).error, 'RATE_LIMITED');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Cloudflare worker fails closed when feedback rate limiting is not configured', async () => {
  const response = await handleRequest(
    new Request('https://ourlittleworld.example/api/feedback', {
      method: 'POST',
      body: '{}',
    }),
    {
      API_ORIGIN: 'https://api.example.test',
      ASSETS: { fetch: async () => new Response('unexpected asset request', { status: 500 }) },
    },
  );

  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(await response.text(), /Feedback protection is not configured/);
});

test('Cloudflare worker fails closed when the API origin is missing or unsafe', async () => {
  for (const API_ORIGIN of ['', 'http://api.example.test', 'https://api.example.test/private']) {
    const response = await handleRequest(
      new Request('https://ourlittleworld.example/api/health'),
      { API_ORIGIN, ASSETS: { fetch: async () => new Response('unexpected asset request') } },
    );
    assert.equal(response.status, 503);
    assert.match(await response.text(), /API service is not configured/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('Wrangler config enables a per-IP edge burst limit for feedback', async () => {
  const config = JSON.parse(await fs.readFile(new URL('../../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.deepEqual(config.ratelimits, [{
    name: 'FEEDBACK_RATE_LIMITER',
    namespace_id: '1001',
    simple: { limit: 15, period: 60 },
  }]);
});

test('assertProductionSecrets validates R2 settings when STORAGE_DRIVER=r2', async () => {
  const { assertProductionSecrets } = await import('../src/config/env.js');
  const baseProd = {
    nodeEnv: 'production',
    sessionSecret: 'a-strong-session-secret-for-tests',
    email: { resendApiKey: 're_test_key', senderAddress: 'no-reply@example.test' },
    redis: { url: 'rediss://default:secret@internal-redis.example:6379', host: '', port: 6379 },
    storage: {
      driver: 'r2',
      r2: { accountId: '', endpoint: '', bucket: '', accessKeyId: '', secretAccessKey: '' },
    },
  };
  assert.throws(
    () => assertProductionSecrets(baseProd),
    /R2 storage is enabled but missing required settings:.*R2_BUCKET.*R2_ACCESS_KEY_ID.*R2_SECRET_ACCESS_KEY/,
  );

  assert.doesNotThrow(() => assertProductionSecrets({
    ...baseProd,
    storage: {
      driver: 'r2',
      r2: {
        accountId: 'acct123',
        endpoint: '',
        bucket: 'olw-media',
        accessKeyId: 'ak_test',
        secretAccessKey: 'sk_test',
      },
    },
  }));
});

test('assertProductionSecrets rejects missing or localhost Redis in production', async () => {
  const { assertProductionSecrets } = await import('../src/config/env.js');
  const baseProd = {
    nodeEnv: 'production',
    sessionSecret: 'a-strong-session-secret-for-tests',
    email: { resendApiKey: 're_test_key', senderAddress: 'no-reply@example.test' },
    storage: { driver: 'local', r2: {} },
  };
  assert.throws(
    () => assertProductionSecrets({ ...baseProd, redis: { url: '', host: '127.0.0.1', port: 6379 } }),
    /REDIS_URL must be configured in production/,
  );
  assert.throws(
    () => assertProductionSecrets({ ...baseProd, redis: { url: 'redis://127.0.0.1:6380', host: '', port: 6380 } }),
    /REDIS_URL must not point to localhost in production/,
  );
});

test('mediaController uses createMediaStorageAdapter instead of hardcoding LocalMediaStorageAdapter', async () => {
  const source = await fs.readFile(new URL('../src/controllers/mediaController.js', import.meta.url), 'utf8');
  assert.match(source, /createMediaStorageAdapter\(env\.storage,\s*storageRoot\)/);
  assert.doesNotMatch(source, /new LocalMediaStorageAdapter\(storageRoot\)/);
});

test('render.yaml targets always-on paid starter plan with readiness health check', async () => {
  const yaml = await fs.readFile(new URL('../../render.yaml', import.meta.url), 'utf8');
  assert.match(yaml, /plan:\s*starter/);
  assert.doesNotMatch(yaml, /plan:\s*free/);
  assert.match(yaml, /healthCheckPath:\s*\/api\/health\/ready/);
  assert.match(yaml, /key:\s*HOST[\s\S]*?value:\s*0\.0\.0\.0/);
  assert.match(yaml, /key:\s*STORAGE_DRIVER[\s\S]*?value:\s*s3/);
  assert.match(yaml, /key:\s*S3_ENDPOINT/);
  assert.match(yaml, /key:\s*S3_REGION/);
  assert.match(yaml, /key:\s*S3_BUCKET/);
  assert.match(yaml, /type:\s*keyvalue/);
  assert.match(yaml, /name:\s*our-little-world-redis/);
  assert.match(yaml, /ipAllowList:\s*\[\]/);
  assert.match(yaml, /maxmemoryPolicy:\s*noeviction/);
  assert.match(yaml, /key:\s*REDIS_URL[\s\S]*?property:\s*connectionString/);
});

test('server exposes /api/health/ready and closes both dbPool and redis on shutdown', async () => {
  const source = await fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  assert.match(source, /app\.get\('\/api\/health\/ready'/);
  assert.match(source, /dbPool\.end\(\)/);
  assert.match(source, /closeRedis\(redis\)/);
  assert.match(source, /corsError\.status = 403/);
});

test('emailService escapes HTML in verification and password reset emails', async () => {
  const { verificationEmail, passwordResetEmail } = await import('../src/services/emailService.js');
  const v = verificationEmail({ name: '<script>alert(1)</script>', code: '123456' });
  assert.doesNotMatch(v.html, /<script>/);
  assert.match(v.html, /&lt;script&gt;/);

  const p = passwordResetEmail({ name: '<img onerror=alert(1)>', token: 'tok_123' });
  assert.doesNotMatch(p.html, /<img onerror/);
  assert.match(p.html, /&lt;img onerror/);
});

test('mediaController verifies parentMediaId ownership before storing media', async () => {
  const source = await fs.readFile(new URL('../src/controllers/mediaController.js', import.meta.url), 'utf8');
  assert.match(source, /findOwnedMediaForWebsite\(parentMediaId\.trim\(\),\s*website\.id,\s*req\.user\.id\)/);
  assert.match(source, /PARENT_MEDIA_NOT_FOUND/);
});

test('assertProductionSecrets validates Backblaze B2 / S3 env vars and HTTPS endpoint', async () => {
  const { assertProductionSecrets } = await import('../src/config/env.js');
  const baseProd = {
    nodeEnv: 'production',
    sessionSecret: 'a-strong-session-secret-for-tests',
    email: { resendApiKey: 're_test_key', senderAddress: 'no-reply@example.test' },
    redis: { url: 'rediss://default:secret@internal-redis.example:6379', host: '', port: 6379 },
    storage: {
      driver: 's3',
      s3: { endpoint: '', region: '', bucket: '', accessKeyId: '', secretAccessKey: '' },
    },
  };
  assert.throws(
    () => assertProductionSecrets(baseProd),
    /S3\/B2 storage is enabled but missing required settings:.*S3_ENDPOINT.*S3_REGION.*S3_BUCKET.*S3_ACCESS_KEY_ID.*S3_SECRET_ACCESS_KEY/,
  );

  assert.throws(
    () => assertProductionSecrets({
      ...baseProd,
      storage: {
        driver: 's3',
        s3: {
          endpoint: 'http://s3.us-east-005.backblazeb2.com',
          region: 'us-east-005',
          bucket: 'ourlittleworld-media',
          accessKeyId: 'test-key-id',
          secretAccessKey: 'test-secret-key',
        },
      },
    }),
    /S3_ENDPOINT must use https:\/\//,
  );

  assert.doesNotThrow(() => assertProductionSecrets({
    ...baseProd,
    storage: {
      driver: 's3',
      s3: {
        endpoint: 'https://s3.us-east-005.backblazeb2.com',
        region: 'us-east-005',
        bucket: 'ourlittleworld-media',
        accessKeyId: 'test-key-id',
        secretAccessKey: 'test-secret-key',
      },
    },
  }));
});

test('Backblaze B2 / S3MediaStorageAdapter supports upload, download, delete, presigned URLs, and surfaces credential errors', async () => {
  const { S3MediaStorageAdapter, createMediaStorageAdapter } = await import('../src/services/mediaStorageService.js');

  const adapterFromFactory = createMediaStorageAdapter({
    driver: 's3',
    s3: {
      endpoint: 'https://s3.us-east-005.backblazeb2.com',
      region: 'us-east-005',
      bucket: 'ourlittleworld-media',
      accessKeyId: 'test-key',
      secretAccessKey: 'test-secret',
    },
  }, os.tmpdir());
  assert.ok(adapterFromFactory instanceof S3MediaStorageAdapter);
  assert.equal(adapterFromFactory.region, 'us-east-005');
  assert.equal(adapterFromFactory.forcePathStyle, true);
  assert.equal(adapterFromFactory.bucket, 'ourlittleworld-media');

  const store = new Map();
  let failAuth = false;
  const mockCommands = {
    PutObjectCommand: class { constructor(p) { this.type = 'put'; this.p = p; } },
    GetObjectCommand: class { constructor(p) { this.type = 'get'; this.p = p; } },
    HeadObjectCommand: class { constructor(p) { this.type = 'head'; this.p = p; } },
    DeleteObjectCommand: class { constructor(p) { this.type = 'del'; this.p = p; } },
  };
  const mockClient = {
    async send(cmd) {
      if (failAuth) throw Object.assign(new Error('InvalidAccessKeyId'), { name: 'InvalidAccessKeyId' });
      if (cmd.type === 'put') { store.set(cmd.p.Key, { body: cmd.p.Body, contentType: cmd.p.ContentType }); return {}; }
      if (cmd.type === 'head') {
        const item = store.get(cmd.p.Key);
        if (!item) throw Object.assign(new Error('NotFound'), { name: 'NotFound', $metadata: { httpStatusCode: 404 } });
        return { ContentLength: item.body.length };
      }
      if (cmd.type === 'get') {
        const item = store.get(cmd.p.Key);
        if (!item) throw Object.assign(new Error('NoSuchKey'), { name: 'NoSuchKey' });
        return { Body: item.body };
      }
      if (cmd.type === 'del') { store.delete(cmd.p.Key); return {}; }
      return {};
    },
  };
  const mockPresigner = async (client, cmd, opts) => `https://s3.us-east-005.backblazeb2.com/${cmd.p.Bucket}/${cmd.p.Key}?X-Amz-Expires=${opts.expiresIn}`;

  const adapter = new S3MediaStorageAdapter({
    bucket: 'ourlittleworld-media',
    endpoint: 'https://s3.us-east-005.backblazeb2.com/',
    region: 'us-east-005',
    accessKeyId: 'test-key',
    secretAccessKey: 'test-secret',
    forcePathStyle: true,
    client: mockClient,
    commands: mockCommands,
    presigner: mockPresigner,
  });

  const photo = Buffer.from('fake-png-bytes');
  const audio = Buffer.from('fake-mp3-bytes');
  await adapter.put('images/u1/photo.png', photo, 'image/png');
  await adapter.put('music/u1/song.mp3', audio, 'audio/mpeg');
  assert.deepEqual(await adapter.get('images/u1/photo.png'), photo);
  assert.equal((await adapter.stat('music/u1/song.mp3')).size, audio.length);

  const url = await adapter.getPresignedUrl('images/u1/photo.png', { expiresIn: 10 });
  assert.match(url, /ourlittleworld-media\/images\/u1\/photo\.png\?X-Amz-Expires=60$/);
  await assert.rejects(() => adapter.getPresignedUrl('../escape.png'), /Unsafe storage key/);

  await adapter.remove('images/u1/photo.png');
  await assert.rejects(() => adapter.stat('images/u1/photo.png'), { name: 'NotFound' });
  await adapter.remove('images/u1/already-deleted.png');

  failAuth = true;
  await assert.rejects(() => adapter.put('images/u1/fail.png', photo, 'image/png'), { name: 'InvalidAccessKeyId' });
});
