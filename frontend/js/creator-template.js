import { STARTER_TEMPLATES, themePresets } from "../data/content.js";

export function applyStarterDefaults(draft, templateId, { applyOverrides, themePresetId = null } = {}) {
  const starter = STARTER_TEMPLATES[templateId];
  if (applyOverrides && starter?.overrides) {
    const ov = starter.overrides;
    if (ov.relationship) {
      draft.relationship = { ...draft.relationship, ...ov.relationship };
    }
    if (ov.home) {
      draft.home = { ...draft.home, ...ov.home };
    }
    if (ov.story) {
      draft.story = { ...draft.story, ...ov.story };
    }
    if (ov.memories) {
      draft.memories = { ...draft.memories, ...ov.memories };
    }
    if (ov.loveLetter) {
      draft.loveLetter = { ...draft.loveLetter, ...ov.loveLetter };
    }
    if (Array.isArray(ov.tabs)) {
      draft.tabs = ov.tabs.map((tab) => ({ ...tab }));
    }
    if (ov.features) {
      draft.features = { ...draft.features, ...ov.features };
    }
    if (ov.flowerGarden) {
      draft.flowerGarden = { ...draft.flowerGarden, ...ov.flowerGarden };
    }
    if (ov.heartRose) {
      draft.heartRose = { ...draft.heartRose, ...ov.heartRose };
    }
    if (ov.optionalSurprises) {
      draft.optionalSurprises = { ...draft.optionalSurprises, ...ov.optionalSurprises };
    }
    if (ov.proposal) {
      draft.proposal = { ...draft.proposal, ...ov.proposal };
    }
    if (ov.museum) {
      draft.museum = { ...draft.museum, ...ov.museum };
    }
  }

  const chosenPreset = themePresetId || starter?.themePreset;
  if (chosenPreset && themePresets[chosenPreset]) {
    const preset = themePresets[chosenPreset];
    draft.appearance.preset = preset.id;
    draft.theme.preset = preset.id;
    draft.theme.blush = preset.blush;
    draft.theme.burgundy = preset.burgundy;
    draft.theme.cream = preset.cream;
    draft.theme.gold = preset.gold;
  }
  return draft;
}
