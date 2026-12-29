import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_JUST_US_CONFIG,
  normalizeJustUsConfig,
  sanitizeJustUsForPublic,
} from '../../frontend/js/just-us.js';
import { sanitizePublishedConfig } from '../src/models/websiteModel.js';
import { demoWebsite, normalizeWebsiteConfig } from '../../frontend/data/content.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../frontend');

test('Just Us is disabled by default on demoWebsite and legacy configs', () => {
  assert.equal(demoWebsite.features.justUs, false);
  assert.equal(DEFAULT_JUST_US_CONFIG.enabled, false);
  assert.equal(DEFAULT_JUST_US_CONFIG.levels.sweet, true);
  assert.equal(DEFAULT_JUST_US_CONFIG.levels.flirty, false);
  assert.equal(DEFAULT_JUST_US_CONFIG.levels.spicy, false);
  assert.equal(DEFAULT_JUST_US_CONFIG.creatorAgeConfirmed, false);

  const legacy = normalizeWebsiteConfig({ title: 'Legacy Site' });
  assert.equal(legacy.features.justUs, false);
  assert.equal(legacy.justUs.enabled, false);
  assert.equal(legacy.justUs.levels.flirty, false);
  assert.equal(legacy.justUs.levels.spicy, false);
});

test('Just Us content levels strictly obey opt-in and self-declared 18+ rules', () => {
  const withoutConfirm = normalizeJustUsConfig({
    enabled: true,
    creatorAgeConfirmed: false,
    levels: { sweet: true, flirty: true, spicy: true },
  });
  assert.equal(withoutConfirm.enabled, true);
  assert.equal(withoutConfirm.levels.sweet, true);
  assert.equal(withoutConfirm.levels.flirty, true);
  assert.equal(withoutConfirm.levels.spicy, false);

  const withConfirm = normalizeJustUsConfig({
    enabled: true,
    creatorAgeConfirmed: true,
    levels: { sweet: true, flirty: true, spicy: true },
  });
  assert.equal(withConfirm.levels.spicy, true);

  const disabled = normalizeJustUsConfig({
    enabled: false,
    creatorAgeConfirmed: true,
    levels: { sweet: true, flirty: true, spicy: true },
  });
  assert.equal(disabled.levels.flirty, false);
  assert.equal(disabled.levels.spicy, false);
});

test('sanitizePublishedConfig and sanitizeJustUsForPublic strip private notes and enforce gates', () => {
  const raw = {
    features: { justUs: true },
    justUs: {
      enabled: true,
      creatorAgeConfirmed: false,
      levels: { sweet: true, flirty: false, spicy: true },
      privateNotes: ['secret-note'],
      openWhenNotes: [
        { id: 'pub-1', title: 'Public', message: 'Hi love', level: 'sweet', isPrivate: false },
        { id: 'priv-1', title: 'Private', message: 'Do not leak', level: 'sweet', isPrivate: true },
        { id: 'flirt-1', title: 'Flirty', message: 'Hidden flirty', level: 'flirty', isPrivate: false },
        { id: 'spice-1', title: 'Spicy', message: 'Hidden spicy', level: 'spicy', isPrivate: false },
      ],
      loveNotes: [
        { id: 'ln-s', title: 'Sweet', body: 'Warm', level: 'sweet' },
        { id: 'ln-x', title: 'Spicy', body: 'Blocked', level: 'spicy' },
      ],
      coupons: [
        { id: 'cp-s', title: 'Dinner', detail: 'Home cooked', level: 'sweet' },
        { id: 'cp-x', title: 'Evening', detail: 'Blocked', level: 'spicy' },
      ],
    },
  };

  const pub = sanitizePublishedConfig(raw);
  assert.equal(pub.justUs.privateNotes, undefined);
  assert.equal(pub.justUs.levels.spicy, false);
  assert.deepEqual(pub.justUs.openWhenNotes.map((n) => n.id), ['pub-1']);
  assert.deepEqual(pub.justUs.loveNotes.map((n) => n.id), ['ln-s']);
  assert.deepEqual(pub.justUs.coupons.map((c) => c.id), ['cp-s']);

  const proj = sanitizeJustUsForPublic(raw.justUs);
  assert.deepEqual(proj.openWhenNotes.map((n) => n.id), ['pub-1']);
  assert.equal(proj.levels.spicy, false);
});

test('Just Us UI enforces non-explicit content, skip/revoke, reduced motion, and no photo uploads', () => {
  const clientJs = fs.readFileSync(path.join(ROOT, 'js/just-us.js'), 'utf8');
  const panelJs = fs.readFileSync(path.join(ROOT, 'js/editor/panels/just-us.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'css/just-us.css'), 'utf8');
  const enDict = fs.readFileSync(path.join(ROOT, 'data/i18n/en.js'), 'utf8');

  assert.match(clientJs, /not verified age/i);
  assert.match(panelJs, /t\("editor\.justUs\.ageConfirmation"\)/);
  assert.match(enDict, /ageConfirmation:\s*"[^"]*NOT verified age/i);
  assert.match(clientJs, /Revoke 18\+ consent/i);
  assert.match(clientJs, /Skip for now/i);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(panelJs, /type["']?\s*[:=]\s*["']file["']/i);
  assert.doesNotMatch(clientJs, /type["']?\s*[:=]\s*["']file["']/i);

  // Content boundary check (no explicit sexual terms in shipped prompts)
  const combined = `${clientJs}\n${panelJs}`.toLowerCase();
  for (const blocked of ['boobs', 'boobes', 'nipple', 'bdsm', 'fuck']) {
    assert.equal(combined.includes(blocked), false, `Found disallowed term: ${blocked}`);
  }
});
