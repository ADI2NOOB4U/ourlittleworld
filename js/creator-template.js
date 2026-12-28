import { STARTER_TEMPLATES, themePresets } from "../data/content.js";

export function applyStarterDefaults(draft, templateId, { applyOverrides, themePresetId = null } = {}) {
  const starter = STARTER_TEMPLATES[templateId];
  if (applyOverrides && starter?.overrides) {
    if (starter.overrides.memories) {
      draft.memories = { ...draft.memories, ...starter.overrides.memories };
    }
    if (starter.overrides.features) {
      draft.features = { ...draft.features, ...starter.overrides.features };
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
