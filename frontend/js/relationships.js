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
  { id: "father-to-mother", label: "For Mother (From Father)", group: "father-to-mother" },
  { id: "mother-to-father", label: "For Father (From Mother)", group: "mother-to-father" },
  { id: "grandparents", label: "My Grandparents", group: "parents" },
  { id: "sibling", label: "My Sibling", group: "family" },
  { id: "family", label: "My Family", group: "family" },
  { id: "someone-special", label: "Someone Special", group: "custom" },
  { id: "nature", label: "Nature & Landscapes", group: "nature" },
  { id: "travel-journal", label: "Travel & Field Journal", group: "nature" },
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
  "father-to-mother": {
    group: "father-to-mother",
    defaultTitle: "To the Heart of Our Home",
    entryEyebrow: "From Dad, with love & gratitude",
    entryCopy: "Celebrating the warmth, strength, and quiet sacrifices you give our family every single day.",
    homeEyebrow: "For the heart of our home",
    homeIntro: "Crafted by Dad to honor your grace, patience, and everything you pour into raising our family.",
    homeHandwritten: "thank you for making our house a home",
    storyLabel: "Our Family Story",
    surprisesLabel: "Tributes",
    letterTitle: "A Letter to You, Mom",
    letterGreeting: "Dear Mom & my partner in everything,",
    letterCopy: "Between early mornings, quiet sacrifices, and the way you hold all of us together, we never thank you nearly enough. This little world celebrates your warmth and reminds you how deeply you are cherished every single day.",
    letterClosing: "With deepest love and admiration,",
    heartRoseMessage: "Every warm corner of our family begins with you.",
    hugMessage: "Sending you a quiet evening, hot tea, and the warmest hug from home.",
    scratchMessage: "Tonight is yours to rest—dinner and dishes are officially handled by Dad!",
    compliments: [
      "The gentle way you steady our home is pure magic.",
      "You carry a hundred small details for our family without ever asking for applause.",
      "Home feels brighter the second you walk through the door.",
      "Watching our family grow under your care fills me with admiration every day.",
    ],
    proposal: {
      eyebrow: "A tribute from home",
      title: "Thank you for being my partner & our family's heart—here's to every year ahead?",
      copy: "No rush and no chores—only gratitude for the life we share.",
      yesLabel: "Forever grateful, yes",
      noLabel: "Need a hug first",
      acceptanceMessage: "Thank you for another year of laughter, shared care, and building our home together.",
      certificateTitle: "Certificate of Family & Partnership Appreciation",
      certificateSpecialMessage: "For every morning warmth, patient embrace, and unseen care given to our family.",
      certificateDisclaimer: "Emotionally binding · Redeemable for breakfast in bed & zero dishes",
      certificateFinalMessage: "Officially celebrated as the heart of our little world. ❤️",
      thumbprintFunnyMessage: "Sealed with love from home ❤️",
    },
    museumRooms: {
      "room-start": "How We Built This Family",
      "room-fav": "Best Family Moments",
      "room-adore": "Things We Adore About You",
      "room-future": "Dreams for Our Home",
      "room-last": "A Quiet Thank-You Note",
    },
    recommendedTemplates: ["framed-memories", "our-timeline", "scrapbook", "magazine-cover"],
  },
  "mother-to-father": {
    group: "mother-to-father",
    defaultTitle: "To the Pillar of Our Home",
    entryEyebrow: "From Mom, with love & gratitude",
    entryCopy: "Celebrating your steady hands, quiet sacrifices, and the warmth you bring our family every day.",
    homeEyebrow: "For our steady anchor",
    homeIntro: "Crafted by Mom to honor your patience, laughter, and the quiet shelter you build around our home.",
    homeHandwritten: "thank you for being our safest place",
    storyLabel: "Our Family Story",
    surprisesLabel: "Tributes",
    letterTitle: "A Letter to You, Dad",
    letterGreeting: "Dear Father of Our Little World,",
    letterCopy: "You carry so much quietly so the rest of us can rest easy. From weekend drives to calm reassurance when days feel heavy, none of your devotion goes unseen. Thank you for being our family's steady anchor.",
    letterClosing: "Proud of you & always beside you,",
    heartRoseMessage: "Our safest shelter in every season has always been your steadiness.",
    hugMessage: "Sending you a deep breath, hot chai, and the warmest hug from all of us.",
    scratchMessage: "Zero errands today—just your favorite meal and an evening completely off!",
    compliments: [
      "Watching you care for our family is my favorite sight in the world.",
      "Even after exhausting days, you still bring patience and humor to the table.",
      "Our home stands steadier because of how consistently you show up.",
      "Your quiet steadiness makes every hard week feel smaller.",
    ],
    proposal: {
      eyebrow: "A tribute from home",
      title: "Through every season as parents & partners—walk the next year right beside me?",
      copy: "Every busy morning, shared laugh, and family milestone is sweeter with you.",
      yesLabel: "Always with you",
      noLabel: "After tea first",
      acceptanceMessage: "Here is to every shared laugh, road trip, and peaceful evening still ahead together.",
      certificateTitle: "Certificate of Family & Partnership Appreciation",
      certificateSpecialMessage: "For every quiet mile walked, shoulder lent, and laugh shared under our roof.",
      certificateDisclaimer: "Emotionally binding · Redeemable for a quiet afternoon & favorite dinner",
      certificateFinalMessage: "Officially celebrated as the pillar of our little world. ❤️",
      thumbprintFunnyMessage: "Sealed with gratitude from home ❤️",
    },
    museumRooms: {
      "room-start": "When Our Family Began",
      "room-fav": "Unforgettable Family Days",
      "room-adore": "Why We Look Up to You",
      "room-future": "Seasons Ahead Together",
      "room-last": "A Note of Gratitude",
    },
    recommendedTemplates: ["our-timeline", "framed-memories", "polaroid-memories", "scrapbook"],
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
  nature: {
    group: "nature",
    defaultTitle: "Stillness in the Wild",
    entryEyebrow: "Field Journal",
    entryCopy: "A quiet archive of landscapes, horizons, and golden hours.",
    homeEyebrow: "Field notes & horizons",
    homeIntro: "A calm showcase for wilderness photographs, seasonal trails, and reflections in nature.",
    storyLabel: "Field Journal",
    letterTitle: "Notes from the Trail",
    letterGreeting: "Fellow wanderer,",
    letterClosing: "See you out on the trail,",
    recommendedTemplates: ["scrapbook", "framed-memories", "our-timeline", "magazine-cover"],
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
  "father-to-mother": "relationships.fatherToMother",
  "mother-to-father": "relationships.motherToFather",
  grandparents: "relationships.grandparents",
  sibling: "relationships.sibling",
  family: "relationships.family",
  "someone-special": "relationships.someoneSpecial",
  nature: "relationships.nature",
  "travel-journal": "relationships.travelJournal",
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
    homeHandwritten: profile.homeHandwritten || "",
    storyLabel: profile.storyLabel,
    surprisesLabel: profile.surprisesLabel || "",
    letterTitle: profile.letterTitle,
    letterGreeting: profile.letterGreeting,
    letterCopy: profile.letterCopy || "",
    letterClosing: profile.letterClosing,
    heartRoseMessage: profile.heartRoseMessage || "",
    hugMessage: profile.hugMessage || "",
    scratchMessage: profile.scratchMessage || "",
    compliments: Array.isArray(profile.compliments) ? [...profile.compliments] : null,
    proposal: profile.proposal ? { ...profile.proposal } : null,
    museumRooms: profile.museumRooms ? { ...profile.museumRooms } : null,
    recommendedTemplates: [...profile.recommendedTemplates],
  };
}
