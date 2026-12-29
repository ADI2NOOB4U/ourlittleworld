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
  formatLocaleDate,
  formatLocaleNumber,
} from '../../frontend/js/i18n.js';

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('en and hi dictionaries have 100% key parity and non-empty Devanagari Hindi translations', () => {
  const enKeys = flattenKeys(en);
  const hiKeys = flattenKeys(hi);
  assert.deepEqual(hiKeys, enKeys);
  assert.ok(enKeys.length >= 150, `Expected >= 150 keys, got ${enKeys.length}`);

  // Confirm Hindi strings are genuine non-empty translations
  assert.match(hi.hero.title, /[\u0900-\u097F]/);
  assert.match(hi.voiceNotes.startRecording, /[\u0900-\u097F]/);
  assert.match(hi.handwritten.openLetter, /[\u0900-\u097F]/);
  assert.match(hi.bonusCorner.title, /[\u0900-\u097F]/);
  assert.match(hi.photoMode.revealLabel, /[\u0900-\u097F]/);
  assert.match(hi.relationships.suggestions.parents, /[\u0900-\u097F]/);
  assert.match(hi.relationships.suggestions.friendship, /[\u0900-\u097F]/);
  assert.equal(hi.lang.hi, 'हिन्दी');
});

test('i18n engine supports switching, fallback, interpolation, pluralization, and en-IN/hi-IN locales', () => {
  assert.deepEqual(SUPPORTED_LANGUAGES, ['en', 'hi']);
  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.equal(normalizeLanguage('hi-IN'), 'hi');
  assert.equal(normalizeLanguage('xx'), 'en');

  setLanguage('en', { persist: false, announce: false });
  assert.equal(getLanguage(), 'en');
  assert.equal(getLocaleTag(), 'en-IN');
  assert.equal(t('nav.memories'), 'Memories');
  assert.equal(t('handwritten.pageCounter', { count: 2, current: 1, total: 2 }), 'Page 1 of 2');

  setLanguage('hi', { persist: false, announce: false });
  assert.equal(getLanguage(), 'hi');
  assert.equal(getLocaleTag(), 'hi-IN');
  assert.equal(t('nav.memories'), 'यादें');
  assert.equal(t('handwritten.pageCounter', { count: 3, current: 2, total: 3 }), 'पेज 2 / 3');
  assert.equal(t('nonexistent.missing.key'), 'nonexistent.missing.key');

  assert.ok(formatLocaleDate('2026-12-29', { year: 'numeric' }, 'hi').includes('2026'));
  assert.ok(formatLocaleNumber(1234, 'en').includes('1,234'));

  // Reset to English default
  setLanguage('en', { persist: false, announce: false });
});

test('i18n switcher and Hindi legal translations are wired across app, editor, admin, and legal pages', async () => {
  const [indexHtml, editorSrc, appSrc, adminHtml, privacyHtml, termsHtml, guidelinesHtml, rulesHtml] = await Promise.all([
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/privacy.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/terms.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/community-guidelines.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/content-rules.html', import.meta.url), 'utf8'),
  ]);

  assert.match(indexHtml, /id="olw-lang-switcher"/);
  assert.match(indexHtml, /Noto\+Sans\+Devanagari/);
  assert.match(editorSrc, /id: "st-default-lang"/);
  assert.match(appSrc, /mountLanguageSelector/);
  assert.match(adminHtml, /id="adm-lang-switcher"/);
  [privacyHtml, termsHtml, guidelinesHtml, rulesHtml].forEach((html) => {
    assert.match(html, /lang="hi"/);
    assert.match(html, /legal-lang-switcher/);
  });
});
