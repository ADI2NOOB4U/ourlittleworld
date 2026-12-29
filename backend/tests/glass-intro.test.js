import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  DEFAULT_GLASS_INTRO_CONFIG,
  normalizeGlassIntroConfig,
  initGlassBreakIntro,
} from '../../frontend/js/glass-intro.js';

test('glass-intro config clamps tapsRequired and preserves romantic copy defaults', () => {
  assert.equal(DEFAULT_GLASS_INTRO_CONFIG.tapsRequired, 5);
  assert.equal(DEFAULT_GLASS_INTRO_CONFIG.title, 'Lovely Memories');
  assert.equal(DEFAULT_GLASS_INTRO_CONFIG.subtitle, 'Every memory begins with a touch.');
  assert.equal(DEFAULT_GLASS_INTRO_CONFIG.hint, 'Tap the screen to begin');

  assert.equal(normalizeGlassIntroConfig({ tapsRequired: 0 }).tapsRequired, 1);
  assert.equal(normalizeGlassIntroConfig({ tapsRequired: 20 }).tapsRequired, 8);
  assert.equal(normalizeGlassIntroConfig({ tapsRequired: 4 }).tapsRequired, 4);
  assert.equal(normalizeGlassIntroConfig({ enabled: false }).enabled, false);
  assert.equal(initGlassBreakIntro(), null);
});

test('glass-intro integrates on published/preview sites, never on editor/admin, and respects accessibility', async () => {
  const [introJs, introCss, appJs, adminHtml, indexHtml] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/glass-intro.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/glass-intro.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
  ]);

  assert.match(introJs, /t\("glassIntro\.skip"\)/);
  assert.match(introJs, /t\("glassIntro\.soundOff"\)/);
  assert.match(introJs, /prefers-reduced-motion:\s*reduce/);
  assert.match(introJs, /audio\.dispose\(\)/);
  assert.match(introCss, /prefers-reduced-motion:\s*reduce/);
  assert.match(introCss, /min-height:\s*44px/);
  assert.match(appJs, /initGlassBreakIntro\(\{/);
  assert.doesNotMatch(adminHtml, /glass-intro/);
  assert.match(indexHtml, /css\/glass-intro\.css/);
});
