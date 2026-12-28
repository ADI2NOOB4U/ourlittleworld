import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { buildPoolOptions } from '../src/config/database.js';
import { buildRedisClientArgs } from '../src/config/redis.js';
import { handleRequest } from '../../worker.mjs';

test('production frontend source uses the same-origin API base', async () => {
  const html = await fs.readFile(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /<meta name="api-base" content="">/);
  assert.doesNotMatch(html, /<meta name="api-base" content="https?:\/\/(?:127\.0\.0\.1|localhost)/i);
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
