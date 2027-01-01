import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { cleanupExpiredImages } from '../src/services/mediaRetentionService.js';

test('audit fixes: embeds wired, 10-day warning visible, admin CSRF ensured, Helmet frameSrc synced, backfill SQL present', async () => {
  const [appSrc, editorSrc, enSrc, adminHtml, serverSrc, mig013, mediaModelSrc, retentionSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/data/i18n/en.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../database/migrations/013_admin_audit_and_retention.up.sql', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/mediaModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/services/mediaRetentionService.js', import.meta.url), 'utf8'),
  ]);

  // 1. YouTube/Spotify embeds wired into app.js and editor.js
  assert.match(appSrc, /import\s*\{\s*parseMediaEmbed,\s*renderMediaEmbed\s*\}\s*from\s*"\.\/embeds\.js"/);
  assert.match(appSrc, /renderMediaEmbed\(embedBox,\s*track\.src/);
  assert.match(editorSrc, /import\s*\{[^}]*renderMediaEmbed[^}]*\}\s*from\s*"\.\/embeds\.js"/);
  assert.match(editorSrc, /renderMediaEmbed\(embedPreview,\s*track\.src/);

  // 2. Permanent keepsake retention warning in editor + backfill in migration 013 + retention_policy in migration 017
  assert.match(editorSrc, /data-i18n": "editor\.imageExpiryWarning"/);
  assert.match(enSrc, /imageExpiryWarning:\s*"Keepsake protection: Uploaded photos for Our Story and Memories are kept permanently by default/i);
  assert.match(mig013, /UPDATE website_media\s+SET retention_expires_at = DATE_ADD\(created_at, INTERVAL 10 DAY\)/i);
  assert.match(mediaModelSrc, /UPDATE website_media SET media_purpose = \?, retention_expires_at = NULL WHERE id = \?/);

  // 3. Admin CSRF ensure + DELETE res.ok validation
  assert.match(adminHtml, /async function ensureCsrfToken\(\)/);
  assert.match(adminHtml, /\/api\/auth\/csrf/);
  assert.match(adminHtml, /if \(!res\.ok\)/);

  // 4. Scheduler multi-instance Redis locking documented
  assert.match(retentionSrc, /Redis distributed lock/i);

  // 5. Helmet CSP frameSrc synchronized with _headers
  assert.match(serverSrc, /frameSrc:\s*\[[^\]]*youtube-nocookie\.com[^\]]*open\.spotify\.com/);
});

test('cleanupExpiredImages only targets explicitly expiring media with retention_expires_at', async () => {
  const queries = [];
  const mockDb = {
    async execute(sql, params) {
      queries.push({ sql, params });
      return [[]];
    },
  };
  const now = new Date('2026-12-28T12:00:00.000Z');
  const res = await cleanupExpiredImages({ db: mockDb, storage: { async remove() { throw new Error('should not be called'); } }, now });
  assert.equal(res.scanned, 0);
  assert.equal(res.deleted, 0);
  assert.equal(res.cutoff, '2026-12-28 12:00:00.000');
  assert.match(queries[0].sql, /retention_expires_at IS NOT NULL\s+AND retention_expires_at <= \?/i);
});
