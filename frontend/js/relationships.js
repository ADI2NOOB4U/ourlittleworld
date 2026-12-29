/**
 * Relationship-Neutral Presets & Adaptive Copy Engine.
 *
 * Keeps the existing romantic couple experience just as expressive while
 * supporting friendship, parents, grandparents, siblings, family, and custom
 * relationships without forcing romantic wording.
 */

import { t } from "./i18n.js";

export const RELATIONSHIP_OPTIONS = [
  { id: "girlfriend", label: "My Girlfriend", group: "romantic" },
  { id: "boyfriend", label: "My Boyfriend", group: "romantic" },
  { id: "partner", label: "My Partner", group: "romantic" },
  { id: "couple", label: "Our Couple Story", group: "romantic" },
  { id: "best-friend", label: "My Best Friend", group: "friendship" },
  { id: "bestie", label: "My Bestie", group: "friendship" },
  { id: "friend", label: "My Friend", group: "friendship" },
  { id: "mom", label: "My Mom", group: "parents" },
  { id: "dad", label: "My Dad", group: "parents" },
  { id: "parents", label: "My Parents", group: "parents" },
  { id: "grandparents", label: "My Grandparents", group: "parents" },
  { id: "sibling", label: "My Sibling", group: "family" },
  { id: "family", label: "My Family", group: "family" },
  { id: "someone-special", label: "Someone Special", group: "custom" },
  { id: "custom", label: "Custom Relationship", group: "custom" },
];

export const RELATIONSHIP_PROFILES = {
  romantic: {
    group: "romantic",
    defaultTitle: "Our Little World",
    entryEyebrow: "For us",
    entryCopy: "Somewhere that only the two of us know.",
    homeEyebrow: "Every memory has a story",
    homeIntro: "A private corner crafted for the two of us—filled with memories, songs, and letters.",
    storyLabel: "Our Story",
    letterTitle: "Love Letter",
    letterGreeting: "My dearest,",
    letterClosing: "Always yours,",
    recommendedTemplates: ["polaroid-memories", "two-picture-overlay", "filmstrip-memories", "magazine-cover"],
  },
  friendship: {
    group: "friendship",
    defaultTitle: "Our Friendship Corner",
    entryEyebrow: "For my favorite person",
    entryCopy: "Every laugh, inside joke, and unforgettable hangout in one place.",
    homeEyebrow: "Cheers to us",
    homeIntro: "A little world for our funniest memories, friendship timeline, and appreciation notes.",
    storyLabel: "How We Met",
    letterTitle: "Appreciation Letter",
    letterGreeting: "Hey bestie,",
    letterClosing: "Always grateful for you,",
    recommendedTemplates: ["photo-booth", "scrapbook", "memory-collage", "secret-reveal"],
  },
  parents: {
    group: "parents",
    defaultTitle: "Thank You, Always",
    entryEyebrow: "Made with gratitude",
    entryCopy: "A keepsake filled with family memories, childhood photos, and heartfelt thanks.",
    homeEyebrow: "Family memories",
    homeIntro: "Thank you for every lesson, sacrifice, and warm moment that shaped our story.",
    storyLabel: "Family Timeline",
    letterTitle: "Thank-You Letter",
    letterGreeting: "Dear family,",
    letterClosing: "With all my gratitude,",
    recommendedTemplates: ["framed-memories", "our-timeline", "magazine-cover", "polaroid-memories"],
  },
  family: {
    group: "family",
    defaultTitle: "Our Family Memories",
    entryEyebrow: "For our favorite crew",
    entryCopy: "Growing-up snapshots, shared traditions, and every story worth keeping.",
    homeEyebrow: "Together always",
    homeIntro: "A warm keepsake of family adventures, funny moments, and memories across the years.",
    storyLabel: "Our Adventures",
    letterTitle: "Family Appreciation Letter",
    letterGreeting: "Dear everyone,",
    letterClosing: "With love and thanks,",
    recommendedTemplates: ["memory-collage", "our-timeline", "scrapbook", "framed-memories"],
  },
  custom: {
    group: "custom",
    defaultTitle: "A Little World of Memories",
    entryEyebrow: "Made for someone special",
    entryCopy: "A little world filled with your memories.",
    homeEyebrow: "Every memory has a story",
    homeIntro: "Your favourite people deserve a place of their own—filled with photos, notes, and moments.",
    storyLabel: "Our Memories",
    letterTitle: "A Note for You",
    letterGreeting: "Hello,",
    letterClosing: "Warmly,",
    recommendedTemplates: ["polaroid-memories", "memory-collage", "custom-creation", "two-picture-overlay"],
  },
};

export const DEFAULT_RELATIONSHIP_CONFIG = {
  type: "couple",
  customLabel: "",
  group: "romantic",
};

export function getRelationshipOption(typeId) {
  return RELATIONSHIP_OPTIONS.find((opt) => opt.id === typeId)
    || RELATIONSHIP_OPTIONS.find((opt) => opt.id === "couple");
}

export function getRelationshipProfile(typeId) {
  const option = getRelationshipOption(typeId);
  return RELATIONSHIP_PROFILES[option.group] || RELATIONSHIP_PROFILES.custom;
}

export function getRelationshipDisplayLabel(raw) {
  const cfg = normalizeRelationshipConfig(raw);
  if (cfg.type === "custom" && cfg.customLabel) return cfg.customLabel;
  return getRelationshipOption(cfg.type).label;
}

const RELATIONSHIP_I18N_KEY = {
  girlfriend: "relationships.girlfriend",
  boyfriend: "relationships.boyfriend",
  partner: "relationships.partner",
  couple: "relationships.couple",
  "best-friend": "relationships.bestFriend",
  bestie: "relationships.bestie",
  friend: "relationships.friend",
  mom: "relationships.mom",
  dad: "relationships.dad",
  parents: "relationships.parents",
  grandparents: "relationships.grandparents",
  sibling: "relationships.sibling",
  family: "relationships.family",
  "someone-special": "relationships.someoneSpecial",
  custom: "relationships.custom",
};

/**
 * Returns the localized display label for a relationship preset while never
 * translating a creator's customLabel text.
 */
export function getLocalizedRelationshipLabel(raw) {
  const cfg = normalizeRelationshipConfig(raw);
  if (cfg.type === "custom" && cfg.customLabel) return cfg.customLabel;
  const key = RELATIONSHIP_I18N_KEY[cfg.type] || "relationships.someoneSpecial";
  return t(key);
}

export function normalizeRelationshipConfig(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_RELATIONSHIP_CONFIG };
  }
  const found = RELATIONSHIP_OPTIONS.find((opt) => opt.id === raw.type);
  const type = found ? found.id : "couple";
  const group = found ? found.group : "romantic";
  const customLabel = typeof raw.customLabel === "string"
    ? raw.customLabel.trim().slice(0, 60)
    : "";
  return { type, customLabel, group };
}

/**
 * Generates editable suggested wording for a given relationship type.
 * Never forces romantic wording for friendship, parents, family, or custom types.
 */
export function buildRelationshipSuggestions(typeId, customLabel = "") {
  const profile = getRelationshipProfile(typeId);
  const label = typeId === "custom" && customLabel.trim()
    ? customLabel.trim().slice(0, 60)
    : getRelationshipOption(typeId).label;
  return {
    relationshipLabel: label,
    group: profile.group,
    title: profile.defaultTitle,
    entryEyebrow: profile.entryEyebrow,
    entryCopy: profile.entryCopy,
    homeEyebrow: profile.homeEyebrow,
    homeIntro: profile.homeIntro,
    storyLabel: profile.storyLabel,
    letterTitle: profile.letterTitle,
    letterGreeting: profile.letterGreeting,
    letterClosing: profile.letterClosing,
    recommendedTemplates: [...profile.recommendedTemplates],
  };
}
