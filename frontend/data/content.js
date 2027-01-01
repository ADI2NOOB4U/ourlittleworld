import { normalizeCinematicConfig } from "../js/cinematic-effects.js";
import { DEFAULT_JUST_US_CONFIG, normalizeJustUsConfig } from "../js/just-us.js";
import { DEFAULT_BONUS_CORNER_CONFIG, normalizeBonusCornerConfig } from "../js/bonus-corner.js";
import { DEFAULT_HANDWRITTEN_CONFIG, normalizeHandwrittenConfig, normalizeLoveLetterMode } from "../js/handwritten-letter.js";
import { DEFAULT_RELATIONSHIP_CONFIG, normalizeRelationshipConfig } from "../js/relationships.js";
import { normalizePhotoModeConfig } from "../js/photo-mode.js";
import { normalizeNatureConfig } from "../js/nature-config.js";
import { DEFAULT_VOICE_NOTES_CONFIG, normalizeVoiceNotesConfig } from "../js/voice-notes.js";
import { normalizeLanguage } from "../js/i18n.js";

export const LOVE_LANGUAGES_50 = [
  { id: 1, lang: "English", code: "en", dir: "ltr", verified: true, phrase: "I love you" },
  { id: 2, lang: "Hindi", code: "hi", dir: "ltr", verified: false, phrase: "मैं तुमसे प्यार करता/करती हूँ" },
  { id: 3, lang: "Spanish", code: "es", dir: "ltr", verified: false, phrase: "Te amo" },
  { id: 4, lang: "French", code: "fr", dir: "ltr", verified: false, phrase: "Je t'aime" },
  { id: 5, lang: "German", code: "de", dir: "ltr", verified: false, phrase: "Ich liebe dich" },
  { id: 6, lang: "Italian", code: "it", dir: "ltr", verified: false, phrase: "Ti amo" },
  { id: 7, lang: "Portuguese", code: "pt", dir: "ltr", verified: false, phrase: "Eu te amo" },
  { id: 8, lang: "Bengali", code: "bn", dir: "ltr", verified: false, phrase: "আমি তোমাকে ভালোবাসি" },
  { id: 9, lang: "Japanese", code: "ja", dir: "ltr", verified: false, phrase: "愛してる" },
  { id: 10, lang: "Korean", code: "ko", dir: "ltr", verified: false, phrase: "사랑해" },
  { id: 11, lang: "Chinese (Simplified)", code: "zh-Hans", dir: "ltr", verified: false, phrase: "我爱你" },
  { id: 12, lang: "Chinese (Traditional)", code: "zh-Hant", dir: "ltr", verified: false, phrase: "我愛你" },
  { id: 13, lang: "Arabic", code: "ar", dir: "rtl", verified: false, rtl: true, phrase: "أحبك" },
  { id: 14, lang: "Persian", code: "fa", dir: "rtl", verified: false, rtl: true, phrase: "دوستت دارم" },
  { id: 15, lang: "Urdu", code: "ur", dir: "rtl", verified: false, rtl: true, phrase: "میں تم سے محبت کرتا/کرتی ہوں" },
  { id: 16, lang: "Russian", code: "ru", dir: "ltr", verified: false, phrase: "Я тебя люблю" },
  { id: 17, lang: "Ukrainian", code: "uk", dir: "ltr", verified: false, phrase: "Я тебе кохаю" },
  { id: 18, lang: "Dutch", code: "nl", dir: "ltr", verified: false, phrase: "Ik hou van jou" },
  { id: 19, lang: "Swedish", code: "sv", dir: "ltr", verified: false, phrase: "Jag älskar dig" },
  { id: 20, lang: "Norwegian", code: "nb", dir: "ltr", verified: false, phrase: "Jeg elsker deg" },
  { id: 21, lang: "Danish", code: "da", dir: "ltr", verified: false, phrase: "Jeg elsker dig" },
  { id: 22, lang: "Finnish", code: "fi", dir: "ltr", verified: false, phrase: "Rakastan sinua" },
  { id: 23, lang: "Polish", code: "pl", dir: "ltr", verified: false, phrase: "Kocham cię" },
  { id: 24, lang: "Czech", code: "cs", dir: "ltr", verified: false, phrase: "Miluji tě" },
  { id: 25, lang: "Slovak", code: "sk", dir: "ltr", verified: false, phrase: "Ľúbim ťa" },
  { id: 26, lang: "Greek", code: "el", dir: "ltr", verified: false, phrase: "Σ' αγαπώ" },
  { id: 27, lang: "Turkish", code: "tr", dir: "ltr", verified: false, phrase: "Seni seviyorum" },
  { id: 28, lang: "Thai", code: "th", dir: "ltr", verified: false, phrase: "ฉันรักคุณ" },
  { id: 29, lang: "Vietnamese", code: "vi", dir: "ltr", verified: false, phrase: "Anh yêu em / Em yêu anh" },
  { id: 30, lang: "Indonesian", code: "id", dir: "ltr", verified: false, phrase: "Aku cinta kamu" },
  { id: 31, lang: "Malay", code: "ms", dir: "ltr", verified: false, phrase: "Saya sayang awak" },
  { id: 32, lang: "Filipino", code: "fil", dir: "ltr", verified: false, phrase: "Mahal kita" },
  { id: 33, lang: "Swahili", code: "sw", dir: "ltr", verified: false, phrase: "Nakupenda" },
  { id: 34, lang: "Amharic", code: "am", dir: "ltr", verified: false, phrase: "እወድሃለሁ" },
  { id: 35, lang: "Hebrew", code: "he", dir: "rtl", verified: false, rtl: true, phrase: "אני אוהב/אוהבת אותך" },
  { id: 36, lang: "Romanian", code: "ro", dir: "ltr", verified: false, phrase: "Te iubesc" },
  { id: 37, lang: "Hungarian", code: "hu", dir: "ltr", verified: false, phrase: "Szeretlek" },
  { id: 38, lang: "Croatian", code: "hr", dir: "ltr", verified: false, phrase: "Volim te" },
  { id: 39, lang: "Serbian", code: "sr", dir: "ltr", verified: false, phrase: "Волим те" },
  { id: 40, lang: "Bulgarian", code: "bg", dir: "ltr", verified: false, phrase: "Обичам те" },
  { id: 41, lang: "Lithuanian", code: "lt", dir: "ltr", verified: false, phrase: "Aš tave myliu" },
  { id: 42, lang: "Latvian", code: "lv", dir: "ltr", verified: false, phrase: "Es tevi mīlu" },
  { id: 43, lang: "Estonian", code: "et", dir: "ltr", verified: false, phrase: "Ma armastan sind" },
  { id: 44, lang: "Icelandic", code: "is", dir: "ltr", verified: false, phrase: "Ég elska þig" },
  { id: 45, lang: "Irish", code: "ga", dir: "ltr", verified: false, phrase: "Tá grá agam duit" },
  { id: 46, lang: "Welsh", code: "cy", dir: "ltr", verified: false, phrase: "Rwy'n dy garu di" },
  { id: 47, lang: "Basque", code: "eu", dir: "ltr", verified: false, phrase: "Maite zaitut" },
  { id: 48, lang: "Catalan", code: "ca", dir: "ltr", verified: false, phrase: "T'estimo" },
  { id: 49, lang: "Nepali", code: "ne", dir: "ltr", verified: false, phrase: "म तिमीलाई माया गर्छु" },
  { id: 50, lang: "Tamil", code: "ta", dir: "ltr", verified: false, phrase: "நான் உன்னை காதலிக்கிறேன்" },
];

export const STARTER_TEMPLATES = {
  "love-letter": {
    id: "love-letter",
    name: "Love Letter",
    eyebrow: "Intimate single envelope",
    themePreset: "deep-wine",
    description: "One quiet wax-sealed letter paired with a soft soundtrack and keepsake entry screen.",
    overrides: {
      memories: { layout: "grid" },
      features: { loveLetter: true, memories: false, memoryGame: false, loveQuiz: false, catchHearts: false, unscrambleGame: false, proposal: false, flowerGarden: false, heartRose: false, poseCamera: false, robloxSurprise: false, optionalSurprises: false },
    },
  },
  "our-story": {
    id: "our-story",
    name: "Our Story",
    eyebrow: "Chapters & timeline",
    themePreset: "warm-cream",
    description: "Horizontal chapters on desktop, vertical timeline on phones, live counter, and curated memories.",
    overrides: {
      memories: { layout: "editorial" },
      features: { loveLetter: true, memories: true, flowerGarden: true, proposal: false, memoryGame: true },
    },
  },
  scrapbook: {
    id: "scrapbook",
    name: "Scrapbook",
    eyebrow: "Taped photo keepsake",
    themePreset: "midnight-navy",
    description: "A tactile photo scrapbook with polaroid frames, soundtrack, and quiet little extras.",
    overrides: {
      memories: { layout: "polaroid" },
      features: { loveLetter: true, memories: true, optionalSurprises: true, heartRose: true, flowerGarden: true },
    },
  },
  proposal: {
    id: "proposal",
    name: "Proposal",
    eyebrow: "Paced keepsake finale",
    themePreset: "deep-wine",
    description: "An unhurried journey leading through your story to the blooming rose and the big question.",
    overrides: {
      memories: { layout: "grid" },
      features: { loveLetter: true, memories: true, flowerGarden: true, proposal: true, surprise: true },
    },
  },
  "nature-journal": {
    id: "nature-journal",
    name: "Nature & Landscapes",
    eyebrow: "Visual field journal",
    themePreset: "starlit-sapphire",
    description: "Starlit cards, clip-hung photo showcase, and calm trail notes—crafted without romantic wording.",
    overrides: {
      relationship: { type: "nature", customLabel: "", group: "nature" },
      home: {
        eyebrow: "Field notes & horizons",
        heading: "Stillness in the Wild",
        intro: "A calm showcase for wilderness photographs, seasonal trails, and reflections in nature.",
        handwrittenNote: "wander slowly through the pines",
        showCounter: false,
      },
      story: { layout: "starlit-cards" },
      memories: { layout: "scrapbook", diwaliLights: true },
      loveLetter: {
        title: "Notes from the Trail",
        greeting: "Fellow wanderer,",
        closing: "See you out on the trail,",
        handwrittenNote: "pause for the light along the ridge",
      },
      tabs: [
        { id: "home", label: "Home", eyebrow: "Field notes & horizons", title: "Stillness in the Wild", copy: "A calm archive of peaks, streams, and wilderness light." },
        { id: "our-story", label: "Field Journal", eyebrow: "Trails & Seasons", title: "Field Journal", copy: "Seasonal trails, scenic elevations, and frames kept along the way." },
        { id: "game-zone", label: "Play", eyebrow: "Visual Play", title: "Visual Play", copy: "Match frames at your own pace." },
        { id: "surprises", label: "Flora Bloom", eyebrow: "Living Flora", title: "Botanical Study", copy: "Watch botanical petals unfold across twilight palettes." },
        { id: "love-letter", label: "Field Notes", eyebrow: "Reflections from the trail", title: "Notes from the Trail", copy: "Reflections gathered beside quiet overlooks and open skies." },
      ],
      flowerGarden: { showLanguages: false, subtitle: "Wildflower & lotus studies across twilight colors." },
      features: {
        loveLetter: true,
        memories: true,
        flowerGarden: true,
        proposal: false,
        surprise: false,
        memoryGame: false,
        loveQuiz: false,
        catchHearts: false,
        unscrambleGame: false,
        heartRose: false,
        poseCamera: false,
        robloxSurprise: false,
        optionalSurprises: false,
        museum: false,
      },
    },
  },
  "father-to-mother": {
    id: "father-to-mother",
    name: "Father → Mother Tribute",
    eyebrow: "Made by Dad for Mom",
    themePreset: "warm-cream",
    description: "Family chapters, gratitude letter, warm memories, and an appreciation certificate celebrating Mom.",
    overrides: {
      relationship: { type: "father-to-mother", customLabel: "", group: "father-to-mother" },
      home: {
        eyebrow: "For the heart of our home",
        heading: "To the Heart of Our Home",
        intro: "Crafted by Dad to honor your grace, patience, and everything you pour into raising our family.",
        handwrittenNote: "thank you for making our house a home",
        showCounter: true,
      },
      story: { layout: "storybook" },
      memories: { layout: "scrapbook", diwaliLights: true, signature: "— With endless gratitude, Dad" },
      loveLetter: {
        title: "A Letter to You, Mom",
        greeting: "Dear Mom & my partner in everything,",
        copy: "Between early mornings, quiet sacrifices, and the way you hold all of us together, we never thank you nearly enough. This little world celebrates your warmth and reminds you how deeply you are cherished every single day.",
        closing: "With deepest love and admiration,",
        handwrittenNote: "rest easy tonight — home is grateful for you",
      },
      tabs: [
        { id: "home", label: "Home", eyebrow: "For the heart of our home", title: "To the Heart of Our Home", copy: "" },
        { id: "our-story", label: "Family Story", eyebrow: "Our Years Together", title: "Our Family Story", copy: "Quiet beginnings, little footsteps, and the warm days we share." },
        { id: "game-zone", label: "Play", eyebrow: "Play together", title: "Game Zone", copy: "A quiet collection of shared moments." },
        { id: "surprises", label: "Tributes", eyebrow: "For Mom", title: "Warmth & Gratitude", copy: "Choose a thoughtful moment created for you." },
        { id: "love-letter", label: "Letter to Mom", eyebrow: "From Dad's Desk", title: "A Letter to You, Mom", copy: "" },
      ],
      heartRose: { enabled: true, message: "Every warm corner of our family begins with you." },
      optionalSurprises: {
        enabled: true,
        virtualHugEnabled: true,
        virtualHugMessage: "Sending you a quiet evening, hot tea, and the warmest hug from home.",
        scratchCardEnabled: true,
        scratchCardMessage: "Tonight is yours to rest—dinner and dishes are officially handled by Dad!",
        complimentsEnabled: true,
        compliments: [
          "The gentle way you steady our home is pure magic.",
          "You carry a hundred small details for our family without ever asking for applause.",
          "Home feels brighter the second you walk through the door.",
        ],
      },
      proposal: {
        enabled: true,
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
      features: {
        loveLetter: true,
        memories: true,
        flowerGarden: true,
        proposal: true,
        surprise: true,
        heartRose: true,
        optionalSurprises: true,
        museum: true,
        robloxSurprise: false,
      },
    },
  },
  "mother-to-father": {
    id: "mother-to-father",
    name: "Mother → Father Tribute",
    eyebrow: "Made by Mom for Dad",
    themePreset: "deep-wine",
    description: "Family milestones, letter of gratitude, warm memories, and an appreciation keepsake honoring Dad.",
    overrides: {
      relationship: { type: "mother-to-father", customLabel: "", group: "mother-to-father" },
      home: {
        eyebrow: "For our steady anchor",
        heading: "To the Pillar of Our Home",
        intro: "Crafted by Mom to honor your patience, laughter, and the quiet shelter you build around our home.",
        handwrittenNote: "thank you for being our safest place",
        showCounter: true,
      },
      story: { layout: "storybook" },
      memories: { layout: "scrapbook", diwaliLights: true, signature: "— Forever beside you, Mom" },
      loveLetter: {
        title: "A Letter to You, Dad",
        greeting: "Dear Father of Our Little World,",
        copy: "You carry so much quietly so the rest of us can rest easy. From weekend drives to calm reassurance when days feel heavy, none of your devotion goes unseen. Thank you for being our family's steady anchor.",
        closing: "Proud of you & always beside you,",
        handwrittenNote: "pause today for a warm cup of tea together",
      },
      tabs: [
        { id: "home", label: "Home", eyebrow: "For our steady anchor", title: "To the Pillar of Our Home", copy: "" },
        { id: "our-story", label: "Family Story", eyebrow: "Our Years Together", title: "Our Family Story", copy: "Every season of quiet care, laughter, and family strength." },
        { id: "game-zone", label: "Play", eyebrow: "Play together", title: "Game Zone", copy: "A quiet collection of shared moments." },
        { id: "surprises", label: "Tributes", eyebrow: "For Dad", title: "Warmth & Gratitude", copy: "Choose a thoughtful moment created for you." },
        { id: "love-letter", label: "Letter to Dad", eyebrow: "From Mom's Desk", title: "A Letter to You, Dad", copy: "" },
      ],
      heartRose: { enabled: true, message: "Our safest shelter in every season has always been your steadiness." },
      optionalSurprises: {
        enabled: true,
        virtualHugEnabled: true,
        virtualHugMessage: "Sending you a deep breath, hot chai, and the warmest hug from all of us.",
        scratchCardEnabled: true,
        scratchCardMessage: "Zero errands today—just your favorite meal and an evening completely off!",
        complimentsEnabled: true,
        compliments: [
          "Watching you care for our family is my favorite sight in the world.",
          "Even after exhausting days, you still bring patience and humor to the table.",
          "Our home stands steadier because of how consistently you show up.",
        ],
      },
      proposal: {
        enabled: true,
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
      features: {
        loveLetter: true,
        memories: true,
        flowerGarden: true,
        proposal: true,
        surprise: true,
        heartRose: true,
        optionalSurprises: true,
        museum: true,
        robloxSurprise: false,
      },
    },
  },
};

export const STARTER_TEMPLATES_HI = {
  "love-letter": {
    name: "प्रेम पत्र",
    eyebrow: "एक आत्मीय लिफ़ाफ़ा",
    description: "हल्के संगीत और यादगार एंट्री स्क्रीन के साथ एक शांत वैक्स-सील पत्र।",
  },
  "our-story": {
    name: "हमारी कहानी",
    eyebrow: "अध्याय और टाइमलाइन",
    description: "डेस्कटॉप पर अध्याय, फ़ोन पर टाइमलाइन, लाइव काउंटर और सजी हुई यादें।",
  },
  scrapbook: {
    name: "स्क्रैपबुक",
    eyebrow: "फ़ोटो की यादगार किताब",
    description: "पोलरॉइड फ़्रेम, संगीत और प्यारे सरप्राइज़ के साथ एक सुंदर फ़ोटो स्क्रैपबुक।",
  },
  proposal: {
    name: "प्रपोज़ल",
    eyebrow: "यादगार अंतिम पल",
    description: "आपकी कहानी से होते हुए खिलते गुलाब और उस ख़ास सवाल तक की एक शांत यात्रा।",
  },
  "nature-journal": {
    name: "प्रकृति और दृश्य",
    eyebrow: "फ़ोटो फ़ील्ड जर्नल",
    description: "सितारों भरे कहानी कार्ड, क्लिप-लटकी फ़ोटो गैलरी और शांत यात्रा-नोट्स—बिना किसी रोमांटिक पाठ के।",
  },
  "father-to-mother": {
    name: "पिता → माता (माँ के नाम भेंट)",
    eyebrow: "पापा की ओर से मम्मी के लिए",
    description: "परिवार की कहानी, आभार पत्र, सजी यादें और माँ के सम्मान में एक विशेष प्रमाणपत्र।",
  },
  "mother-to-father": {
    name: "माता → पिता (पापा के नाम भेंट)",
    eyebrow: "मम्मी की ओर से पापा के लिए",
    description: "परिवार के पड़ाव, धन्यवाद पत्र, प्यारी यादें और पापा के सम्मान में एक विशेष प्रमाणपत्र।",
  },
};

export function getLocalizedStarterTemplate(templateId, lang = "en") {
  const base = STARTER_TEMPLATES[templateId];
  if (!base) return null;
  if (lang === "hi" && STARTER_TEMPLATES_HI[templateId]) {
    return { ...base, ...STARTER_TEMPLATES_HI[templateId] };
  }
  return base;
}

export const themePresets = {
  "deep-wine": {
    id: "deep-wine",
    name: "Deep Wine & Champagne",
    description: "Cinematic plum-black, muted crimson, and warm champagne accents.",
    swatches: ["#0e080c", "#1d131b", "#d64560", "#e8c4a2"],
    blush: "#d99aa8",
    burgundy: "#d64560",
    cream: "#0e080c",
    gold: "#e8c4a2",
  },
  "warm-cream": {
    id: "warm-cream",
    name: "Warm Cream & Dusty Rose",
    description: "Soft editorial paper, dusty rose, and sunlit burgundy tones.",
    swatches: ["#fdf6f0", "#fffbf8", "#b55d6e", "#8e3b4f"],
    blush: "#d9a0aa",
    burgundy: "#8e3b4f",
    cream: "#fdf6f0",
    gold: "#b55d6e",
  },
  "midnight-navy": {
    id: "midnight-navy",
    name: "Midnight Navy & Soft Blush",
    description: "Starlit indigo, dreamy soft blush, and lavender highlights.",
    swatches: ["#0b1021", "#141b33", "#f4a7b9", "#c8b6ff"],
    blush: "#f4a7b9",
    burgundy: "#f4a7b9",
    cream: "#0b1021",
    gold: "#c8b6ff",
  },
  "starlit-sapphire": {
    id: "starlit-sapphire",
    name: "Starlit Sapphire & Gold",
    description: "Deep sapphire night skies, ocean-blue glass cards, and warm champagne gold accents.",
    swatches: ["#081c33", "#0e2a4a", "#185a94", "#e8c468"],
    blush: "#f0d68a",
    burgundy: "#185a94",
    cream: "#081c33",
    gold: "#e8c468",
  },
};

export const MUSIC_SECTIONS = [
  { id: "home", label: "Home" },
  { id: "our-story", label: "Our Story" },
  { id: "memories", label: "Memories" },
  { id: "music", label: "Music" },
  { id: "game-zone", label: "Game Zone" },
  { id: "memory-match", label: "Memory Match" },
  { id: "surprises", label: "Surprises" },
  { id: "heart-rose", label: "Heart & Rose" },
  { id: "flower-garden", label: "Flower Garden" },
  { id: "surprise", label: "Special Question" },
  { id: "pose-camera", label: "Pose Camera" },
  { id: "roblox-surprise", label: "Roblox Surprise" },
  { id: "voice-notes", label: "Voice Notes" },
  { id: "just-us", label: "Just Us" },
  { id: "bonus-corner", label: "Bonus Corner" },
  { id: "love-letter", label: "Love Letter" },
];

export const demoWebsite = {
  id: "our-little-world-demo",
  title: "Our Little World",
  metadata: {
    schemaVersion: 2,
    createdAt: "",
    updatedAt: "",
  },
  identity: {
    coupleName: "",
    nickname: "",
    description: "A personalized romantic website crafted for two.",
    browserTitle: "Our Little World",
    welcomeSubtitle: "",
  },
  names: {
    first: "",
    second: "",
  },
  dates: {
    started: "",
    anniversary: "",
  },
  home: {
    eyebrow: "Welcome home",
    heading: "Our Little World",
    subtitle: "",
    intro: "A quiet corner for all the moments that feel like us.",
    welcomeMessage: "",
    ctaLabel: "",
    ctaTarget: "our-story",
    handwrittenNote: "a quiet world, just for two",
    showCounter: true,
    showTimerAllTabs: true,
    timerEyebrow: "Our Little Forever",
    timerPrefix: "Together for",
    counterUnits: {
      years: true,
      months: true,
      days: true,
      hours: true,
      minutes: true,
      seconds: true,
      totalDays: true,
    },
  },
  story: {
    enabled: true,
    chronological: true,
    layout: "timeline",
    entries: [],
  },
  memories: {
    layout: "grid",
    diwaliLights: true,
    signature: "",
    items: [],
  },
  playlist: {
    enabled: true,
    autoplay: false,
    defaultTrackId: "",
    tracks: [],
    playerStyle: "turntable",
    vinylTopText: "our little recap",
    vinylCenterText: "",
    vinylBottomText: "these memories make me smile",
  },
  specialDates: [],
  theme: {
    preset: "deep-wine",
    blush: "#d99aa8",
    burgundy: "#d64560",
    cream: "#0e080c",
    gold: "#e8c4a2",
  },
  appearance: {
    preset: "deep-wine",
    fontPairing: "editorial",
    atmosphere: "ambient",
    showDecorations: true,
  },
  entry: {
    eyebrow: "For us",
    title: "Our Little World",
    copy: "Somewhere that only the two of us know.",
    button: "Tap to begin",
    hint: "",
  },
  password: {
    enabled: true,
    placeholder: "ourlittleworld",
    label: "Our secret word",
    wrongMessage: "Hmm… someone forgot our little secret? 😂❤️",
  },
  features: {
    music: true,
    entryLock: true,
    proposal: true,
    loveLetter: true,
    surprise: true,
    memories: true,
    memoryGame: true,
    loveQuiz: true,
    catchHearts: true,
    unscrambleGame: true,
    flowerGarden: true,
    heartRose: true,
    poseCamera: true,
    robloxSurprise: true,
    optionalSurprises: true,
    justUs: false,
    bonusCorner: false,
    voiceNotes: false,
    museum: true,
  },
  heartRose: {
    enabled: true,
    message: "You were the bestest part of my 2026.",
  },
  poseCamera: {
    enabled: true,
    referencePhotoUrl: "",
  },
  robloxVideo: {
    enabled: true,
    src: "",
    caption: "A little 30-second surprise just for you.",
  },
  museum: {
    enabled: true,
    rooms: [
      { id: "room-start", title: "How We Started", content: "" },
      { id: "room-fav", title: "Our Favourite Memories", content: "" },
      { id: "room-adore", title: "Things I Adore About You", content: "" },
      { id: "room-future", title: "Our Future", content: "" },
      { id: "room-last", title: "One Last Surprise", content: "" },
    ],
  },
  optionalSurprises: {
    enabled: true,
    virtualHugEnabled: true,
    virtualHugMessage: "Sending you the warmest, longest hug right now.",
    scratchCardEnabled: true,
    scratchCardMessage: "You are my favorite notification, my favorite smile, and my favorite home.",
    complimentsEnabled: true,
    compliments: [
      "Your laugh makes ordinary days feel effortless.",
      "The way you care about the little things is rare.",
      "You make every place feel warmer just by being there.",
      "I still catch myself smiling when I think of you.",
    ],
  },
  justUs: DEFAULT_JUST_US_CONFIG,
  bonusCorner: DEFAULT_BONUS_CORNER_CONFIG,
  voiceNotes: DEFAULT_VOICE_NOTES_CONFIG,
  relationship: DEFAULT_RELATIONSHIP_CONFIG,
  defaultLanguage: "en",
  tracks: {
    entry: { title: "Entry", src: "" },
    home: { title: "Home", src: "" },
    "our-story": { title: "Our Story", src: "" },
    memories: { title: "Memories", src: "" },
    music: { title: "Our Soundtrack", src: "" },
    surprise: { title: "Surprise", src: "" },
    "love-letter": { title: "Love Letter", src: "" },
    "game-zone": { title: "Game Zone", src: "" },
    surprises: { title: "Surprises", src: "" },
    "memory-match": { title: "Memory Match", src: "" },
    "flower-garden": { title: "Flower Garden", src: "" },
  },
  images: {
    hero: "",
    thumbnails: [],
    full: [],
  },
  tabs: [
    { id: "home", label: "Home", eyebrow: "Welcome home", title: "Our Little World", copy: "A quiet corner for all the moments that feel like us." },
    { id: "our-story", label: "Our Story", eyebrow: "Chapter one", title: "Our Story", copy: "The beginning, the small coincidences, and everything since." },
    { id: "game-zone", label: "Game Zone", eyebrow: "Play together", title: "Game Zone", copy: "Choose a little activity from this collection." },
    { id: "surprises", label: "Surprises", eyebrow: "Just for you", title: "Surprises", copy: "Choose a romantic moment." },
    { id: "love-letter", label: "Love Letter", eyebrow: "Always, in words", title: "Love Letter", copy: "A note to keep close, for the ordinary days and the unforgettable ones." },
  ],
  proposal: {
    enabled: true,
    runawayEnabled: true,
    burstEnabled: true,
    characterEnabled: true,
    burstFrequencyMin: 3,
    burstFrequencyMax: 4,
    dodgeMessages: ["Oops!", "Missed me!", "Are you sure?"],
    burstColors: ["#d99aa8", "#e8c4a2", "#d64560", "#f5ebe6"],
    eyebrow: "My question",
    title: "Will you be my girlfriend for 2027?",
    copy: "There is no rush. You can choose with a full heart.",
    yesLabel: "Yes",
    noLabel: "No",
    noMessage: "That is completely okay. You are respected, and this moment will never be held against you.",
    acceptanceMessage: "You made this little world even brighter. Here is to 2027, with care, laughter, and us.",
    envelopeMessage: "A note sealed just for you.",
    certificateTitle: "Certificate of Bond — 2027",
    certificateDateLabel: "Chosen on",
    certificateSpecialMessage: "You were the bestest part of my 2026.",
    certificateDisclaimer: "Legally invalid, emotionally binding 😂",
    certificateFinalMessage: "Congratulations! You are now officially stuck with me for another year. ❤️",
    thumbprintFunnyMessage: "Gawar saale, thumb lagate hain 😂",
    replayLabel: "Replay moment",
    printLabel: "Print / Save PDF",
    thumbprintEnabled: true,
    recipientSignEnabled: true,
    thumbprintLabel: "Place your thumbprint",
  },
  flowerGarden: {
    enabled: true,
    defaultFlower: "rose",
    palette: "theme",
    showLanguages: true,
    autoBloom: true,
    enabledFlowers: ["rose", "sunflower", "tulip", "lotus", "cherry"],
    phrases: [
      "I love you",
      "मैं तुमसे प्यार करता हूँ",
      "Te amo",
      "Je t'aime",
      "愛してる",
      "사랑해",
      "Ti amo",
      "Ich liebe dich",
    ],
    symbols: ["♥", "♡", "✦", "✧", "∞", "•", "✿"],
    subtitle: "50 languages. One feeling.",
    flowers: {
      rose: {
        label: "Rose",
        colors: ["#ff4f77", "#a8163f", "#ffd1dc"],
        duration: 2200,
      },
      sunflower: {
        label: "Sunflower",
        colors: ["#ffd166", "#d99a20", "#fff1a8"],
        duration: 2300,
      },
      tulip: {
        label: "Tulip",
        colors: ["#ef75b8", "#9d4edd", "#f7b6d2"],
        duration: 2100,
      },
      lotus: {
        label: "Lotus",
        colors: ["#ffc7d9", "#fff5cf", "#dba8c7"],
        duration: 2400,
      },
      cherry: {
        label: "Cherry Blossom",
        colors: ["#ffb7c5", "#f48fb1", "#fff0f5"],
        duration: 2200,
      },
    },
  },
  memoryGame: {
    enabled: true,
    artworkMode: "built-in",
    photoUrls: [],
    photoMediaIds: [],
    revealMessage: "Every little piece found its match. Just like us.",
  },
  loveQuiz: {
    enabled: true,
    title: "The Love Quiz",
    successMessage: "You really do notice all the little things about us.",
    questions: [
      {
        id: "q1",
        prompt: "Where did our story first begin?",
        options: ["At a coffee shop", "Through friends", "On a rainy evening", "Online"],
        correctIndex: 0,
      },
      {
        id: "q2",
        prompt: "What small thing always makes me smile?",
        options: ["Your laugh", "An unexpected text", "Long drives", "All of the above"],
        correctIndex: 3,
      },
      {
        id: "q3",
        prompt: "Which kind of evening fits us best?",
        options: ["Quiet dinner & music", "Late-night walk", "Movie marathon", "Anything together"],
        correctIndex: 3,
      },
      {
        id: "q4",
        prompt: "What is the best part of an ordinary day?",
        options: ["Morning coffee", "Hearing your voice", "Golden hour", "Checking in before sleep"],
        correctIndex: 1,
      },
      {
        id: "q5",
        prompt: "What keeps us close even on busy weeks?",
        options: ["Patience", "Inside jokes", "Showing up anyway", "All three"],
        correctIndex: 3,
      },
    ],
  },
  catchHearts: {
    enabled: true,
    difficulty: "classic",
    durationSeconds: 35,
    endMessage: "You caught so many—and somehow still kept mine too.",
  },
  unscrambleGame: {
    enabled: true,
    finalMessage: "Every word leads back to us.",
    words: [
      { id: "w1", word: "FOREVER", hint: "How long I want to keep making memories with you" },
      { id: "w2", word: "SUNLIGHT", hint: "What your smile feels like on a grey morning" },
      { id: "w3", word: "TOGETHER", hint: "My favourite place to be" },
      { id: "w4", word: "KEEPSAKE", hint: "Something worth holding onto for years" },
      { id: "w5", word: "LAUGHTER", hint: "Our favourite sound" },
    ],
  },
  loveLetter: {
    title: "Love Letter",
    greeting: "",
    copy: "",
    closing: "Always yours,",
    signature: "",
    signatureImage: "",
    handwrittenNote: "",
    displayMode: "typed",
    handwritten: DEFAULT_HANDWRITTEN_CONFIG,
  },
  privacy: {
    isPrivateDraft: true,
    publicExample: true,
    showAttribution: true,
  },
  publishing: {
    status: "draft",
    slug: "our-little-world",
    templateId: "our-little-world",
    previewRoute: "/preview/our-little-world",
    publishedUrl: null,
  },
};

const deepClone = (value) => JSON.parse(JSON.stringify(value));

const deepMerge = (base, override) => {
  if (!override || typeof override !== "object" || Array.isArray(override)) {
    return deepClone(base);
  }
  const result = deepClone(base);
  Object.entries(override).forEach(([key, value]) => {
    if (value === undefined) return;
    if (Array.isArray(value)) {
      result[key] = deepClone(value);
    } else if (value && typeof value === "object") {
      result[key] = deepMerge(
        result[key] && typeof result[key] === "object" && !Array.isArray(result[key])
          ? result[key]
          : {},
        value,
      );
    } else {
      result[key] = value;
    }
  });
  return result;
};

/**
 * Safely normalizes any saved draft (including older Phase 1 drafts) onto the
 * current schema without mutating demoWebsite or overwriting creator content.
 */
export function normalizeWebsiteConfig(raw) {
  const merged = deepMerge(demoWebsite, raw || {});

  // Migrate legacy home tab text into config.home if creator didn't set home fields.
  const homeTab = Array.isArray(merged.tabs) ? merged.tabs.find((t) => t.id === "home") : null;
  if (!raw?.home && homeTab) {
    merged.home.heading = homeTab.title || merged.title || demoWebsite.home.heading;
    merged.home.intro = homeTab.copy || demoWebsite.home.intro;
    merged.home.eyebrow = homeTab.eyebrow || demoWebsite.home.eyebrow;
  }

  // Keep appearance.preset synced with theme.preset.
  const validPreset = themePresets[merged.appearance?.preset]
    ? merged.appearance.preset
    : themePresets[merged.theme?.preset]
      ? merged.theme.preset
      : "deep-wine";
  merged.theme.preset = validPreset;
  merged.appearance.preset = validPreset;

  // Ensure arrays exist and entries have stable IDs.
  if (!Array.isArray(merged.story.entries)) merged.story.entries = [];
  if (!Array.isArray(merged.memories.items)) merged.memories.items = [];
  if (!Array.isArray(merged.playlist.tracks)) merged.playlist.tracks = [];
  merged.playlist.playerStyle = ["classic", "turntable"].includes(raw?.playlist?.playerStyle)
    ? raw.playlist.playerStyle
    : "turntable";
  merged.playlist.vinylTopText = typeof raw?.playlist?.vinylTopText === "string"
    ? raw.playlist.vinylTopText.slice(0, 60)
    : demoWebsite.playlist.vinylTopText;
  merged.playlist.vinylCenterText = typeof raw?.playlist?.vinylCenterText === "string"
    ? raw.playlist.vinylCenterText.slice(0, 60)
    : "";
  merged.playlist.vinylBottomText = typeof raw?.playlist?.vinylBottomText === "string"
    ? raw.playlist.vinylBottomText.slice(0, 80)
    : demoWebsite.playlist.vinylBottomText;
  if (!Array.isArray(merged.specialDates)) merged.specialDates = [];
  if (!Array.isArray(merged.memoryGame?.photoMediaIds)) merged.memoryGame.photoMediaIds = [];
  if (!Array.isArray(merged.loveQuiz?.questions)) merged.loveQuiz.questions = deepClone(demoWebsite.loveQuiz.questions);
  if (!Array.isArray(merged.unscrambleGame?.words)) merged.unscrambleGame.words = deepClone(demoWebsite.unscrambleGame.words);
  if (!Array.isArray(merged.flowerGarden.enabledFlowers) || !merged.flowerGarden.enabledFlowers.length) {
    merged.flowerGarden.enabledFlowers = Object.keys(demoWebsite.flowerGarden.flowers);
  }

  // Keep schemaVersion updated and ensure cinematic animation config is always valid.
  merged.cinematic = normalizeCinematicConfig(raw?.cinematic);
  merged.features.justUs = raw?.features?.justUs === true;
  merged.justUs = normalizeJustUsConfig({
    ...(raw?.justUs || {}),
    enabled: Boolean(merged.features.justUs && raw?.justUs?.enabled === true),
  });
  merged.features.bonusCorner = raw?.features?.bonusCorner === true;
  merged.bonusCorner = normalizeBonusCornerConfig({
    ...(raw?.bonusCorner || {}),
    enabled: Boolean(merged.features.bonusCorner && raw?.bonusCorner?.enabled === true),
  });
  merged.story.layout = ["storybook", "starlit-cards"].includes(merged.story?.layout) ? merged.story.layout : "timeline";
  merged.proposal.thumbprintEnabled = raw?.proposal?.thumbprintEnabled !== false;
  merged.proposal.recipientSignEnabled = raw?.proposal?.recipientSignEnabled !== false;
  merged.memories.diwaliLights = raw?.memories?.diwaliLights !== false;
  merged.memories.signature = typeof merged.memories?.signature === "string" ? merged.memories.signature : "";
  merged.loveLetter.displayMode = normalizeLoveLetterMode(merged.loveLetter?.displayMode);
  merged.loveLetter.handwritten = normalizeHandwrittenConfig(merged.loveLetter?.handwritten);
  merged.loveLetter.signatureImage = typeof merged.loveLetter?.signatureImage === "string" ? merged.loveLetter.signatureImage : "";
  merged.features.loveLetter = raw?.features?.loveLetter !== false;
  merged.features.voiceNotes = raw?.features?.voiceNotes === true;
  merged.voiceNotes = normalizeVoiceNotesConfig({
    ...(raw?.voiceNotes || {}),
    enabled: Boolean(merged.features.voiceNotes && raw?.voiceNotes?.enabled === true),
  });
  merged.relationship = normalizeRelationshipConfig(raw?.relationship);
  merged.defaultLanguage = normalizeLanguage(raw?.defaultLanguage);
  merged.home.showTimerAllTabs = raw?.home?.showTimerAllTabs !== false;
  merged.home.timerEyebrow = typeof raw?.home?.timerEyebrow === "string"
    ? raw.home.timerEyebrow.slice(0, 80)
    : demoWebsite.home.timerEyebrow;
  merged.home.timerPrefix = typeof raw?.home?.timerPrefix === "string"
    ? raw.home.timerPrefix.slice(0, 80)
    : demoWebsite.home.timerPrefix;
  merged.memories.photoMode = normalizePhotoModeConfig(raw?.memories?.photoMode);
  merged.nature = normalizeNatureConfig(raw?.nature);
  merged.metadata = {
    createdAt: merged.metadata?.createdAt || new Date().toISOString(),
    updatedAt: merged.metadata?.updatedAt || new Date().toISOString(),
    schemaVersion: 2,
  };

  return merged;
}

/**
 * Validates an imported JSON website configuration object.
 */
export function validateImportedConfig(raw) {
  const errors = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, errors: ["File does not contain a valid website JSON object."], config: null };
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    errors.push("Missing required field: title.");
  }
  if (raw.tabs !== undefined && !Array.isArray(raw.tabs)) {
    errors.push("Invalid field: tabs must be an array.");
  }
  if (raw.story?.entries !== undefined && !Array.isArray(raw.story.entries)) {
    errors.push("Invalid field: story.entries must be an array.");
  }
  if (raw.memories?.items !== undefined && !Array.isArray(raw.memories.items)) {
    errors.push("Invalid field: memories.items must be an array.");
  }
  if (raw.playlist?.tracks !== undefined && !Array.isArray(raw.playlist.tracks)) {
    errors.push("Invalid field: playlist.tracks must be an array.");
  }
  if (raw.specialDates !== undefined && !Array.isArray(raw.specialDates)) {
    errors.push("Invalid field: specialDates must be an array.");
  }
  if (errors.length) {
    return { valid: false, errors, config: null };
  }
  return { valid: true, errors: [], config: normalizeWebsiteConfig(raw) };
}
