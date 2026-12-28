import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { app } from '../src/server.js';
import { redis } from '../src/config/redis.js';
import { dbPool } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { sanitizeSafeImageUrl } from '../../frontend/js/storage.js';

test.after(async () => {
  redis.disconnect();
  await dbPool.end().catch(() => {});
});

async function withServer(fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

async function getCsrfCookie(baseUrl) {
  const res = await fetch(`${baseUrl}/api/auth/csrf`);
  const body = await res.json();
  const rawSetCookie = res.headers.get('set-cookie') || '';
  const cookiePair = rawSetCookie.split(';')[0];
  return { csrfToken: body.csrfToken, cookieHeader: cookiePair };
}

test('Express middleware order enforces 100kb global limit while allowing 200KB/3MB on scoped large routes after CSRF/auth', async () => {
  const origRedisGet = redis.get;
  const origRedisPing = redis.ping;
  const origRedisIncr = redis.incr;
  const origRedisTtl = redis.ttl;
  const origRedisDel = redis.del;
  const origRedisExpire = redis.expire;
  const origDbExecute = dbPool.execute;

  redis.ping = async () => 'PONG';
  redis.incr = async () => 1;
  redis.ttl = async () => 900;
  redis.del = async () => 1;
  redis.expire = async () => 1;
  redis.get = async (key) => {
    if (String(key).startsWith('session:')) {
      return JSON.stringify({ userId: 'u-test-1', email: 'creator@example.com' });
    }
    return null;
  };
  dbPool.execute = async (sql) => {
    const q = String(sql);
    if (q.includes('FROM users')) {
      return [[{ id: 'u-test-1', username: 'creator', email: 'creator@example.com', email_verified: 1, account_status: 'active' }]];
    }
    if (q.includes('FROM websites')) {
      return [[{
        id: 'site-1',
        owner_id: 'u-test-1',
        title: 'Site',
        slug: 'site-1',
        status: 'draft',
        draft_config: '{}',
        published_config: null,
        updated_at: '2026-12-28T00:00:00.000Z',
      }]];
    }
    if (q.includes('UPDATE websites SET')) {
      return [{ affectedRows: 1 }];
    }
    if (q.includes('COALESCE(SUM(size_bytes)')) {
      return [[{ totalBytes: 0 }]];
    }
    return [[]];
  };

  try {
    await withServer(async (baseUrl) => {
      const { csrfToken, cookieHeader } = await getCsrfCookie(baseUrl);
      const authCookie = `${cookieHeader}; ${env.sessionCookieName}=sess-test-token`;

      // 1. Ordinary JSON route: 50 KB passes body parser (reaches Turnstile/validation, NOT 413)
      const body50k = JSON.stringify({ email: 'a@example.com', password: 'Password123!', pad: 'x'.repeat(50 * 1024) });
      const res50k = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookieHeader },
        body: body50k,
      });
      assert.notEqual(res50k.status, 413, '50 KB on ordinary route should not return 413');

      // 2. Ordinary JSON route: 200 KB rejected with 413
      const body200k = JSON.stringify({ email: 'a@example.com', pad: 'x'.repeat(200 * 1024) });
      const res200k = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookieHeader },
        body: body200k,
      });
      assert.equal(res200k.status, 413, '200 KB on ordinary route must return 413');

      // 3. Large draft save without CSRF -> 403 BEFORE body parsing
      const draft200k = JSON.stringify({ title: 'Site', draftConfig: { note: 'x'.repeat(200 * 1024) } });
      const resNoCsrf = await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: draft200k,
      });
      assert.equal(resNoCsrf.status, 403);

      // 4. Unauthenticated 3 MB draft save -> 401 BEFORE body parsing
      const draft3m = JSON.stringify({ title: 'Site', draftConfig: { note: 'x'.repeat(3 * 1024 * 1024) } });
      const resNoAuth3m = await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookieHeader },
        body: draft3m,
      });
      assert.equal(resNoAuth3m.status, 401);

      // 5. Authenticated 200 KB and 3 MB draft saves -> 200 OK
      const resAuth200k = await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie },
        body: draft200k,
      });
      assert.equal(resAuth200k.status, 200, 'Authenticated 200 KB draft save must succeed');

      const resAuth3m = await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie },
        body: draft3m,
      });
      assert.equal(resAuth3m.status, 200, 'Authenticated 3 MB draft save must succeed');

      // 6. Authenticated >4 MB draft save -> 413
      const draft45m = JSON.stringify({ title: 'Site', draftConfig: { note: 'x'.repeat(4.5 * 1024 * 1024) } });
      const resAuth45m = await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie },
        body: draft45m,
      });
      assert.equal(resAuth45m.status, 413, 'Payload above 4 MB route limit must return 413');

      // 7. Authenticated media upload with unsupported content type -> 400 (passed 100kb gate & auth)
      const badMedia = JSON.stringify({
        name: 'script.html',
        mimeType: 'text/html',
        dataBase64: Buffer.from('<html></html>').toString('base64').padEnd(220 * 1024, 'A'),
      });
      const resBadMedia = await fetch(`${baseUrl}/api/websites/site-1/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie },
        body: badMedia,
      });
      assert.equal(resBadMedia.status, 400, 'Unsupported media type over 100 KB must fail validation (400), not 413');
    });
  } finally {
    redis.get = origRedisGet;
    redis.ping = origRedisPing;
    redis.incr = origRedisIncr;
    redis.ttl = origRedisTtl;
    redis.del = origRedisDel;
    redis.expire = origRedisExpire;
    dbPool.execute = origDbExecute;
  }
});

test('CSP headers allow external HTTPS images while preserving script/frame protections and safe URL checks', async () => {
  const [headersTxt, serverSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/_headers', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8'),
  ]);

  assert.match(headersTxt, /img-src 'self' data: blob: https:;/);
  assert.doesNotMatch(headersTxt, /script-src[^;]*\shttps:(?!\/\/)/);
  assert.match(headersTxt, /frame-ancestors 'none'/);
  assert.match(headersTxt, /X-Frame-Options:\s*DENY/);
  assert.match(headersTxt, /challenges\.cloudflare\.com/);
  assert.match(headersTxt, /accounts\.google\.com/);
  assert.match(serverSrc, /imgSrc:\s*\["'self'",\s*'data:',\s*'blob:',\s*'https:'\]/);

  assert.equal(sanitizeSafeImageUrl('https://images.example.com/couple.jpg'), 'https://images.example.com/couple.jpg');
  assert.equal(sanitizeSafeImageUrl('https://lh3.googleusercontent.com/a/test'), 'https://lh3.googleusercontent.com/a/test');
  assert.equal(sanitizeSafeImageUrl('/assets/icons/favicon.svg'), '/assets/icons/favicon.svg');
  assert.equal(sanitizeSafeImageUrl('blob:https://ourlittleworld.adityasam2007.workers.dev/123'), 'blob:https://ourlittleworld.adityasam2007.workers.dev/123');
  assert.equal(sanitizeSafeImageUrl('http://insecure.example.com/photo.jpg'), '');
  assert.equal(sanitizeSafeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeImageUrl('data:text/html,<script>alert(1)</script>'), '');
});
