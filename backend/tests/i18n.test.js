import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { en } from '../../frontend/data/i18n/en.js';
import { hi } from '../../frontend/data/i18n/hi.js';
import {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  normalizeLanguage,
  setLanguage,
  getLanguage,
  getLocaleTag,
  t,
  translateError,
  getMissingTranslations,
  resetMissingTranslations,
  formatLocaleDate,
  formatLocaleNumber,
} from '../../frontend/js/i18n.js';

function flattenEntries(obj, prefix = '') {
  const entries = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      entries.push(...flattenEntries(v, full));
    } else {
      entries.push([full, v]);
    }
  }
  return entries.sort(([a], [b]) => a.localeCompare(b));
}

function extractPlaceholders(str) {
  return [...String(str || '').matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
}

test('en and hi dictionaries have 100% key parity, non-empty values, and matching interpolation placeholders', () => {
  const enEntries = flattenEntries(en);
  const hiEntries = flattenEntries(hi);
  const enMap = new Map(enEntries);
  const hiMap = new Map(hiEntries);

  assert.deepEqual([...hiMap.keys()], [...enMap.keys()]);
  assert.ok(enEntries.length >= 260, `Expected >= 260 keys, got ${enEntries.length}`);

  for (const [key, enVal] of enEntries) {
    const hiVal = hiMap.get(key);
    assert.equal(typeof enVal, 'string', `en.${key} must be string`);
    assert.equal(typeof hiVal, 'string', `hi.${key} must be string`);
    assert.ok(enVal.trim().length > 0, `en.${key} must not be empty`);
    assert.ok(hiVal.trim().length > 0, `hi.${key} must not be empty`);
    assert.deepEqual(
      extractPlaceholders(hiVal),
      extractPlaceholders(enVal),
      `Placeholder mismatch in ${key}`,
    );
  }

  // Confirm key Hindi strings are genuine Devanagari translations
  assert.match(hi.hero.title, /[\u0900-\u097F]/);
  assert.match(hi.voiceNotes.startRecording, /[\u0900-\u097F]/);
  assert.match(hi.handwritten.openLetter, /[\u0900-\u097F]/);
  assert.match(hi.bonusCorner.title, /[\u0900-\u097F]/);
  assert.match(hi.photoMode.revealLabel, /[\u0900-\u097F]/);
  assert.match(hi.relationships.suggestions.parents, /[\u0900-\u097F]/);
  assert.match(hi.cookie.heading, /[\u0900-\u097F]/);
  assert.match(hi.glassIntro.skip, /[\u0900-\u097F]/);
  assert.match(hi.admin.title, /[\u0900-\u097F]/);
  assert.match(hi.errors.unauthorized, /[\u0900-\u097F]/);
  assert.equal(hi.lang.hi, 'हिन्दी');
});

test('every data-i18n attribute in frontend HTML references a key in both dictionaries', async () => {
  const frontendRoot = new URL('../../frontend/', import.meta.url);
  const files = (await fs.readdir(frontendRoot, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'));
  const missing = [];

  for (const file of files) {
    const html = await fs.readFile(new URL(file.name, frontendRoot), 'utf8');
    for (const match of html.matchAll(/data-i18n(?:-[\w-]+)?="([^"]+)"/g)) {
      const key = match[1];
      assert.notEqual(t(key, {}, 'en'), key, `Missing en translation for ${key} in ${file.name}`);
      assert.notEqual(t(key, {}, 'hi'), key, `Missing hi translation for ${key} in ${file.name}`);
    }
  }
});

test('i18n engine supports switching, missing-key tracking, interpolation, pluralization, translateError, and en-IN/hi-IN locales', () => {
  resetMissingTranslations();
  assert.deepEqual(SUPPORTED_LANGUAGES, ['en', 'hi']);
  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.equal(normalizeLanguage('hi-IN'), 'hi');
  assert.equal(normalizeLanguage('xx'), 'en');

  setLanguage('en', { persist: false, announce: false });
  assert.equal(getLanguage(), 'en');
  assert.equal(getLocaleTag(), 'en-IN');
  assert.equal(t('nav.memories'), 'Memories');
  assert.equal(t('handwritten.pageCounter', { count: 2, current: 1, total: 2 }), 'Page 1 of 2');
  assert.equal(translateError('INVALID_CREDENTIALS'), en.errors.invalidCredentials);
  assert.equal(translateError({ status: 413 }), en.errors.mediaTooLarge);
  assert.equal(translateError('UNKNOWN_CODE_XYZ'), en.auth.genericError);

  setLanguage('hi', { persist: false, announce: false });
  assert.equal(getLanguage(), 'hi');
  assert.equal(getLocaleTag(), 'hi-IN');
  assert.equal(t('nav.memories'), 'यादें');
  assert.equal(t('handwritten.pageCounter', { count: 3, current: 2, total: 3 }), 'पेज 2 / 3');
  assert.equal(t('handwritten.pageLabel', { count: 1 }), '1 पेज');
  assert.equal(t('admin.pageSummary', { page: 1, totalPages: 4, total: 80 }), 'पेज 1 / 4 (कुल 80 उपयोगकर्ता)');
  assert.equal(translateError('INVALID_CREDENTIALS'), hi.errors.invalidCredentials);
  assert.equal(translateError('MIGRATION_PENDING'), hi.admin.migrationPending);
  assert.equal(translateError({ status: 403 }), hi.errors.forbidden);
  assert.equal(translateError({ message: 'SECRET SQL LEAK' }), hi.auth.genericError);
  assert.equal(getMissingTranslations().length, 0);

  // Missing key is tracked instead of silently ignored
  assert.equal(t('nonexistent.missing.key'), 'nonexistent.missing.key');
  assert.ok(getMissingTranslations().includes('hi:nonexistent.missing.key'));
  resetMissingTranslations();

  assert.ok(formatLocaleDate('2026-12-29', { year: 'numeric' }, 'hi').includes('2026'));
  assert.ok(formatLocaleNumber(1234, 'en').includes('1,234'));

  // Reset to English default
  setLanguage('en', { persist: false, announce: false });
});

test('EN/HI switcher, SEO meta, legal page toggling, admin console, and feature modules are wired to i18n', async () => {
  const [
    i18nJs,
    i18nCss,
    indexHtml,
    editorSrc,
    appSrc,
    adminHtml,
    cookieSrc,
    glassSrc,
    voiceSrc,
    hwSrc,
    bcSrc,
    privacyHtml,
    termsHtml,
    cookiesHtml,
    guidelinesHtml,
    rulesHtml,
    legalPageSrc,
  ] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/i18n.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/i18n.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/cookie-consent.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/glass-intro.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/voice-notes.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/handwritten-letter.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/bonus-corner.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/privacy.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/terms.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/cookies.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/community-guidelines.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/content-rules.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/legal-page.js', import.meta.url), 'utf8'),
  ]);

  // Switcher displays exact EN / HI labels with descriptive aria-labels
  assert.match(i18nJs, /label: "EN", fullName: "English"/);
  assert.match(i18nJs, /label: "HI", fullName: "हिन्दी"/);
  assert.match(i18nJs, /data-i18n-title/);
  assert.match(i18nJs, /data-i18n-value/);
  assert.match(i18nJs, /data-i18n-alt/);
  assert.match(i18nJs, /data-i18n-aria-description/);
  assert.match(i18nJs, /data-i18n-aria-valuetext/);
  assert.match(i18nJs, /export function setSeoMeta/);
  assert.match(i18nJs, /export function translateError/);

  // Devanagari font stack with system fallbacks + legal toggle CSS
  assert.match(i18nCss, /Noto Sans Devanagari.*Nirmala UI.*Mangal/);
  assert.match(i18nCss, /data-legal-lang="en"/);
  assert.match(i18nCss, /data-legal-lang="hi"/);

  assert.match(indexHtml, /id="olw-lang-switcher"/);
  assert.match(indexHtml, /Noto\+Sans\+Devanagari/);
  assert.match(editorSrc, /id: "st-default-lang"/);
  assert.match(appSrc, /mountLanguageSelector/);
  assert.match(appSrc, /setSeoMeta/);

  // Admin console fully wired
  assert.match(adminHtml, /id="adm-lang-switcher"/);
  assert.match(adminHtml, /setSeoMeta/);
  assert.match(adminHtml, /translateError/);
  assert.match(adminHtml, /onLanguageChange/);
  assert.match(adminHtml, /data-i18n="admin\.cols\.userId"/);
  assert.match(legalPageSrc, /setSeoMeta/);

  // Specialized modules wired to t()
  assert.match(cookieSrc, /onLanguageChange/);
  assert.match(cookieSrc, /t\("cookie\.allow"\)/);
  assert.match(glassSrc, /t\("glassIntro\.skip"\)/);
  assert.match(voiceSrc, /t\("voiceNotes\.eyebrow"\)/);
  assert.match(hwSrc, /t\("handwritten\.loadingPage"\)/);
  assert.match(bcSrc, /t\("bonusCorner\.kicker"\)/);

  // All 5 legal pages support EN/HI body toggle and dynamic SEO title
  [privacyHtml, termsHtml, cookiesHtml, guidelinesHtml, rulesHtml].forEach((html) => {
    assert.match(html, /lang="hi"/);
    assert.match(html, /data-legal-lang="en"/);
    assert.match(html, /data-legal-lang="hi"/);
    assert.match(html, /src="\/js\/legal-page\.js\?title=seo\.[^"]+"/);
    assert.match(html, /legal-lang-switcher/);
    assert.match(html, /legal\.translationNotice/);
  });
});
