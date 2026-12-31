import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

// Ensure storage adapter resolves to local disk even if a developer .env sets S3/B2.
const prevStorageDriver = process.env.STORAGE_DRIVER;
process.env.STORAGE_DRIVER = 'local';

const { app } = await import('../src/server.js');
const { redis } = await import('../src/config/redis.js');
const { dbPool } = await import('../src/config/database.js');
const { env } = await import('../src/config/env.js');
const { issuePreviewUnlock, revokeWebsiteUnlocks, unlockCookieName } = await import('../src/services/previewUnlockService.js');
const { sanitizeSafeImageUrl } = await import('../../frontend/js/storage.js');

test.after(async () => {
  if (prevStorageDriver === undefined) delete process.env.STORAGE_DRIVER;
  else process.env.STORAGE_DRIVER = prevStorageDriver;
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

test('Express middleware order, valid JPEG/PNG/MP3 uploads, retrieval, deletion, and locked media gating', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-upload-test-'));
  const origStorageDriver = env.storage.driver;
  const origStorageDir = env.storage.localDir;
  env.storage.driver = 'local';
  env.storage.localDir = tempDir;

  const origRedisGet = redis.get;
  const origRedisSet = redis.set;
  const origRedisPing = redis.ping;
  const origRedisIncr = redis.incr;
  const origRedisTtl = redis.ttl;
  const origRedisDel = redis.del;
  const origRedisExpire = redis.expire;
  const origDbExecute = dbPool.execute;

  const redisMap = new Map();
  const mediaStore = new Map();
  let lockedSitePublished = true;

  redis.ping = async () => 'PONG';
  redis.incr = async (k) => {
    const next = Number(redisMap.get(k) || '1') + 1;
    redisMap.set(k, String(next));
    return next;
  };
  redis.ttl = async () => 900;
  redis.del = async (k) => { redisMap.delete(k); return 1; };
  redis.expire = async () => 1;
  redis.set = async (k, v) => { redisMap.set(k, String(v)); return 'OK'; };
  redis.get = async (key) => {
    if (String(key).startsWith('session:')) {
      return JSON.stringify({ userId: 'u-test-1', email: 'creator@example.com' });
    }
    return redisMap.has(key) ? redisMap.get(key) : null;
  };

  dbPool.execute = async (sql, params = []) => {
    const q = String(sql);
    if (q.includes('FROM users')) {
      return [[{ id: 'u-test-1', username: 'creator', email: 'creator@example.com', email_verified: 1, account_status: 'active' }]];
    }
    if (q.includes('FROM websites') && q.includes('WHERE id = ? AND owner_id = ?')) {
      return [[{
        id: params[0],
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
      let total = 0;
      for (const m of mediaStore.values()) total += m.size_bytes;
      return [[{ totalBytes: total }]];
    }
    if (q.includes('INSERT INTO website_media')) {
      const [id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key, checksum_sha256, width, height, processing_status, visibility, is_variant, parent_media_id] = params;
      mediaStore.set(id, {
        id,
        website_id,
        owner_id,
        category,
        original_name,
        mime_type,
        size_bytes,
        storage_key,
        checksum_sha256,
        width,
        height,
        processing_status,
        visibility,
        is_variant,
        parent_media_id,
        created_at: new Date().toISOString(),
      });
      return [{ affectedRows: 1 }];
    }
    if (q.includes('FROM website_media m') && q.includes('JOIN websites w')) {
      const rec = mediaStore.get(params[0]);
      if (!rec || !lockedSitePublished) return [[]];
      return [[{
        ...rec,
        preview_password_enabled: 1,
        preview_password_hash: '$2b$12$hashedpasswordplaceholder',
      }]];
    }
    if (q.includes('FROM website_media WHERE id = ? AND owner_id = ?')) {
      const rec = mediaStore.get(params[0]);
      return [rec && rec.owner_id === params[1] ? [rec] : []];
    }
    if (q.includes('FROM websites') && q.includes("status = 'published'")) {
      return [[]];
    }
    if (q.includes('DELETE FROM website_media WHERE id = ? AND owner_id = ?')) {
      const existed = mediaStore.delete(params[0]);
      return [{ affectedRows: existed ? 1 : 0 }];
    }
    return [[]];
  };

  try {
    await withServer(async (baseUrl) => {
      const { csrfToken, cookieHeader } = await getCsrfCookie(baseUrl);
      const authCookie = `${cookieHeader}; ${env.sessionCookieName}=sess-test-token`;

      // 1. Ordinary JSON route: 50 KB passes body parser; 200 KB returns 413
      const res50k = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookieHeader },
        body: JSON.stringify({ email: 'a@example.com', password: 'Password123!', pad: 'x'.repeat(50 * 1024) }),
      });
      assert.notEqual(res50k.status, 413);

      const res200k = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookieHeader },
        body: JSON.stringify({ email: 'a@example.com', pad: 'x'.repeat(200 * 1024) }),
      });
      assert.equal(res200k.status, 413);

      // 2. Large draft save: no CSRF -> 403, no auth -> 401, auth 200KB/3MB -> 200, auth 4.5MB -> 413
      const draft200k = JSON.stringify({ title: 'Site', draftConfig: { note: 'x'.repeat(200 * 1024) } });
      const draft3m = JSON.stringify({ title: 'Site', draftConfig: { note: 'x'.repeat(3 * 1024 * 1024) } });
      const draft45m = JSON.stringify({ title: 'Site', draftConfig: { note: 'x'.repeat(4.5 * 1024 * 1024) } });

      assert.equal((await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: draft200k,
      })).status, 403);

      assert.equal((await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookieHeader }, body: draft3m,
      })).status, 401);

      assert.equal((await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie }, body: draft200k,
      })).status, 200);

      assert.equal((await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie }, body: draft3m,
      })).status, 200);

      assert.equal((await fetch(`${baseUrl}/api/websites/site-1`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie }, body: draft45m,
      })).status, 413);

      // 3. Valid JPEG, PNG, and MP3 uploads -> 201 -> retrieve -> locked public gating -> delete -> 404
      const validSamples = [
        { name: 'photo.jpg', mimeType: 'image/jpeg', bytes: Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46]) },
        { name: 'photo.png', mimeType: 'image/png', bytes: Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00]) },
        { name: 'song.mp3', mimeType: 'audio/mpeg', bytes: Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x21]) },
      ];

      for (const sample of validSamples) {
        const upRes = await fetch(`${baseUrl}/api/websites/site-1/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: authCookie },
          body: JSON.stringify({
            name: sample.name,
            mimeType: sample.mimeType,
            dataBase64: sample.bytes.toString('base64'),
          }),
        });
        assert.equal(upRes.status, 201, `Valid ${sample.mimeType} upload should return 201`);
        const upBody = await upRes.json();
        assert.equal(upBody.media.mimeType, sample.mimeType);
        assert.equal(upBody.media.size, sample.bytes.length);

        // Owner private retrieval succeeds with exact bytes
        const getPriv = await fetch(`${baseUrl}/api/media/${upBody.media.id}`, {
          headers: { Cookie: authCookie },
        });
        assert.equal(getPriv.status, 200);
        assert.equal(getPriv.headers.get('cache-control'), 'private, no-store');
        const downloaded = Buffer.from(await getPriv.arrayBuffer());
        assert.deepEqual(downloaded, sample.bytes);

        // Public locked media rejected without unlock cookie (403 MEDIA_LOCKED)
        const getLocked = await fetch(`${baseUrl}/api/public/media/${upBody.media.id}`);
        assert.equal(getLocked.status, 403);

        // Another website's unlock cookie rejected (403)
        const otherTok = await issuePreviewUnlock('site-other', redis);
        const getWrongSite = await fetch(`${baseUrl}/api/public/media/${upBody.media.id}`, {
          headers: { Cookie: `${unlockCookieName('site-other')}=${otherTok}` },
        });
        assert.equal(getWrongSite.status, 403);

        // Correct website unlock cookie succeeds (200) with private, no-store
        const okTok = await issuePreviewUnlock('site-1', redis);
        const getUnlocked = await fetch(`${baseUrl}/api/public/media/${upBody.media.id}`, {
          headers: { Cookie: `${unlockCookieName('site-1')}=${okTok}` },
        });
        assert.equal(getUnlocked.status, 200);
        assert.equal(getUnlocked.headers.get('cache-control'), 'private, no-store');

        // Unpublish/password change revokes unlock token immediately
        await revokeWebsiteUnlocks('site-1', redis);
        const getRevoked = await fetch(`${baseUrl}/api/public/media/${upBody.media.id}`, {
          headers: { Cookie: `${unlockCookieName('site-1')}=${okTok}` },
        });
        assert.equal(getRevoked.status, 403);

        // Owner delete removes record & storage file
        const delRes = await fetch(`${baseUrl}/api/media/${upBody.media.id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': csrfToken, Cookie: authCookie },
        });
        assert.equal(delRes.status, 204);

        const getAfterDel = await fetch(`${baseUrl}/api/media/${upBody.media.id}`, {
          headers: { Cookie: authCookie },
        });
        assert.equal(getAfterDel.status, 404);
      }
    });
  } finally {
    env.storage.driver = origStorageDriver;
    env.storage.localDir = origStorageDir;
    redis.get = origRedisGet;
    redis.set = origRedisSet;
    redis.ping = origRedisPing;
    redis.incr = origRedisIncr;
    redis.ttl = origRedisTtl;
    redis.del = origRedisDel;
    redis.expire = origRedisExpire;
    dbPool.execute = origDbExecute;
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
});

test('CSP headers allow external HTTPS images while preserving script/frame protections and safe URL checks', async () => {
  const [headersTxt, serverSrc, adminHtml] = await Promise.all([
    fs.readFile(new URL('../../frontend/_headers', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
  ]);

  assert.match(headersTxt, /img-src 'self' data: blob: https:;/);
  assert.match(headersTxt, /connect-src 'self' https:/);
  assert.doesNotMatch(headersTxt, /connect-src[^;]*\bhttp:/);
  assert.match(headersTxt, /Strict-Transport-Security:\s*max-age=31536000/);
  assert.match(headersTxt, /script-src 'self'/);
  assert.doesNotMatch(headersTxt, /script-src[^;]*'unsafe-inline'/);
  assert.match(headersTxt, /frame-ancestors 'none'/);
  assert.match(headersTxt, /X-Frame-Options:\s*DENY/);
  assert.match(headersTxt, /challenges\.cloudflare\.com/);
  assert.match(headersTxt, /accounts\.google\.com/);
  const adminScript = adminHtml.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(adminScript, 'admin inline module must be pinned in CSP');
  const adminScriptHash = crypto.createHash('sha256').update(adminScript[1]).digest('base64');
  assert.ok(headersTxt.includes(`'sha256-${adminScriptHash}'`), 'admin script hash must match exactly');
  assert.match(serverSrc, /imgSrc:\s*\["'self'",\s*'data:',\s*'blob:',\s*'https:'\]/);
  assert.match(serverSrc, /connectSrc:\s*\["'self'",\s*'https:'/);
  assert.doesNotMatch(serverSrc, /connectSrc:\s*\[[^\]]*'http:'/);

  assert.equal(sanitizeSafeImageUrl('https://images.example.com/couple.jpg'), 'https://images.example.com/couple.jpg');
  assert.equal(sanitizeSafeImageUrl('https://lh3.googleusercontent.com/a/test'), 'https://lh3.googleusercontent.com/a/test');
  assert.equal(sanitizeSafeImageUrl('/assets/icons/favicon.svg'), '/assets/icons/favicon.svg');
  assert.equal(sanitizeSafeImageUrl('blob:https://ourlittleworld.adityasam2007.workers.dev/123'), 'blob:https://ourlittleworld.adityasam2007.workers.dev/123');
  assert.equal(sanitizeSafeImageUrl('http://insecure.example.com/photo.jpg'), '');
  assert.equal(sanitizeSafeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeImageUrl('data:text/html,<script>alert(1)</script>'), '');
});
