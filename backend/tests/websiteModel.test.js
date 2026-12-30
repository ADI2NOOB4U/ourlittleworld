import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { dbPool } from '../src/config/database.js';
import {
  completeWebsiteDeletionJob,
  createWebsite,
  finalizeWebsiteDeletion,
  findWebsiteDeletionJobByOwner,
  generateGuestCode,
  getGuestAccessFromConfig,
  listWebsitesByOwner,
  markWebsitePendingDeletion,
  sanitizePublishedConfig,
} from '../src/models/websiteModel.js';

function withLegacyWebsiteSchema(run) {
  const originalExecute = dbPool.execute;
  const originalGetConnection = dbPool.getConnection;
  const statements = [];
  const runMockExecute = async (sql, params) => {
    const query = String(sql);
    statements.push({ sql: query, params });
    if (query.includes('m.media_purpose')) {
      const error = new Error("Unknown column 'm.media_purpose' in 'where clause'");
      error.code = 'ER_BAD_FIELD_ERROR';
      error.sqlMessage = error.message;
      throw error;
    }
    if (/\bdeletion_state\b/i.test(query) && !/'(?:active|pending)'\s+AS\s+deletion_state/i.test(query)) {
      const error = new Error("Unknown column 'deletion_state' in 'field list'");
      error.code = 'ER_BAD_FIELD_ERROR';
      error.sqlMessage = error.message;
      throw error;
    }
    if (query.includes('website_deletion_jobs')) {
      const error = new Error("Table 'website_deletion_jobs' doesn't exist");
      error.code = 'ER_NO_SUCH_TABLE';
      throw error;
    }
    if (query.includes('FROM websites')) {
      return [[{
        id: 'site-1',
        owner_id: 'owner-1',
        title: 'A little world',
        status: 'draft',
        draft_config: null,
        published_config: null,
        preview_password_enabled: 0,
        has_preview_password: 0,
      }], []];
    }
    return [{ affectedRows: 1 }, []];
  };
  dbPool.execute = runMockExecute;
  dbPool.getConnection = async () => ({
    execute: runMockExecute,
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
  });

  return Promise.resolve()
    .then(run.bind(null, statements))
    .finally(() => {
      dbPool.execute = originalExecute;
      dbPool.getConnection = originalGetConnection;
    });
}

test('website list remains available before migration 015 adds media_purpose', async () => {
  await withLegacyWebsiteSchema(async (statements) => {
    const websites = await listWebsitesByOwner('owner-1');
    assert.equal(websites.length, 1);
    assert.equal(websites[0].title, 'A little world');
    assert.equal(statements.length, 4);
    assert.match(statements[0].sql, /m\.media_purpose/);
    assert.doesNotMatch(statements[1].sql, /m\.media_purpose/);
    assert.match(statements[2].sql, /'active' AS deletion_state/);
    assert.match(statements[3].sql, /website_deletion_jobs/);
    assert.match(statements[2].sql, /WHERE owner_id = \?/);
    assert.doesNotMatch(statements[2].sql, /WHERE[\s\S]*status\s*=/i);
    assert.doesNotMatch(statements[2].sql, /\bLIMIT\b/i);
  });
});

test('website creation returns its inserted record when migrations 015 and 016 are pending', async () => {
  await withLegacyWebsiteSchema(async (statements) => {
    const website = await createWebsite({ ownerId: 'owner-1', title: 'A little world' });
    assert.equal(website.title, 'A little world');
    assert.match(statements[0].sql, /INSERT INTO websites/);
    assert.match(statements[1].sql, /m\.media_purpose/);
    assert.doesNotMatch(statements.at(-1).sql, /m\.media_purpose/);
    assert.doesNotMatch(statements.at(-1).sql, /deletion_state/);
  });
});

test('website deletion helpers degrade safely before migration 016', async () => {
  await withLegacyWebsiteSchema(async () => {
    assert.equal(await findWebsiteDeletionJobByOwner('site-1', 'owner-1'), null);
    assert.equal(await markWebsitePendingDeletion('site-1', 'owner-1'), true);
    const job = await finalizeWebsiteDeletion('site-1', 'owner-1', ['images/a.jpg']);
    assert.equal(job.website_id, 'site-1');
    assert.equal(job.legacy_schema, true);
    assert.deepEqual(job.storage_keys, ['images/a.jpg']);
    assert.equal(await completeWebsiteDeletionJob('site-1', 'owner-1'), false);
  });
});

test('published config never exposes private or hidden guest passcodes by default', () => {
  const config = sanitizePublishedConfig({
    password: { enabled: true, placeholder: 'private-passcode' },
    guestAccess: { enabled: true, code: 'GUEST-1234' },
  }, { passwordEnabled: true });

  assert.equal(config.password.enabled, true);
  assert.equal(config.password.placeholder, undefined);
  assert.equal(config.guestAccess.enabled, true);
  assert.equal(config.guestAccess.showToVisitors, false);
  assert.equal(config.guestAccess.code, '');
});

test('published config never leaks guest passcode even if showToVisitors=true', () => {
  const config = sanitizePublishedConfig({
    password: { enabled: true },
    guestAccess: { enabled: true, showToVisitors: true, code: 'GUEST-5678' },
  }, { passwordEnabled: true });

  assert.equal(config.guestAccess.enabled, true);
  assert.equal(config.guestAccess.showToVisitors, false);
  assert.equal(config.guestAccess.code, '');
});

test('getGuestAccessFromConfig defaults showToVisitors to false', () => {
  assert.deepEqual(
    getGuestAccessFromConfig({ guestAccess: { enabled: true, code: 'guest-9999' } }),
    { enabled: true, showToVisitors: false, code: 'GUEST-9999' },
  );
  assert.deepEqual(
    getGuestAccessFromConfig({}),
    { enabled: false, showToVisitors: false, code: '' },
  );
});

test('default demo passcode is rejected across legacy config and public unlock', async () => {
  await withLegacyWebsiteSchema(async (statements) => {
    await createWebsite({
      ownerId: 'owner-1',
      title: 'Protected site',
      draftConfig: { password: { enabled: true, placeholder: 'ourlittleworld' } },
    });
    const insert = statements.find((s) => /INSERT INTO websites/.test(s.sql));
    assert.ok(insert);
    assert.equal(insert.params[4], null, 'default demo passcode must never be hashed as preview_password_hash');
    assert.equal(insert.params[5], 0, 'preview_password_enabled must remain 0 for default demo passcode');
  });

  const controllerSrc = await fs.readFile(new URL('../src/controllers/websiteController.js', import.meta.url), 'utf8');
  assert.match(controllerSrc, /function isDefaultDemoPasscode/);
  assert.match(controllerSrc, /WEAK_PASSCODE/);
  assert.match(controllerSrc, /!isDefaultDemoPasscode\(candidate\)/);
});

test('canonical SEO files use workers.dev URL and no stale ourlittleworld.app refs', async () => {
  const seoFiles = [
    'index.html',
    'anniversary-website-ideas.html',
    'couple-website-inspiration.html',
    'digital-love-letters.html',
    'long-distance-relationship-website.html',
    'romantic-website-builder.html',
    'romantic-website-templates.html',
    'website-for-boyfriend.html',
    'website-for-girlfriend.html',
    'sitemap.xml',
    'robots.txt',
  ];
  for (const file of seoFiles) {
    const content = await fs.readFile(new URL(`../../frontend/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(content, /https:\/\/ourlittleworld\.app/i, `${file} still references ourlittleworld.app`);
    assert.match(content, /https:\/\/ourlittleworld\.adityasam2007\.workers\.dev/, `${file} missing workers.dev canonical URL`);
  }
});

test('regenerated guest passcodes differ from the active code', () => {
  const nextCode = generateGuestCode('GUEST-1234');
  assert.match(nextCode, /^GUEST-\d{4}$/);
  assert.notEqual(nextCode, 'GUEST-1234');
});
