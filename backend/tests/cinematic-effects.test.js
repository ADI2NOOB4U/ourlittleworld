import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  EFFECT_CATEGORIES,
  EFFECT_CATALOG,
  CINEMATIC_PAGES,
  PERFORMANCE_PROFILES,
  DEFAULT_CINEMATIC_CONFIG,
  normalizeCinematicConfig,
  getPageEffect,
  setPageEffect,
  createCinematicEngine,
} from '../../frontend/js/cinematic-effects.js';

test('catalog includes all 40 required effects across 4 categories (10 each)', () => {
  assert.equal(EFFECT_CATEGORIES.length, 4);
  assert.equal(EFFECT_CATALOG.length, 40);
  const uniqueIds = new Set(EFFECT_CATALOG.map((e) => e.id));
  assert.equal(uniqueIds.size, 40);

  for (const cat of EFFECT_CATEGORIES) {
    const count = EFFECT_CATALOG.filter((e) => e.category === cat).length;
    assert.equal(count, 10, `${cat} must contain exactly 10 effects`);
  }

  for (const eff of EFFECT_CATALOG) {
    assert.ok(EFFECT_CATEGORIES.includes(eff.category), `${eff.id} has valid category`);
    assert.ok(eff.description.length > 10);
  }
});

test('performance profiles include low, balanced, and cinematic', () => {
  assert.deepEqual(PERFORMANCE_PROFILES.map((p) => p.id), ['low', 'balanced', 'cinematic']);
});

test('default config gives different effects to different pages and keeps glass-shatter optional', () => {
  const home = getPageEffect(DEFAULT_CINEMATIC_CONFIG, 'home', 'sunset-scroll');
  const memories = getPageEffect(DEFAULT_CINEMATIC_CONFIG, 'memories', 'ink-reveal');
  const letter = getPageEffect(DEFAULT_CINEMATIC_CONFIG, 'love-letter', 'silk-page');
  const shatter = getPageEffect(DEFAULT_CINEMATIC_CONFIG, 'surprises', 'glass-shatter');
  const flashlight = getPageEffect(DEFAULT_CINEMATIC_CONFIG, 'surprises', 'flashlight-mode');

  assert.equal(home?.enabled, true);
  assert.equal(memories?.enabled, true);
  assert.equal(letter?.enabled, true);
  assert.equal(shatter?.enabled, false);
  assert.equal(flashlight?.enabled, false);
  assert.ok(CINEMATIC_PAGES.length >= 6);
});

test('normalizeCinematicConfig clamps values, drops invalid entries, and preserves valid overrides', () => {
  const normalized = normalizeCinematicConfig({
    profile: 'not-a-profile',
    pages: {
      memories: [
        { type: 'ink-reveal', enabled: true, intensity: 99, speed: -2, trigger: 'invalid' },
        { type: 'ink-reveal', enabled: false, intensity: 0.2, speed: 1 },
        { type: 'unknown-fx', enabled: true, intensity: 0.5, speed: 1 },
      ],
    },
  });

  assert.equal(normalized.profile, 'balanced');
  assert.equal(normalized.pages.memories.length, 1);
  assert.equal(normalized.pages.memories[0].type, 'ink-reveal');
  assert.equal(normalized.pages.memories[0].intensity, 1);
  assert.equal(normalized.pages.memories[0].speed, 0.4);
  assert.equal(normalized.pages.memories[0].trigger, 'scroll');
});

test('setPageEffect updates only the target page effect without leaking to other pages', () => {
  const updated = setPageEffect(DEFAULT_CINEMATIC_CONFIG, 'memories', 'pond-ripple', {
    enabled: false,
    intensity: 0.85,
    speed: 1.5,
  });
  const memRipple = getPageEffect(updated, 'memories', 'pond-ripple');
  const homeRipple = getPageEffect(updated, 'home', 'pond-ripple');

  assert.equal(memRipple?.enabled, false);
  assert.equal(memRipple?.intensity, 0.85);
  assert.equal(memRipple?.speed, 1.5);
  assert.equal(homeRipple?.enabled, true);
  assert.equal(homeRipple?.intensity, 0.4);
});

test('createCinematicEngine is safe in non-DOM environments', () => {
  const engine = createCinematicEngine();
  assert.doesNotThrow(() => {
    engine.applyPage('home');
    engine.updateConfig(DEFAULT_CINEMATIC_CONFIG);
    engine.previewEffect('paper-burn');
    engine.destroy();
  });
});

test('editor and index.html wire Animation Studio and cinematic stylesheet', async () => {
  const [editorSrc, domSrc, htmlSrc, cssSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor/dom.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/cinematic-effects.css', import.meta.url), 'utf8'),
  ]);
  assert.match(`${editorSrc}\n${domSrc}`, /id:\s*"animations",\s*label:\s*"Animation Studio"/);
  assert.match(editorSrc, /renderAnimations/);
  assert.match(htmlSrc, /css\/cinematic-effects\.css/);
  assert.match(cssSrc, /prefers-reduced-motion:\s*reduce/);
});

test('normalizeWebsiteConfig always attaches valid cinematic defaults and preserves overrides', async () => {
  const { normalizeWebsiteConfig } = await import('../../frontend/data/content.js');
  const legacy = normalizeWebsiteConfig({ title: 'Legacy Site' });
  assert.equal(legacy.cinematic.profile, 'balanced');
  assert.ok(Array.isArray(legacy.cinematic.pages.home));
  assert.ok(legacy.cinematic.pages.home.some((e) => e.type === 'sunset-scroll' && e.enabled));

  const custom = normalizeWebsiteConfig({
    title: 'Custom Cinematic Site',
    cinematic: {
      profile: 'cinematic',
      pages: {
        surprises: [
          { type: 'flashlight-mode', enabled: true, intensity: 0.85, speed: 1.2, trigger: 'click' },
        ],
      },
    },
  });
  assert.equal(custom.cinematic.profile, 'cinematic');
  assert.equal(custom.cinematic.pages.surprises[0].type, 'flashlight-mode');
  assert.equal(custom.cinematic.pages.surprises[0].enabled, true);
  assert.equal(custom.cinematic.pages.surprises[0].intensity, 0.85);
});

test('paper-burn defines @property --burn-r and engine cleans element listeners on page re-apply', async () => {
  const [cssSrc, engineSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/css/cinematic-effects.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/cinematic-effects.js', import.meta.url), 'utf8'),
  ]);
  assert.match(cssSrc, /@property\s+--burn-r/);
  assert.match(engineSrc, /function clearElementEffects\(\)/);
  assert.match(engineSrc, /clearElementEffects\(\);/);
  assert.match(engineSrc, /ripplePool/);
  assert.match(engineSrc, /MAX_RIPPLES/);
  assert.match(engineSrc, /charCenters/);
});

test('auth.js caches CSRF token, retries once on CSRF_INVALID, and surfaces HTTP status', async () => {
  const authSrc = await fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8');
  assert.match(authSrc, /async function fetchCsrfToken/);
  assert.match(authSrc, /Security session unavailable \(HTTP \$\{csrfResponse\.status\}\)/);
  assert.match(authSrc, /data\?\.error === "CSRF_INVALID"/);
  assert.match(authSrc, /return apiRequest\(path, options, true\)/);
});

test('login modal pauses background effects, eliminates ripple reflow, and drops .auth-view backdrop-filter', async () => {
  const [engineSrc, fxCssSrc, layoutCssSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/cinematic-effects.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/cinematic-effects.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/layout.css', import.meta.url), 'utf8'),
  ]);
  assert.match(engineSrc, /function isAuthModalOpen\(\)/);
  assert.match(engineSrc, /if \(isAuthModalOpen\(\)\) return;/);
  assert.doesNotMatch(engineSrc, /void ring\.offsetWidth/);
  assert.match(engineSrc, /requestAnimationFrame\(\(\) => \{\s*if \(ring\.isConnected\) ring\.classList\.add\("is-pulsing"\)/);
  assert.match(fxCssSrc, /\.cinematic-ripple\.is-pulsing/);
  const authViewBlock = layoutCssSrc.match(/\.auth-view\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(authViewBlock.length > 0);
  assert.doesNotMatch(authViewBlock, /backdrop-filter/);
});

test('editor.js scopes savedWebsite outside if(onSave) and bounds retries without retrying permanent HTTP errors', async () => {
  const editorSrc = await fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8');
  assert.match(editorSrc, /let savedWebsite = null;\s*try\s*\{\s*if \(onSave\)\s*\{\s*savedWebsite = await onSave/);
  assert.match(editorSrc, /const isPermanent = \[400, 401, 403, 404, 413, 422\]\.includes\(status\)/);
  assert.match(editorSrc, /const MAX_RETRY_ATTEMPTS = 3;/);
});

test('app.js excludes previewMode from inLandingMode, rejects missing preview ID, and caches CSRF', async () => {
  const appSrc = await fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8');
  assert.match(appSrc, /const previewMode = params\.get\("mode"\) === "preview";/);
  assert.match(appSrc, /!previewMode/);
  assert.match(appSrc, /if \(previewMode && !websiteId && !requestedDraftKey && !publicSlug\)/);
  assert.match(appSrc, /async function fetchWebsiteCsrf/);
  assert.match(appSrc, /return websiteApi\(path, options, true\)/);
});

test('3D depth mode settings normalize safely and CSS defines fx-3d-enabled rules', async () => {
  const norm = normalizeCinematicConfig({
    dimensionMode: '3d',
    depthIntensity: 2.5,
    perspectiveStrength: 9999,
  });
  assert.equal(norm.dimensionMode, '3d');
  assert.equal(norm.depthIntensity, 1);
  assert.equal(norm.perspectiveStrength, 1600);

  const flat = normalizeCinematicConfig({ dimensionMode: '2d' });
  assert.equal(flat.dimensionMode, '2d');

  const fxCssSrc = await fs.readFile(new URL('../../frontend/css/cinematic-effects.css', import.meta.url), 'utf8');
  assert.match(fxCssSrc, /body\.fx-3d-enabled/);
  assert.match(fxCssSrc, /translateZ\(/);
});

test('GitHub Repository link, DEVELOPMENT.md, guest passcode warning, and idle overlay pauses are wired', async () => {
  const [indexHtml, readmeMd, devMd, editorSrc, appSrc, landingSrc, scrollFilmSrc, fxCssSrc, enDictSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../README.md', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../DEVELOPMENT.md', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/landing.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/scroll-film.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/cinematic-effects.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/data/i18n/en.js', import.meta.url), 'utf8'),
  ]);

  // 1. GitHub link in platform footer with safe external attributes
  assert.match(indexHtml, /href="https:\/\/github\.com\/ADI2NOOB4U\/ourlittleworld"/);
  assert.match(indexHtml, /target="_blank" rel="noopener noreferrer"/);
  assert.match(indexHtml, /GitHub Repository/);

  // 2. Guest passcode card positioned before input + explicit non-secret confirmation warning + clear when hidden
  assert.ok(indexHtml.indexOf('id="entry-guest-card"') < indexHtml.indexOf('id="entry-answer"'));
  assert.match(editorSrc, /t\("editor\.shareUi\.showGuestPasscode"\)/);
  assert.match(editorSrc, /t\("editor\.shareUi\.confirmGuestVisibility"\)/);
  assert.match(enDictSrc, /Show guest passcode to visitors/);
  assert.match(enDictSrc, /Anyone visiting this website can see the displayed passcode\. This makes the passcode non-secret\./);
  assert.match(appSrc, /guestCodeEl\.textContent = "";\s*guestCard\.hidden = true;/);

  // 3. DEVELOPMENT.md linked from README.md and documents missing LICENSE honestly
  assert.match(readmeMd, /\[Development guide\]\(DEVELOPMENT\.md\)/);
  assert.match(devMd, /does \*\*not\*\* include a `LICENSE` file/);
  assert.match(devMd, /git remote add upstream https:\/\/github\.com\/ADI2NOOB4U\/ourlittleworld\.git/);

  // 4. Performance: landing hero & scroll-film pause behind overlays; no blur keyframes on morph/skeleton
  assert.match(landingSrc, /function isOverlayOpen\(\)/);
  assert.match(scrollFilmSrc, /function isOverlayOpen\(\)/);
  assert.doesNotMatch(fxCssSrc, /@keyframes fx-particle-morph-in\s*\{[^}]*filter:\s*blur/);
  assert.doesNotMatch(fxCssSrc, /@keyframes fx-skeleton-fade\s*\{[^}]*filter:\s*blur/);
});
