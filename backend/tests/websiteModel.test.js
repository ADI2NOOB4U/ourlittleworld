import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { dbPool } from '../src/config/database.js';
import {
  createWebsite,
  generateGuestCode,
  getGuestAccessFromConfig,
  listWebsitesByOwner,
  sanitizePublishedConfig,
} from '../src/models/websiteModel.js';

function withLegacyWebsiteSchema(run) {
  const originalExecute = dbPool.execute;
  const statements = [];
  dbPool.execute = async (sql, params) => {
    statements.push({ sql: String(sql), params });
    if (String(sql).includes('m.media_purpose')) {
      const error = new Error("Unknown column 'm.media_purpose' in 'where clause'");
      error.code = 'ER_BAD_FIELD_ERROR';
      error.sqlMessage = error.message;
      throw error;
    }
    if (String(sql).includes('FROM websites') && /,\s*deletion_state\s*,/i.test(String(sql))) {
      const error = new Error("Unknown column 'websites.deletion_state' in 'field list'");
      error.code = 'ER_BAD_FIELD_ERROR';
      error.sqlMessage = error.message;
      throw error;
    }
    if (String(sql).includes('FROM website_deletion_jobs')) {
      const error = new Error("Table 'website_deletion_jobs' doesn't exist");
      error.code = 'ER_NO_SUCH_TABLE';
      throw error;
    }
    if (String(sql).includes('FROM websites')) {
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

  return Promise.resolve()
    .then(run.bind(null, statements))
    .finally(() => { dbPool.execute = originalExecute; });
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

test('website creation returns its inserted record when migration 015 is pending', async () => {
  await withLegacyWebsiteSchema(async (statements) => {
    const website = await createWebsite({ ownerId: 'owner-1', title: 'A little world' });
    assert.equal(website.title, 'A little world');
    assert.match(statements[0].sql, /INSERT INTO websites/);
    assert.match(statements[1].sql, /m\.media_purpose/);
    assert.doesNotMatch(statements[2].sql, /m\.media_purpose/);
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
