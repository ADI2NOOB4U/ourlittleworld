import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  generateGuestCode,
  getGuestAccessFromConfig,
  sanitizePublishedConfig,
} from '../src/models/websiteModel.js';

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

test('published config returns guest passcode ONLY when owner explicitly sets showToVisitors=true', () => {
  const config = sanitizePublishedConfig({
    password: { enabled: true },
    guestAccess: { enabled: true, showToVisitors: true, code: 'GUEST-5678' },
  }, { passwordEnabled: true });

  assert.equal(config.guestAccess.enabled, true);
  assert.equal(config.guestAccess.showToVisitors, true);
  assert.equal(config.guestAccess.code, 'GUEST-5678');

  const disabled = sanitizePublishedConfig({
    password: { enabled: true },
    guestAccess: { enabled: false, showToVisitors: true, code: 'GUEST-5678' },
  }, { passwordEnabled: true });
  assert.equal(disabled.guestAccess.showToVisitors, false);
  assert.equal(disabled.guestAccess.code, '');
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
