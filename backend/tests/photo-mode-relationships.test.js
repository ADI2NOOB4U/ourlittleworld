import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  PHOTO_TEMPLATES,
  OVERLAY_STYLES,
  OVERLAY_POSITIONS,
  normalizeOverlayConfig,
  normalizeCustomLayer,
  normalizeSavedCustomTemplate,
  normalizePhotoModeConfig,
} from '../../frontend/js/photo-mode.js';
import {
  RELATIONSHIP_OPTIONS,
  normalizeRelationshipConfig,
  buildRelationshipSuggestions,
  getRelationshipDisplayLabel,
} from '../../frontend/js/relationships.js';

test('all 12 Photo Mode templates are registered with unique IDs and metadata', () => {
  assert.equal(PHOTO_TEMPLATES.length, 12);
  const ids = new Set(PHOTO_TEMPLATES.map((t) => t.id));
  assert.equal(ids.size, 12);
  [
    'polaroid-memories',
    'filmstrip-memories',
    'scrapbook',
    'memory-collage',
    'our-timeline',
    'photo-booth',
    'floating-memories',
    'magazine-cover',
    'framed-memories',
    'secret-reveal',
    'two-picture-overlay',
    'custom-creation',
  ].forEach((id) => assert.equal(ids.has(id), true, `Missing template: ${id}`));
});

test('two-picture overlay config clamps values, rejects data: URLs, and supports all styles/positions', () => {
  assert.ok(OVERLAY_STYLES.length >= 6);
  assert.ok(OVERLAY_POSITIONS.length >= 5);

  const cfg = normalizeOverlayConfig({
    mainUrl: 'data:image/png;base64,AAAA',
    overlayUrl: 'http://insecure.example.com/a.jpg',
    style: 'heart',
    position: 'center',
    sizePct: 999,
    rotation: -90,
    opacity: 0.01,
    animation: 'slide',
    behavior: 'stay',
  });
  assert.equal(cfg.mainUrl, '');
  assert.equal(cfg.overlayUrl, '');
  assert.equal(cfg.style, 'heart');
  assert.equal(cfg.position, 'center');
  assert.equal(cfg.sizePct, 72);
  assert.equal(cfg.rotation, -25);
  assert.equal(cfg.opacity, 0.2);
  assert.equal(cfg.animation, 'slide');
  assert.equal(cfg.behavior, 'stay');
  assert.equal(cfg.revealLabel, 'Tap to reveal another memory');
});

test('custom layers and saved custom templates reject base64 and clamp geometry safely', () => {
  assert.equal(normalizeCustomLayer({ url: 'data:image/jpeg;base64,abc' }), null);
  const layer = normalizeCustomLayer({
    id: 'l1',
    mediaId: 'm1',
    frame: 'polaroid',
    x: 120,
    y: -10,
    widthPct: 5,
    rotation: 50,
    zoom: 9,
    opacity: 2,
    zIndex: 99,
  });
  assert.equal(layer.frame, 'polaroid');
  assert.equal(layer.x, 85);
  assert.equal(layer.y, 0);
  assert.equal(layer.widthPct, 18);
  assert.equal(layer.rotation, 25);
  assert.equal(layer.zoom, 2.2);
  assert.equal(layer.opacity, 1);
  assert.equal(layer.zIndex, 50);

  const tpl = normalizeSavedCustomTemplate({ name: 'Sunday Spread', layers: [layer] });
  assert.equal(tpl.name, 'Sunday Spread');
  assert.equal(tpl.layers.length, 1);

  const pm = normalizePhotoModeConfig({
    selectedTemplate: 'not-real',
    customLayers: [layer],
    savedCustomTemplates: [tpl],
  });
  assert.equal(pm.selectedTemplate, '');
  assert.equal(pm.customLayers.length, 1);
  assert.equal(pm.savedCustomTemplates.length, 1);
});

test('relationship presets support all 19 selections and keep non-romantic wording free of forced romance', () => {
  assert.equal(RELATIONSHIP_OPTIONS.length, 19);

  // Legacy websites default safely to romantic couple
  const legacy = normalizeRelationshipConfig(undefined);
  assert.equal(legacy.type, 'couple');
  assert.equal(legacy.group, 'romantic');

  const bestie = buildRelationshipSuggestions('bestie');
  assert.equal(bestie.group, 'friendship');
  assert.equal(bestie.letterTitle, 'Appreciation Letter');
  assert.doesNotMatch(bestie.letterGreeting, /dearest|lover|boyfriend|girlfriend/i);

  const mom = buildRelationshipSuggestions('mom');
  assert.equal(mom.group, 'parents');
  assert.equal(mom.letterTitle, 'Thank-You Letter');
  assert.doesNotMatch(mom.homeIntro, /romantic|boyfriend|girlfriend/i);

  const fatherToMother = buildRelationshipSuggestions('father-to-mother');
  assert.equal(fatherToMother.group, 'father-to-mother');
  assert.match(fatherToMother.letterTitle, /Mom/i);
  assert.match(fatherToMother.proposal?.certificateTitle || '', /Family/i);
  assert.doesNotMatch(
    `${fatherToMother.title} ${fatherToMother.homeIntro} ${fatherToMother.proposal?.title}`,
    /girlfriend|boyfriend/i,
  );

  const motherToFather = buildRelationshipSuggestions('mother-to-father');
  assert.equal(motherToFather.group, 'mother-to-father');
  assert.match(motherToFather.letterTitle, /Dad/i);
  assert.match(motherToFather.proposal?.certificateTitle || '', /Family/i);
  assert.doesNotMatch(
    `${motherToFather.title} ${motherToFather.homeIntro} ${motherToFather.proposal?.title}`,
    /girlfriend|boyfriend/i,
  );

  const family = buildRelationshipSuggestions('family');
  assert.equal(family.group, 'family');
  assert.doesNotMatch(family.entryCopy, /boyfriend|girlfriend/i);

  const nature = buildRelationshipSuggestions('nature');
  assert.equal(nature.group, 'nature');
  assert.equal(nature.storyLabel, 'Field Journal');
  assert.doesNotMatch(
    `${nature.title} ${nature.homeIntro} ${nature.entryCopy} ${nature.letterTitle} ${nature.letterGreeting} ${nature.letterClosing}`,
    /boyfriend|girlfriend|romantic|love letter|always yours|dearest/i,
  );

  const travel = buildRelationshipSuggestions('travel-journal');
  assert.equal(travel.group, 'nature');
  assert.doesNotMatch(travel.entryCopy, /boyfriend|girlfriend|romantic/i);

  const custom = getRelationshipDisplayLabel({ type: 'custom', customLabel: 'My Mentor' });
  assert.equal(custom, 'My Mentor');
  const customSuggestions = buildRelationshipSuggestions('custom', 'My Mentor');
  assert.doesNotMatch(customSuggestions.letterClosing, /Always yours/i);
});

test('Photo Mode and Relationship wiring preserves security, demo-only showcase, and zero innerHTML', async () => {
  const [pmSrc, relSrc, indexHtml, editorSrc, appSrc, enDictSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/photo-mode.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/relationships.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/data/i18n/en.js', import.meta.url), 'utf8'),
  ]);

  assert.doesNotMatch(pmSrc, /\.innerHTML\s*=/);
  assert.doesNotMatch(relSrc, /\.innerHTML\s*=/);
  assert.match(pmSrc, /isDemo:\s*true/);
  assert.match(pmSrc, /Tap to reveal another memory/);
  assert.match(indexHtml, /id="lp-photo-templates-mount"/);
  assert.match(indexHtml, /id="photo-mode-overlay-mount"/);
  assert.match(indexHtml, /id="photo-mode-custom-mount"/);
  assert.match(editorSrc, /createPhotoModeEditorSection/);
  assert.match(editorSrc, /t\("editor\.form\.forWhom"\)/);
  assert.match(enDictSrc, /forWhom:\s*"Who is this website for\?"/);
  assert.match(appSrc, /renderPublicPhotoShowcase/);
  assert.match(appSrc, /createOverlayRevealElement/);
});
