import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  previewUnlockCookieOptions,
  issuePreviewUnlock,
  verifyPreviewUnlock,
  revokeWebsiteUnlocks,
} from '../src/services/previewUnlockService.js';
import { listAdminImages, listAdminAudit } from '../src/models/adminMediaModel.js';
import { listAdminUsers, listLoginActivity } from '../src/models/loginActivityModel.js';
import { publicMediaMetadata } from '../src/models/mediaModel.js';

function createMemoryRedis() {
  const store = new Map();
  return {
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async set(k, v) { store.set(k, String(v)); },
    async incr(k) {
      const next = (Number(store.get(k)) || 1) + 1;
      store.set(k, String(next));
      return next;
    },
  };
}

test('unlock cookie scopes to /api/public, stays HttpOnly, and revokes/isolates per website', async () => {
  const opts = previewUnlockCookieOptions();
  assert.equal(opts.httpOnly, true);
  assert.equal(opts.path, '/api/public');
  assert.equal(opts.sameSite, 'lax');

  const redis = createMemoryRedis();
  const tokA = await issuePreviewUnlock('site-a', redis);
  assert.equal(await verifyPreviewUnlock('site-a', tokA, redis), true);
  assert.equal(await verifyPreviewUnlock('site-b', tokA, redis), false); // isolated
  assert.equal(await verifyPreviewUnlock('site-a', 'invalid-token', redis), false);

  await revokeWebsiteUnlocks('site-a', redis);
  assert.equal(await verifyPreviewUnlock('site-a', tokA, redis), false); // revoked
});

test('all 5 admin pagination queries use bounded integer LIMIT/OFFSET (never LIMIT ? OFFSET ?)', async () => {
  const [adminMediaSrc, loginActivitySrc] = await Promise.all([
    fs.readFile(new URL('../src/models/adminMediaModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/loginActivityModel.js', import.meta.url), 'utf8'),
  ]);
  assert.doesNotMatch(adminMediaSrc, /LIMIT\s+\?\s+OFFSET\s+\?/i);
  assert.doesNotMatch(loginActivitySrc, /LIMIT\s+\?\s+OFFSET\s+\?/i);

  const queries = [];
  const mockDb = {
    async execute(sql, params = []) {
      queries.push({ sql, params });
      if (sql.includes('COUNT(*)')) return [[{ total: 42 }]];
      return [[]];
    },
  };

  await listAdminUsers({ page: -5, limit: 9999, search: 'alice', db: mockDb });
  await listLoginActivity({ page: 'abc', limit: 0, email: 'bob', db: mockDb });
  await listAdminImages({ page: 3, limit: 10, search: 'cat', db: mockDb });
  await listAdminAudit({ page: 2, limit: 25, db: mockDb });

  const limitQueries = queries.filter((q) => /LIMIT\s+\d+\s+OFFSET\s+\d+/i.test(q.sql));
  assert.equal(limitQueries.length, 4);
  assert.match(limitQueries[0].sql, /LIMIT 100 OFFSET 0/); // clamped max 100, min page 1
  assert.deepEqual(limitQueries[0].params, ['%alice%']);
  assert.match(limitQueries[1].sql, /LIMIT 50 OFFSET 0/); // invalid page/limit fallback
  assert.deepEqual(limitQueries[1].params, ['%bob%']);
  assert.match(limitQueries[2].sql, /LIMIT 10 OFFSET 20/); // page 3 * 10
  assert.deepEqual(limitQueries[2].params, ['%cat%', '%cat%', '%cat%']);
  assert.match(limitQueries[3].sql, /LIMIT 25 OFFSET 25/); // page 2 * 25
});

test('publicMediaMetadata and listAdminImages report retention exemptions accurately', async () => {
  const hwMeta = publicMediaMetadata({ id: '1', category: 'images', media_purpose: 'handwritten_letter', size_bytes: 100 });
  const vnMeta = publicMediaMetadata({ id: '2', category: 'voice-notes', media_purpose: 'voice_note', size_bytes: 100 });
  const docMeta = publicMediaMetadata({ id: '3', category: 'documents', media_purpose: 'general', size_bytes: 100 });
  const imgMeta = publicMediaMetadata({ id: '4', category: 'images', media_purpose: 'general', size_bytes: 100 });
  const tempMeta = publicMediaMetadata({ id: '5', category: 'images', media_purpose: 'temporary', retention_policy: 'expiring_10d', retention_expires_at: '2026-12-11T00:00:00Z', size_bytes: 100 });

  assert.equal(hwMeta.retentionExempt, true);
  assert.equal(vnMeta.retentionExempt, true);
  assert.equal(docMeta.retentionExempt, true);
  assert.equal(imgMeta.retentionExempt, true);
  assert.equal(tempMeta.retentionExempt, false);

  const mockDb = {
    async execute(sql) {
      if (sql.includes('COUNT(*)')) return [[{ total: 2 }]];
      return [[
        { id: 'old-img', category: 'images', media_purpose: 'general', size_bytes: 10, original_name: 'a.jpg', storage_key: 'k1', created_at: '2026-01-01T00:00:00Z' },
        { id: 'old-hw', category: 'images', media_purpose: 'handwritten_letter', size_bytes: 10, original_name: 'l.jpg', storage_key: 'k2', created_at: '2026-01-01T00:00:00Z' },
      ]];
    },
  };
  const res = await listAdminImages({ db: mockDb });
  assert.equal(res.images[0].retentionExempt, false);
  assert.equal(res.images[0].expired, true);
  assert.ok(res.images[0].expiresAt);
  assert.equal(res.images[1].retentionExempt, true);
  assert.equal(res.images[1].expired, false);
  assert.equal(res.images[1].expiresAt, null);
});

test('frontend sends credentials on public media, guards catch-hearts storage, and fails closed on server draft errors', async () => {
  const [storageSrc, catchSrc, appSrc, trackCtrl, photoCtrl, assignCtrl] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/storage.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/catch-hearts.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/trackController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/photoController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/trackAssignmentController.js', import.meta.url), 'utf8'),
  ]);

  assert.doesNotMatch(storageSrc, /credentials:\s*publicMode\s*\?\s*"omit"\s*:\s*"include"/);
  assert.match(storageSrc, /fetch\(`\$\{API_BASE\}\$\{path\}`,\s*\{\s*credentials:\s*"include"\s*\}\)/);
  assert.match(catchSrc, /try\s*\{\s*bestScore\s*=\s*Number\(window\.localStorage\.getItem/);
  assert.match(appSrc, /if \(!savedDraft && websiteId\)[\s\S]{0,600}catch\s*\{\s*savedDraft = null;\s*publicUnavailable = true;/);
  [trackCtrl, photoCtrl, assignCtrl].forEach((src) => {
    assert.match(src, /verifyPreviewUnlock\(website\.id,\s*token\)/);
    assert.match(src, /private, no-store/);
  });
});
