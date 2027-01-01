import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { cleanupExpiredImages, isRetentionExempt } from '../src/services/mediaRetentionService.js';
import { createWebsiteMedia } from '../src/models/mediaModel.js';
import {
  issuePreviewUnlock,
  verifyPreviewUnlock,
  revokeWebsiteUnlocks,
  previewUnlockCookieOptions,
} from '../src/services/previewUnlockService.js';
import { redis } from '../src/config/redis.js';

test('retention safety: fails closed when migration 015 column is missing and protects all keepsakes', async () => {
  let removeCalled = 0;
  let deleteCalled = 0;
  const mockDb = {
    async execute(sql) {
      if (sql.startsWith('SELECT')) {
        const err = new Error("Unknown column 'media_purpose' in 'field list'");
        err.code = 'ER_BAD_FIELD_ERROR';
        throw err;
      }
      deleteCalled += 1;
      return [{ affectedRows: 0 }];
    },
  };
  const res = await cleanupExpiredImages({
    db: mockDb,
    storage: { async remove() { removeCalled += 1; } },
    now: new Date('2026-12-29T12:00:00Z'),
  });

  assert.equal(res.aborted, true);
  assert.equal(res.reason, 'MIGRATION_015_REQUIRED');
  assert.equal(res.deleted, 0);
  assert.equal(removeCalled, 0);
  assert.equal(deleteCalled, 0);

  // Exemption rules cover handwritten letters, voice notes, documents, and voice-notes category
  assert.equal(isRetentionExempt({ media_purpose: 'handwritten_letter', category: 'images' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'voice_note', category: 'audio' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'general', category: 'documents' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'general', category: 'voice-notes' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'general', category: 'images' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'temporary', category: 'images', retention_expires_at: '2026-12-10 00:00:00.000', retention_policy: 'expiring_10d' }), false);
});

test('retention safety: retries cleanly after transient storage failure and removes DB row on 404', async () => {
  const deletedIds = [];
  const mockDb = {
    async execute(sql, params) {
      if (sql.startsWith('SELECT')) {
        assert.match(sql, /media_purpose NOT IN \('handwritten_letter', 'voice_note'\)/);
        assert.match(sql, /LIMIT \d+/);
        return [[
          { id: 'img-transient', storage_key: 'images/u/a.jpg', media_purpose: 'temporary', category: 'images', retention_expires_at: '2026-12-10 00:00:00.000', retention_policy: 'expiring_10d' },
          { id: 'img-missing', storage_key: 'images/u/b.jpg', media_purpose: 'temporary', category: 'images', retention_expires_at: '2026-12-10 00:00:00.000', retention_policy: 'expiring_10d' },
          { id: 'hw-exempt', storage_key: 'images/u/hw.jpg', media_purpose: 'handwritten_letter', category: 'images', retention_expires_at: null, retention_policy: 'permanent' },
          { id: 'vn-exempt', storage_key: 'audio/u/vn.webm', media_purpose: 'voice_note', category: 'voice-notes', retention_expires_at: null, retention_policy: 'permanent' },
        ]];
      }
      if (sql.startsWith('DELETE')) deletedIds.push(params[0]);
      return [{ affectedRows: 1 }];
    },
  };
  const mockStorage = {
    async remove(key) {
      if (key === 'images/u/a.jpg') throw new Error('Transient network error');
      if (key === 'images/u/b.jpg') {
        const err = new Error('NoSuchKey');
        err.code = 'ENOENT';
        throw err;
      }
    },
  };

  const res = await cleanupExpiredImages({ db: mockDb, storage: mockStorage, now: new Date('2026-12-29T12:00:00Z') });
  assert.equal(res.deleted, 1);
  assert.equal(res.failed, 1);
  assert.deepEqual(deletedIds, ['img-missing']);
});

test('retention metadata writes are mandatory, rollback on failure, and map missing schema to MIGRATION_REQUIRED', async () => {
  const mediaModelSrc = await fs.readFile(new URL('../src/models/mediaModel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(mediaModelSrc, /\.catch\(\(\) => \{\}\)/);
  assert.match(mediaModelSrc, /media_retention_metadata_save_failed/);
  assert.match(mediaModelSrc, /MIGRATION_REQUIRED/);
  assert.match(mediaModelSrc, /MEDIA_METADATA_SAVE_FAILED/);

  // 1. Successful handwritten-letter upload persists media_purpose and NULL expiry
  const okUpdates = [];
  const okDb = {
    async execute(sql, params) {
      if (sql.startsWith('UPDATE')) okUpdates.push({ sql, params });
      if (sql.startsWith('SELECT')) {
        return [[{
          id: params[0], website_id: 'w1', owner_id: 'u1', category: 'images',
          original_name: 'letter.jpg', mime_type: 'image/jpeg', size_bytes: 1200,
          storage_key: 'images/u1/letter.jpg', processing_status: 'ready', visibility: 'private',
        }]];
      }
      return [{ affectedRows: 1 }];
    },
  };
  const created = await createWebsiteMedia({
    websiteId: 'w1', ownerId: 'u1', category: 'images', originalName: 'letter.jpg',
    mimeType: 'image/jpeg', sizeBytes: 1200, storageKey: 'images/u1/letter.jpg',
    mediaPurpose: 'handwritten_letter', db: okDb,
  });
  assert.equal(created.media_purpose, 'handwritten_letter');
  assert.equal(okUpdates.length, 1);
  assert.match(okUpdates[0].sql, /media_purpose = \?, retention_expires_at = NULL/);

  // 2. Handwritten-letter metadata failure with missing column -> rollback DB row & throw 503 MIGRATION_REQUIRED
  for (const scenario of [
    { category: 'images', mediaPurpose: 'handwritten_letter', code: 'ER_BAD_FIELD_ERROR', expectedCode: 'MIGRATION_REQUIRED', expectedStatus: 503 },
    { category: 'voice-notes', mediaPurpose: 'voice_note', code: 'ECONNRESET', expectedCode: 'MEDIA_METADATA_SAVE_FAILED', expectedStatus: 500 },
    { category: 'images', mediaPurpose: 'general', code: 'ER_BAD_FIELD_ERROR', expectedCode: 'MIGRATION_REQUIRED', expectedStatus: 503 },
  ]) {
    let deletedId = null;
    const failDb = {
      async execute(sql, params) {
        if (sql.startsWith('UPDATE')) {
          const err = new Error('Simulated metadata failure');
          err.code = scenario.code;
          throw err;
        }
        if (sql.startsWith('DELETE')) deletedId = params[0];
        return [{ affectedRows: 1 }];
      },
    };
    await assert.rejects(
      () => createWebsiteMedia({
        websiteId: 'w1', ownerId: 'u1', category: scenario.category, originalName: 'f.bin',
        mimeType: 'application/octet-stream', sizeBytes: 100, storageKey: 'k/f.bin',
        mediaPurpose: scenario.mediaPurpose, db: failDb,
      }),
      (err) => err.code === scenario.expectedCode && err.status === scenario.expectedStatus,
    );
    assert.ok(deletedId, `Expected DB rollback DELETE for ${scenario.mediaPurpose}`);
  }
});

test('recipient unlock end-to-end token lifecycle, multi-revocation, cross-site isolation, and cache headers', async () => {
  const store = new Map();
  const origGet = redis.get;
  const origSet = redis.set;
  const origIncr = redis.incr;
  redis.get = async (k) => (store.has(k) ? store.get(k) : null);
  redis.set = async (k, v) => { store.set(k, String(v)); return 'OK'; };
  redis.incr = async (k) => {
    const next = (Number(store.get(k) || 0) + 1);
    store.set(k, String(next));
    return next;
  };

  try {
    const opts = previewUnlockCookieOptions();
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.path, '/api/public');

    // Before unlock -> denied
    assert.equal(await verifyPreviewUnlock('site-a', ''), false);
    assert.equal(await verifyPreviewUnlock('site-a', 'invalid-token'), false);

    // Token issued with no existing version key is initially valid
    const tokA1 = await issuePreviewUnlock('site-a');
    assert.equal(await verifyPreviewUnlock('site-a', tokA1), true);
    assert.equal(await verifyPreviewUnlock('site-b', tokA1), false);

    // First revocation invalidates tokA1
    await revokeWebsiteUnlocks('site-a');
    assert.equal(await verifyPreviewUnlock('site-a', tokA1), false);

    // New token issued after first revocation is valid; site-b remains isolated
    const tokA2 = await issuePreviewUnlock('site-a');
    assert.equal(await verifyPreviewUnlock('site-a', tokA2), true);
    assert.equal(await verifyPreviewUnlock('site-b', tokA2), false);

    // Second revocation invalidates tokA2
    await revokeWebsiteUnlocks('site-a');
    assert.equal(await verifyPreviewUnlock('site-a', tokA2), false);
  } finally {
    redis.get = origGet;
    redis.set = origSet;
    redis.incr = origIncr;
  }

  // Verify private, no-store cache headers are set in all 3 public listing controllers
  const [tracksSrc, photosSrc, assignSrc] = await Promise.all([
    fs.readFile(new URL('../src/controllers/trackController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/photoController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/trackAssignmentController.js', import.meta.url), 'utf8'),
  ]);
  for (const src of [tracksSrc, photosSrc, assignSrc]) {
    assert.match(src, /verifyPreviewUnlock/);
    assert.match(src, /private,\s*no-store/);
  }
});

test('staging blockers: admin cleanup returns 503 on abort, mediaController logs rollback failures, auth.js waits for /api/auth/me', async () => {
  const [adminCtrlSrc, adminHtml, mediaCtrlSrc, authSrc] = await Promise.all([
    fs.readFile(new URL('../src/controllers/adminController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/mediaController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
  ]);

  // 1. Admin cleanup surfaces aborted / MIGRATION_015_REQUIRED with HTTP 503
  assert.match(adminCtrlSrc, /if \(result\?\.aborted\)/);
  assert.match(adminCtrlSrc, /res\.status\(503\)\.json\(/);
  assert.match(adminCtrlSrc, /MIGRATION_015_REQUIRED/);
  assert.match(adminCtrlSrc, /retention_cleanup_aborted/);

  // Admin UI checks result.aborted and displays translated migrationPending error (never success)
  assert.match(adminHtml, /const result = await api\('\/api\/admin\/media\/cleanup-expired'/);
  assert.match(adminHtml, /if \(result\?\.aborted\)/);
  assert.match(adminHtml, /t\('admin\.migrationPending'\)/);

  // 2. mediaController logs structured orphan-object failure without silent catch or leaking storageKey
  assert.doesNotMatch(mediaCtrlSrc, /storage\.remove\(storageKey\)\.catch\(\(\) => \{\}\)/);
  assert.match(mediaCtrlSrc, /media_upload_rollback_storage_cleanup_failed/);
  const rollbackBlock = mediaCtrlSrc.slice(mediaCtrlSrc.indexOf('media_upload_rollback_storage_cleanup_failed') - 120, mediaCtrlSrc.indexOf('throw error;'));
  assert.doesNotMatch(rollbackBlock, /storageKey\s*:/);

  // 3. auth.js does not paint account label from stale sessionStorage before /api/auth/me confirms
  assert.doesNotMatch(authSrc, /const session = getCreatorSession\(\);\s*if \(session\) updateAccountLabel/);
  assert.match(authSrc, /apiRequest\("\/api\/auth\/me"(?:,\s*\{ cache: "no-store" \})?\)/);
});
