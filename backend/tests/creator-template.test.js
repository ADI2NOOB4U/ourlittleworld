import test from 'node:test';
import assert from 'node:assert/strict';
import { demoWebsite, normalizeWebsiteConfig } from '../../frontend/data/content.js';
import { applyStarterDefaults } from '../../frontend/js/creator-template.js';

test('starter selection applies its section overrides and default theme', () => {
  const draft = applyStarterDefaults(normalizeWebsiteConfig(demoWebsite), 'our-story', {
    applyOverrides: true,
  });

  assert.equal(draft.memories.layout, 'editorial');
  assert.equal(draft.features.flowerGarden, true);
  assert.equal(draft.appearance.preset, 'warm-cream');
  assert.equal(draft.theme.preset, 'warm-cream');
});

test('an explicit theme choice overrides the starter theme without losing starter features', () => {
  const draft = applyStarterDefaults(normalizeWebsiteConfig(demoWebsite), 'scrapbook', {
    applyOverrides: true,
    themePresetId: 'warm-cream',
  });

  assert.equal(draft.memories.layout, 'polaroid');
  assert.equal(draft.features.memories, true);
  assert.equal(draft.appearance.preset, 'warm-cream');
});

test('imported website config keeps its sections while applying an explicit theme', () => {
  const imported = normalizeWebsiteConfig({
    ...demoWebsite,
    features: { ...demoWebsite.features, memories: false },
  });
  const draft = applyStarterDefaults(imported, 'our-story', {
    applyOverrides: false,
    themePresetId: 'midnight-navy',
  });

  assert.equal(draft.features.memories, false);
  assert.equal(draft.appearance.preset, 'midnight-navy');
});
