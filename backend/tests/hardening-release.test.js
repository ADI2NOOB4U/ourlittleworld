import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  issuePreviewUnlock,
  verifyPreviewUnlock,
  revokeWebsiteUnlocks,
  unlockCookieName,
} from '../src/services/previewUnlockService.js';
import { deleteUserAccount } from '../src/services/accountDeletionService.js';

function createMockRedis() {
  const map = new Map();
  return {
    async get(k) { return map.has(k) ? map.get(k) : null; },
    async set(k, v) { map.set(k, String(v)); return 'OK'; },
    async incr(k) {
      const next = Number(map.get(k) || '1') + 1;
      map.set(k, String(next));
      return next;
    },
  };
}

test('preview unlock tokens are scoped per website and revoked in O(1)', async () => {
  const redis = createMockRedis();
  const tokA = await issuePreviewUnlock('site-a', redis);

  assert.equal(await verifyPreviewUnlock('site-a', tokA, redis), true);
  assert.equal(await verifyPreviewUnlock('site-b', tokA, redis), false);
  assert.equal(await verifyPreviewUnlock('site-a', 'invalid', redis), false);
  assert.notEqual(unlockCookieName('site-a'), unlockCookieName('site-b'));

  await revokeWebsiteUnlocks('site-a', redis);
  assert.equal(await verifyPreviewUnlock('site-a', tokA, redis), false);

  const tokA2 = await issuePreviewUnlock('site-a', redis);
  assert.equal(await verifyPreviewUnlock('site-a', tokA2, redis), true);
});

test('deleteUserAccount removes DB records, revokes sessions/unlocks, and tracks storage errors', async () => {
  const executed = [];
  const removedKeys = [];
  const revokedSites = [];
  const revokedUsers = [];

  const mockConn = {
    async beginTransaction() { executed.push('BEGIN'); },
    async execute(sql, params) { executed.push([sql, params]); },
    async commit() { executed.push('COMMIT'); },
    async rollback() { executed.push('ROLLBACK'); },
    release() { executed.push('RELEASE'); },
  };
  const mockDb = {
    async execute(sql) {
      if (sql.includes('FROM websites')) return [[{ id: 'w-1' }]];
      if (sql.includes('FROM website_media')) {
        return [[{ id: 'm-1', storage_key: 'k-1' }, { id: 'm-2', storage_key: 'k-fail' }]];
      }
      return [[]];
    },
    async getConnection() { return mockConn; },
  };
  const mockStorage = {
    async remove(key) {
      if (key === 'k-fail') throw new Error('simulated storage error');
      removedKeys.push(key);
    },
  };

  const result = await deleteUserAccount('u-1', {
    db: mockDb,
    storage: mockStorage,
    revokeSessions: async (id) => { revokedUsers.push(id); },
    revokeUnlocks: async (id) => { revokedSites.push(id); },
  });

  assert.equal(result.deleted, true);
  assert.equal(result.deletedWebsites, 1);
  assert.equal(result.deletedMedia, 2);
  assert.equal(result.storageCleanupFailures, 1);
  assert.deepEqual(removedKeys, ['k-1']);
  assert.deepEqual(revokedSites, ['w-1']);
  assert.deepEqual(revokedUsers, ['u-1']);
  assert.ok(executed.includes('COMMIT'));
  assert.ok(executed.includes('RELEASE'));
});

test('LICENSE, legal pages, DPDP citations, Roblox disclaimer, and scroll-film WebP optimization exist', async () => {
  const [license, privacy, terms, rules, indexHtml, scrollFilm, mediaCtrl, websiteCtrl] = await Promise.all([
    fs.readFile(new URL('../../LICENSE', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/privacy.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/terms.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/content-rules.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/scroll-film.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/mediaController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/websiteController.js', import.meta.url), 'utf8'),
  ]);

  assert.match(license, /Copyright \(c\) 2026 AMIGO/);
  assert.match(license, /All rights reserved/);
  assert.match(privacy, /G\.S\.R\. 843\(E\)/);
  assert.match(privacy, /G\.S\.R\. 846\(E\)/);
  assert.match(privacy, /Backblaze B2/);
  assert.match(privacy, /not verified age/i);
  assert.match(terms, /Roblox Corporation/);
  assert.match(terms, /DELETE \/api\/auth\/me/);
  assert.match(rules, /Non-consensual intimate imagery/i);
  assert.match(indexHtml, /© 2026 AMIGO/);
  assert.match(indexHtml, /\/privacy\.html/);
  assert.match(indexHtml, /\/terms\.html/);
  assert.match(indexHtml, /\/content-rules\.html/);
  assert.doesNotMatch(scrollFilm, /\$\{FRAME_DIR\}\/\$\{name\}\.jpg/);
  assert.match(mediaCtrl, /MEDIA_LOCKED/);
  assert.match(mediaCtrl, /STORAGE_QUOTA_EXCEEDED/);
  assert.match(websiteCtrl, /showToVisitors:\s*false/);
  assert.match(websiteCtrl, /consumeDailyInviteAttempt/);
  assert.match(websiteCtrl, /listWebsiteMediaKeysByOwner/);

  const [serverSrc, authCtrlSrc, rateSrc, appSrc, authJsSrc, readmeSrc] = await Promise.all([
    fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/authController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/services/rateLimitService.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../README.md', import.meta.url), 'utf8'),
  ]);

  assert.match(serverSrc, /trust proxy',\s*2/);
  assert.match(serverSrc, /json\(\{\s*status:\s*health\.status\s*\}\)/);
  assert.match(authCtrlSrc, /isLoginBlocked/);
  assert.match(authCtrlSrc, /clearLoginFailures/);
  assert.match(authCtrlSrc, /consumeRegisterAttempt/);
  assert.match(authCtrlSrc, /If this email can be registered/);
  assert.match(rateSrc, /consumeDailyInviteAttempt/);
  assert.match(appSrc, /isSampleDemo/);
  assert.match(authJsSrc, /pending\?\.intent === "create" \? "signup" : "login"/);
  assert.match(readmeSrc, /STORAGE_DRIVER/);
  assert.match(readmeSrc, /Copyright \(c\) 2026 AMIGO/);
});
