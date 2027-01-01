/**
 * Nature Theme — Flora Bloom
 * - Botanical Atlas with 6 species, interactive petals & real plant facts (NO romantic wording!)
 * - Hold-to-Water Growth Game: hold mouse/touch or Space/Enter to water; different % grows different flowers or fruits!
 * - Atmospheric sky toggle, breeze toggle, sunlight slider, animated butterfly & pollen, discovery shelf.
 * - Full English / Hindi localization.
 */
import { getLanguage } from "./i18n.js";
import { playSoftChime, isSfxMuted, setSfxMuted } from "./sfx.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const floraStates = new Map();
const DISCOVERY_KEY = "olw:nature-flora-discovered";

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => node.append(c));
  return node;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => {
    if (c == null) return;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

function readDiscovered() {
  try {
    const raw = JSON.parse(localStorage.getItem(DISCOVERY_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveDiscovered(set) {
  try {
    localStorage.setItem(DISCOVERY_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage unavailability
  }
}

export const BOTANICAL_SPECIES = [
  {
    id: "lotus",
    icon: "🪷",
    petals: 10,
    colors: { outer: "#f5ccd5", mid: "#d97a96", center: "#f0d379", stem: "#4c7a57" },
    en: {
      name: "Sacred Lotus",
      scientific: "Nelumbo nucifera",
      family: "Nelumbonaceae",
      habitat: "Still ponds & wetlands",
      season: "Summer – Monsoon",
      pollinator: "Beetles & bees",
      facts: [
        "Lotus petals repel mud and water through microscopic wax bumps—known as the Lotus Effect.",
        "A lotus blossom can warm itself by thermogenesis, keeping its center near 30–35°C.",
        "Ancient lotus seeds have been successfully sprouted after lying dormant for over 1,000 years.",
        "Its floating broad leaves shelter tadpoles, dragonflies, and tiny freshwater insects.",
        "Every sunrise, lotus petals open fresh and close back up gently before dusk.",
      ],
    },
    hi: {
      name: "कमल",
      scientific: "Nelumbo nucifera",
      family: "Nelumbonaceae",
      habitat: "शांत तालाब और आर्द्रभूमि",
      season: "गर्मी – मानसून",
      pollinator: "भौंरे और मधुमक्खियाँ",
      facts: [
        "कमल की पत्तियों पर सूक्ष्म मोमी उभार होते हैं जिनसे पानी और कीचड़ तुरंत फिसल जाते हैं।",
        "खिलते समय कमल अपने केंद्र को हल्की गर्मी देकर 30–35°C के आसपास बनाए रखता है।",
        "सदियों तक सूखे पड़े पुराने कमल के बीज भी सही नमी मिलने पर अंकुरित हो सकते हैं।",
        "इसकी चौड़ी पत्तियाँ तालाब में मछलियों और छोटे जीवों को छाँव व सुरक्षा देती हैं।",
        "सूरज की पहली किरण के साथ यह खिलता है और शाम होते-होते धीरे से सिमट जाता है।",
      ],
    },
  },
  {
    id: "sunflower",
    icon: "🌻",
    petals: 12,
    colors: { outer: "#f7cd6b", mid: "#e09c2b", center: "#4e2d14", stem: "#517546" },
    en: {
      name: "Golden Sunflower",
      scientific: "Helianthus annuus",
      family: "Asteraceae",
      habitat: "Open sunlit meadows",
      season: "Late Summer",
      pollinator: "Bumblebees & finches",
      facts: [
        "Young sunflowers track the sun from east to west each day—a rhythm called heliotropism.",
        "One sunflower head actually holds up to 1,000–2,000 tiny florets arranged in Fibonacci spirals.",
        "Sunflowers absorb heavy metals from soil, helping heal polluted ground naturally.",
        "Once mature, they face east to warm up quickly for early morning bees.",
        "Their rich seeds sustain songbirds, squirrels, and ecosystems all through autumn.",
      ],
    },
    hi: {
      name: "सूरजमुखी",
      scientific: "Helianthus annuus",
      family: "Asteraceae",
      habitat: "धूप से भरे खुले मैदान",
      season: "देर गर्मी – पतझड़",
      pollinator: "मधुमक्खियाँ और पक्षी",
      facts: [
        "युवा सूरजमुखी दिन भर पूर्व से पश्चिम की ओर सूरज की दिशा में घूमते हैं।",
        "एक बड़ा फूल असल में हज़ारों नन्हे फूलों का समूह होता है जो गणितीय सर्पिल क्रम में सजे होते हैं।",
        "सूरजमुखी की जड़ें मिट्टी से हानिकारक तत्व सोखकर ज़मीन को साफ़ करने में मदद करती हैं।",
        "पूरी तरह खिलने के बाद यह पूर्व दिशा की ओर मुड़कर सुबह की धूप समेटता है।",
        "इसके बीज सर्दियों से पहले पक्षियों और गिलहरियों के लिए महत्वपूर्ण भोजन बनते हैं।",
      ],
    },
  },
  {
    id: "cherry",
    icon: "🌸",
    petals: 5,
    colors: { outer: "#ffe1ea", mid: "#f2a4ba", center: "#d45c7d", stem: "#5c4d44" },
    en: {
      name: "Himalayan Cherry",
      scientific: "Prunus cerasoides",
      family: "Rosaceae",
      habitat: "Cool Himalayan foothills",
      season: "Autumn – Early Spring",
      pollinator: "Hill bees & sunbirds",
      facts: [
        "Himalayan wild cherry blooms paint mountain slopes pink during crisp autumn months.",
        "Each blossom lasts only a week or two, enriching forest soil as petals drift down.",
        "Sunbirds and Himalayan bees rely heavily on its nectar when few other flowers bloom.",
        "Its bark peels in thin horizontal strips to breathe efficiently in cool mountain air.",
        "Falling petals become organic mulch that locks moisture around young saplings.",
      ],
    },
    hi: {
      name: "हिमालयी चेरी (पद्म)",
      scientific: "Prunus cerasoides",
      family: "Rosaceae",
      habitat: "ठंडी हिमालयी पहाड़ियाँ",
      season: "शरद – शुरुआती वसंत",
      pollinator: "पहाड़ी मधुमक्खियाँ और पक्षी",
      facts: [
        "शरद ऋतु में हिमालयी चेरी के गुलाबी फूल पहाड़ों की ढलानों को रँग देते हैं।",
        "हर फूल कुछ ही दिनों तक खिलता है और झरकर जंगल की मिट्टी को उपजाऊ बनाता है।",
        "जब पहाड़ों पर कम फूल खिलते हैं, तब इसके पराग से पक्षियों और मधुमक्खियों को भोजन मिलता है।",
        "इसकी पतली धारीदार छाल ठंडी पहाड़ी हवा में पेड़ को साँस लेने में मदद करती है।",
        "ज़मीन पर गिरी पंखुड़ियाँ नमी रोककर नन्हे पौधों की रक्षा करती हैं।",
      ],
    },
  },
  {
    id: "lavender",
    icon: "💜",
    petals: 8,
    colors: { outer: "#d7c5f4", mid: "#8f6ec2", center: "#f4d08c", stem: "#527564" },
    en: {
      name: "Mountain Lavender",
      scientific: "Lavandula angustifolia",
      family: "Lamiaceae",
      habitat: "Dry sunny hillsides",
      season: "Spring – Summer",
      pollinator: "Honeybees & butterflies",
      facts: [
        "Lavender releases aromatic oils that deter harmful pests while welcoming pollinators.",
        "Its silvery-green leaves reflect harsh sunlight, reducing water loss on rocky slopes.",
        "A single lavender bush can survive on surprisingly little rain once rooted deeply.",
        "Its nectar makes fragrant honey prized by wild bee colonies.",
        "Ancient travelers carried dried sprigs to calm restless minds on long journeys.",
      ],
    },
    hi: {
      name: "लैवेंडर",
      scientific: "Lavandula angustifolia",
      family: "Lamiaceae",
      habitat: "धूप वाली पहाड़ी ढलानें",
      season: "वसंत – गर्मी",
      pollinator: "मधुमक्खियाँ और तितलियाँ",
      facts: [
        "लैवेंडर की सुगंधित तेल ग्रंथियाँ कीटों को दूर रखती हैं और परागणकों को बुलाती हैं।",
        "इसकी हल्की चाँदी-सी हरी पत्तियाँ तेज़ धूप को लौटाकर पानी की बचत करती हैं।",
        "गहरी जड़ें जमने के बाद यह बहुत कम बारिश में भी पथरीली पहाड़ियों पर जीवित रहता है।",
        "इसके रस से मधुमक्खियाँ सुगंधित और पौष्टिक शहद बनाती हैं।",
        "पुराने यात्री लंबे सफ़र में सुकून के लिए सूखे लैवेंडर साथ रखा करते थे।",
      ],
    },
  },
  {
    id: "orchid",
    icon: "🌺",
    petals: 6,
    colors: { outer: "#f8c9b8", mid: "#d65d68", center: "#f7de8b", stem: "#3f6e52" },
    en: {
      name: "Wild Forest Orchid",
      scientific: "Orchidaceae",
      family: "Orchidaceae",
      habitat: "Misty forest canopies",
      season: "Monsoon",
      pollinator: "Moths & forest bees",
      facts: [
        "Many wild orchids grow harmlessly on tree bark, sipping mist and rainwater through spongy roots.",
        "There are over 25,000 natural orchid species—one of Earth's largest flowering families.",
        "Microscopic orchid seeds rely on friendly forest fungi to sprout and survive.",
        "Their intricate shapes guide specific pollinators gently toward pollen grains.",
        "Healthy wild orchids are a living sign of clean air and thriving woodland habitats.",
      ],
    },
    hi: {
      name: "जंगली ऑर्किड",
      scientific: "Orchidaceae",
      family: "Orchidaceae",
      habitat: "धुंधले जंगलों के ऊँचे पेड़",
      season: "मानसून",
      pollinator: "पतंगे और वन मधुमक्खियाँ",
      facts: [
        "कई जंगली ऑर्किड पेड़ों की छाल पर उगकर हवा और बारिश से नमी सोखते हैं।",
        "दुनिया में ऑर्किड की 25,000 से ज़्यादा प्राकृतिक प्रजातियाँ पाई जाती हैं।",
        "इनके सूक्ष्म बीजों को अंकुरित होने के लिए जंगल की मित्र फफूँद की ज़रूरत होती है।",
        "हर फूल की अनोखी बनावट ख़ास परागणक जीव को सही दिशा में मार्गदर्शन देती है।",
        "जंगली ऑर्किड की मौजूदगी साफ़ हवा और स्वस्थ वन का संकेत मानी जाती है।",
      ],
    },
  },
  {
    id: "banyan",
    icon: "🌿",
    petals: 7,
    colors: { outer: "#a8d89c", mid: "#4f8a57", center: "#e8c878", stem: "#5a4636" },
    en: {
      name: "Banyan Canopy",
      scientific: "Ficus benghalensis",
      family: "Moraceae",
      habitat: "Tropical plains & groves",
      season: "Evergreen year-round",
      pollinator: "Fig wasps & fruit bats",
      facts: [
        "A single banyan tree can spread aerial roots that thicken into trunks covering acres.",
        "Its tiny fig fruits feed hornbills, bats, squirrels, and monkeys in every season.",
        "Beneath a mature banyan, temperatures drop several degrees cooler on hot afternoons.",
        "Banyan canopies produce dense oxygen and catch monsoon dust cleanly on glossy leaves.",
        "Many ecosystems treat a single old banyan as an entire living neighborhood.",
      ],
    },
    hi: {
      name: "बरगद",
      scientific: "Ficus benghalensis",
      family: "Moraceae",
      habitat: "मैदानी इलाके और उपवन",
      season: "सदाबहार (पूरे साल)",
      pollinator: "अंजीर के कीट और पक्षी",
      facts: [
        "बरगद की हवाई जड़ें नीचे उतरकर नए तने बन जाती हैं और पूरा वृक्ष कई एकड़ में फैल सकता है।",
        "इसके फल हर मौसम में पक्षियों, गिलहरियों और छोटे वन्य जीवों का पेट भरते हैं।",
        "तेज़ गर्मी में बरगद की गहरी छाँव के नीचे तापमान कई डिग्री कम रहता है।",
        "इसकी चमकदार पत्तियाँ हवा की धूल रोककर ताज़ी ऑक्सीजन छोड़ती हैं।",
        "एक पुराना बरगद सैकड़ों जीवों के लिए पूरा आशियाना होता है।",
      ],
    },
  },
];

export const WATERING_TIERS = [
  {
    id: "cactus",
    min: 1,
    max: 20,
    icon: "🌵",
    kind: "flower",
    en: {
      name: "Desert Cactus Blossom",
      range: "1–20%",
      fact: "Light watering suits desert succulents—they store every precious drop inside thick stems.",
      badge: "Dry Bloom",
    },
    hi: {
      name: "रेगिस्तानी कैक्टस पुष्प",
      range: "1–20%",
      fact: "कम पानी रेगिस्तानी पौधों के लिए काफी है—वे हर बूँद अपने तने में सहेजकर रखते हैं।",
      badge: "शुष्क फूल",
    },
  },
  {
    id: "chamomile",
    min: 21,
    max: 40,
    icon: "🌼",
    kind: "flower",
    en: {
      name: "Wild Chamomile Daisy",
      range: "21–40%",
      fact: "Gentle moisture awakens meadow daisies whose calming aroma welcomes tiny bees.",
      badge: "Meadow Flower",
    },
    hi: {
      name: "जंगली कैमोमाइल फूल",
      range: "21–40%",
      fact: "हल्की नमी से मैदानों के ये नन्हे फूल खिल उठते हैं और मधुमक्खियों को आकर्षित करते हैं।",
      badge: "मैदानी फूल",
    },
  },
  {
    id: "sunflower",
    min: 41,
    max: 60,
    icon: "🌻",
    kind: "flower",
    en: {
      name: "Golden Sunflower",
      range: "41–60%",
      fact: "Balanced watering lets tall sunflowers rise quickly and turn boldly toward daylight.",
      badge: "Sun Flower",
    },
    hi: {
      name: "सुनहरा सूरजमुखी",
      range: "41–60%",
      fact: "संतुलित पानी से सूरजमुखी तेज़ी से बढ़कर सूरज की ओर अपना मुख कर लेता है।",
      badge: "सूर्य पुष्प",
    },
  },
  {
    id: "strawberry",
    min: 61,
    max: 80,
    icon: "🍓",
    kind: "fruit",
    en: {
      name: "Sweet Mountain Strawberry",
      range: "61–80%",
      fact: "Rich damp soil ripens juicy berries—each strawberry wears about 200 tiny seeds on its skin!",
      badge: "Ripe Fruit!",
    },
    hi: {
      name: "मीठी पहाड़ी स्ट्रॉबेरी",
      range: "61–80%",
      fact: "अच्छी नमी से रसीला फल पकता है—एक स्ट्रॉबेरी के बाहर ही लगभग 200 नन्हे बीज होते हैं!",
      badge: "रसीला फल!",
    },
  },
  {
    id: "lotus",
    min: 81,
    max: 100,
    icon: "🪷",
    kind: "flower",
    en: {
      name: "Radiant Sacred Lotus",
      range: "81–100%",
      fact: "Full hydration recreates a calm pond—letting the luminous lotus float and unfurl cleanly.",
      badge: "Pond Wonder!",
    },
    hi: {
      name: "चमकता कमल पुष्प",
      range: "81–100%",
      fact: "भरपूर पानी शांत तालाब का माहौल बनाकर कमल को पूरी शोभा के साथ खिलने देता है।",
      badge: "जल-पुष्प!",
    },
  },
];

function getTierForMoisture(pct) {
  const clamped = Math.max(1, Math.min(100, Math.round(pct)));
  return WATERING_TIERS.find((tier) => clamped >= tier.min && clamped <= tier.max) || WATERING_TIERS[0];
}

function buildBotanicalSvg(species, selectedFactIdx, onSelectPetal) {
  const svg = svgEl("svg", {
    class: "nf-plant-svg is-blooming",
    viewBox: "0 0 260 280",
    role: "img",
    "aria-label": species.en.name,
  });

  // Stem & grounded leaves
  svg.append(
    svgEl("path", {
      d: "M 130 120 Q 124 195 130 262",
      stroke: species.colors.stem,
      "stroke-width": 7,
      "stroke-linecap": "round",
      fill: "none",
    }),
    svgEl("path", {
      d: "M 129 208 Q 92 184 74 202 Q 96 226 129 216 Z",
      fill: species.colors.stem,
      opacity: 0.92,
    }),
    svgEl("path", {
      d: "M 131 190 Q 168 164 188 184 Q 166 208 131 198 Z",
      fill: species.colors.stem,
      opacity: 0.88,
    }),
    svgEl("ellipse", { cx: 130, cy: 264, rx: 46, ry: 8, fill: "rgba(0,0,0,0.28)" }),
  );

  // Interactive layered petals
  const cx = 130;
  const cy = 112;
  const count = species.petals;
  for (let i = 0; i < count; i += 1) {
    const angle = (360 / count) * i;
    const petalPath = species.id === "banyan"
      ? "M 0 0 C -18 -20, -24 -52, 0 -70 C 24 -52, 18 -20, 0 0 Z"
      : species.id === "cherry"
        ? "M 0 0 C -22 -18, -26 -54, -8 -66 L 0 -58 L 8 -66 C 26 -54, 22 -18, 0 0 Z"
        : species.id === "sunflower"
          ? "M 0 0 C -10 -22, -13 -54, 0 -74 C 13 -54, 10 -22, 0 0 Z"
          : "M 0 0 C -19 -20, -20 -52, 0 -68 C 20 -52, 19 -20, 0 0 Z";

    const fill = i % 2 === 0 ? species.colors.outer : species.colors.mid;
    const factIdx = i % species.en.facts.length;
    const g = svgEl("g", {
      transform: `translate(${cx}, ${cy})`,
    });
    const petal = svgEl("path", {
      d: petalPath,
      fill,
      stroke: "rgba(255,255,255,0.45)",
      "stroke-width": 1.2,
      class: `nf-petal-btn${selectedFactIdx === factIdx ? " is-selected" : ""}`,
      tabindex: "0",
      role: "button",
      "aria-label": `Fact ${factIdx + 1}`,
      style: `--petal-rot: ${angle}deg; animation-delay: ${i * 45}ms; transform: rotate(${angle}deg);`,
    });
    petal.addEventListener("click", () => onSelectPetal(factIdx));
    petal.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        onSelectPetal(factIdx);
      }
    });
    g.append(petal);
    svg.append(g);
  }

  // Luminous flower center
  svg.append(
    svgEl("circle", { cx, cy, r: species.id === "sunflower" ? 26 : 18, fill: species.colors.center }),
    svgEl("circle", { cx: cx - 5, cy: cy - 5, r: 5, fill: "rgba(255,255,255,0.32)" }),
  );
  return svg;
}

function buildWaterGameSvg(moisture, resultTier) {
  const svg = svgEl("svg", { class: "nf-game-svg", viewBox: "0 0 320 260", "aria-hidden": "true" });

  // Ground & moisture-responsive soil mound
  const soilDarkness = Math.round(78 - (moisture / 100) * 40);
  svg.append(
    svgEl("rect", { x: 0, y: 204, width: 320, height: 56, rx: 14, fill: `hsl(28, 36%, ${Math.max(18, soilDarkness - 36)}%)` }),
    svgEl("ellipse", { cx: 154, cy: 208, rx: 78, ry: 22, fill: `hsl(26, 40%, ${Math.max(14, soilDarkness - 42)}%)` }),
  );

  // Sprouting / growing plant inside soil
  const stemHeight = Math.min(110, 12 + moisture * 0.98);
  const stemTopY = 200 - stemHeight;
  svg.append(
    svgEl("path", {
      d: `M 154 202 Q ${150 + Math.sin(moisture / 14) * 5} ${202 - stemHeight * 0.5} 154 ${stemTopY}`,
      stroke: "#5ec47a",
      "stroke-width": Math.min(8, 3.5 + moisture * 0.045),
      "stroke-linecap": "round",
      fill: "none",
    }),
  );

  if (moisture >= 12) {
    svg.append(
      svgEl("path", { d: `M 154 ${200 - stemHeight * 0.35} Q 124 ${180 - stemHeight * 0.35} 118 ${196 - stemHeight * 0.35} Q 134 ${208 - stemHeight * 0.35} 154 ${204 - stemHeight * 0.35} Z`, fill: "#48a869" }),
    );
  }
  if (moisture >= 28) {
    svg.append(
      svgEl("path", { d: `M 154 ${200 - stemHeight * 0.52} Q 186 ${178 - stemHeight * 0.52} 192 ${194 - stemHeight * 0.52} Q 176 ${208 - stemHeight * 0.52} 154 ${204 - stemHeight * 0.52} Z`, fill: "#5cc27a" }),
    );
  }

  // Grown flower / fruit icon badge at tip once watered
  if (moisture >= 1) {
    const activeTier = resultTier || getTierForMoisture(moisture);
    const scale = 0.72 + (moisture / 100) * 0.55;
    const haloColor = activeTier.id === "strawberry"
      ? "rgba(255, 118, 134, 0.34)"
      : activeTier.id === "lotus"
        ? "rgba(244, 186, 210, 0.38)"
        : "rgba(247, 214, 118, 0.35)";
    svg.append(
      svgEl("circle", { cx: 154, cy: stemTopY, r: 24 * scale, fill: haloColor }),
    );
    const emoji = svgEl("text", {
      x: 154,
      y: stemTopY + 12,
      "text-anchor": "middle",
      "font-size": String(Math.round(34 * scale)),
    });
    emoji.textContent = activeTier.icon;
    svg.append(emoji);
  } else {
    svg.append(
      svgEl("ellipse", { cx: 154, cy: 198, rx: 10, ry: 7, fill: "#a47a4d" }),
    );
  }

  // Watering Can (animated tilt during hold)
  const can = svgEl("g", { class: "nf-water-can" }, [
    svgEl("path", { d: "M 228 66 L 266 66 L 274 114 L 222 114 Z", fill: "#48a3b8", stroke: "#bdebf5", "stroke-width": 2 }),
    svgEl("path", { d: "M 268 74 Q 294 74 294 94 Q 294 110 272 110", fill: "none", stroke: "#bdebf5", "stroke-width": 4 }),
    svgEl("path", { d: "M 224 88 L 190 70 L 186 78 L 222 98 Z", fill: "#38889c" }),
    svgEl("ellipse", { cx: 185, cy: 73, rx: 5, ry: 9, fill: "#bdebf5" }),
  ]);
  svg.append(can);

  // Shimmering water stream drops
  const stream = svgEl("g", { class: "nf-water-stream" }, [
    svgEl("circle", { class: "nf-drop", cx: 176, cy: 86, r: 4, fill: "#8ae8ff" }),
    svgEl("circle", { class: "nf-drop", cx: 165, cy: 96, r: 3.5, fill: "#bdefff" }),
    svgEl("circle", { class: "nf-drop", cx: 154, cy: 90, r: 4.2, fill: "#69d9f5" }),
    svgEl("circle", { class: "nf-drop", cx: 160, cy: 102, r: 3, fill: "#a6e9ff" }),
  ]);
  svg.append(stream);

  return svg;
}

export function cancelNatureFlora(websiteKey) {
  const st = floraStates.get(websiteKey);
  if (!st) return;
  if (st.waterRaf) cancelAnimationFrame(st.waterRaf);
  st.waterRaf = 0;
  st.isWatering = false;
}

export function initNatureFlora({ websiteKey = "nature", mount, natureConfig = null }) {
  if (!mount) return;
  cancelNatureFlora(websiteKey);

  const customSpecies = Array.isArray(natureConfig?.species) && natureConfig.species.length
    ? natureConfig.species.map((s, idx) => ({
        id: s.id || `custom-plant-${idx + 1}`,
        icon: s.icon || "🌿",
        petals: 8,
        colors: { outer: "#c8ebd2", mid: "#5aa074", center: "#f0d379", stem: "#4c7a57" },
        en: {
          name: s.name,
          scientific: s.scientific || "Custom species",
          family: s.family || "Botanical",
          habitat: s.habitat || "Custom garden",
          season: s.season || "Year-round",
          pollinator: s.pollinator || "Bees & butterflies",
          facts: [s.fact || "A special plant added by this creator."],
        },
        hi: {
          name: s.name,
          scientific: s.scientific || "कस्टम प्रजाति",
          family: s.family || "वनस्पति",
          habitat: s.habitat || "कस्टम उद्यान",
          season: s.season || "पूरे वर्ष",
          pollinator: s.pollinator || "मधुमक्खियाँ और तितलियाँ",
          facts: [s.fact || "क्रिएटर द्वारा जोड़ा गया एक विशेष पौधा।"],
        },
      }))
    : [];
  const activeSpeciesList = [...BOTANICAL_SPECIES, ...customSpecies];
  const activeTiers = WATERING_TIERS.map((tier, idx) => {
    const ov = Array.isArray(natureConfig?.wateringTiers) ? natureConfig.wateringTiers[idx] : null;
    if (!ov || (!ov.name && !ov.fact && !ov.badge)) return tier;
    return {
      ...tier,
      en: {
        ...tier.en,
        name: ov.name || tier.en.name,
        badge: ov.badge || tier.en.badge,
        fact: ov.fact || tier.en.fact,
      },
      hi: {
        ...tier.hi,
        name: ov.name || tier.hi.name,
        badge: ov.badge || tier.hi.badge,
        fact: ov.fact || tier.hi.fact,
      },
    };
  });

  function resolveTier(pct) {
    const clamped = Math.max(1, Math.min(100, Math.round(pct)));
    return activeTiers.find((tier) => clamped >= tier.min && clamped <= tier.max) || activeTiers[0];
  }

  let state = floraStates.get(websiteKey);
  if (!state) {
    state = {
      activeTab: "atlas", // atlas | game
      sky: "night",       // dawn | golden | night
      breeze: "gentle",   // gentle | strong
      sunAngle: 0,
      speciesId: "lotus",
      selectedFactIdx: 0,
      moisture: 0,
      isWatering: false,
      resultTier: null,
      waterRaf: 0,
      lastTick: 0,
      discovered: readDiscovered(),
    };
    floraStates.set(websiteKey, state);
  }

  function render() {
    const isHi = getLanguage() === "hi";
    const loc = isHi ? "hi" : "en";
    const species = activeSpeciesList.find((s) => s.id === state.speciesId) || activeSpeciesList[0];
    const spCopy = species[loc];
    const muted = isSfxMuted();

    const shell = el("div", { className: "nature-flora-shell" });

    // Toolbar: Sky / Breeze / Sound
    const toolbar = el("div", { className: "nature-toolbar" }, [
      el("div", { className: "nature-pill-group", role: "group", "aria-label": isHi ? "आकाश की रोशनी" : "Sky lighting" }, [
        ...[["dawn", isHi ? "सुबह" : "Dawn"], ["golden", isHi ? "सुनहरी" : "Golden"], ["night", isHi ? "रात्रि" : "Twilight"]].map(([id, label]) =>
          el("button", {
            type: "button",
            className: `nature-pill-btn${state.sky === id ? " is-active" : ""}`,
            textContent: label,
            onClick: () => { state.sky = id; render(); },
          }),
        ),
      ]),
      el("div", { className: "nature-pill-group" }, [
        el("button", {
          type: "button",
          className: `nature-pill-btn${state.breeze === "strong" ? " is-active" : ""}`,
          textContent: state.breeze === "strong" ? (isHi ? "तेज़ बयार" : "Breeze: Strong") : (isHi ? "धीमी हवा" : "Breeze: Gentle"),
          onClick: () => { state.breeze = state.breeze === "strong" ? "gentle" : "strong"; render(); },
        }),
        el("button", {
          type: "button",
          className: "nature-pill-btn",
          textContent: muted ? (isHi ? "आवाज़: बंद" : "Sound: Off") : (isHi ? "आवाज़: चालू" : "Sound: On"),
          onClick: () => { setSfxMuted(!isSfxMuted()); render(); },
        }),
      ]),
    ]);

    // Mode Tabs: Botanical Atlas vs Hold-to-Water Game
    const modeTabs = el("div", { className: "nature-mode-tabs", role: "tablist" }, [
      el("button", {
        type: "button",
        role: "tab",
        id: "nf-tab-atlas",
        className: `nature-mode-tab${state.activeTab === "atlas" ? " is-active" : ""}`,
        "aria-selected": String(state.activeTab === "atlas"),
        textContent: isHi ? "वनस्पति जानकारी और फूल" : "Plant Facts & Bloom Atlas",
        onClick: () => { state.activeTab = "atlas"; render(); },
      }),
      el("button", {
        type: "button",
        role: "tab",
        id: "nf-tab-game",
        className: `nature-mode-tab${state.activeTab === "game" ? " is-active" : ""}`,
        "aria-selected": String(state.activeTab === "game"),
        textContent: isHi ? "पानी दें और उगाएँ (खेल)" : "Hold-to-Water Growth Game",
        onClick: () => { state.activeTab = "game"; render(); },
      }),
    ]);

    // Atmospheric scene card with floating pollen & animated butterfly
    const scene = el("div", {
      className: "nf-scene-card",
      "data-sky": state.sky,
      "data-breeze": state.breeze,
      style: `--nf-sun-angle: ${state.sunAngle}deg;`,
    });

    const pollenLayer = el("div", { className: "nf-pollen-layer", "aria-hidden": "true" });
    for (let i = 0; i < 12; i += 1) {
      pollenLayer.append(el("span", {
        className: "nf-pollen",
        style: `left:${(i * 9 + 6) % 94}%; top:${(i * 13 + 12) % 82}%; --dur:${7 + (i % 5) * 1.4}s; --delay:-${i * 0.7}s;`,
      }));
    }
    const butterflySvg = svgEl("svg", { class: "nf-butterfly", viewBox: "0 0 40 30", "aria-hidden": "true" }, [
      svgEl("g", { class: "nf-butterfly-wing" }, [
        svgEl("ellipse", { cx: 12, cy: 12, rx: 10, ry: 8, fill: "#f7d47c", opacity: 0.9 }),
        svgEl("ellipse", { cx: 28, cy: 12, rx: 10, ry: 8, fill: "#f0b45c", opacity: 0.9 }),
      ]),
      svgEl("ellipse", { cx: 20, cy: 15, rx: 2.2, ry: 8, fill: "#2e241b" }),
    ]);
    scene.append(el("div", { className: "nf-sun-glow", "aria-hidden": "true" }), pollenLayer, butterflySvg);

    if (state.activeTab === "atlas") {
      const strip = el("div", { className: "nf-species-strip" },
        activeSpeciesList.map((sp) =>
          el("button", {
            type: "button",
            className: `nature-pill-btn${sp.id === state.speciesId ? " is-active" : ""}`,
            textContent: `${sp.icon} ${sp[loc].name}`,
            onClick: () => {
              state.speciesId = sp.id;
              state.selectedFactIdx = 0;
              playSoftChime();
              render();
            },
          }),
        ),
      );

      const svgStage = el("div", { className: "nf-svg-stage" }, [
        buildBotanicalSvg(species, state.selectedFactIdx, (idx) => {
          state.selectedFactIdx = idx;
          playSoftChime();
          render();
        }),
      ]);

      const factCard = el("div", { className: "nf-fact-card" }, [
        el("p", { className: "nf-fact-eyebrow", textContent: isHi ? "वनस्पति अध्ययन · पंखुड़ी पर टैप करें" : "Botanical Study · Tap any petal" }),
        el("h2", { className: "nf-fact-title", textContent: `${species.icon} ${spCopy.name}` }),
        el("p", { className: "nf-scientific", textContent: spCopy.scientific }),
        el("div", { className: "nf-meta-grid" }, [
          el("div", { className: "nf-meta-chip" }, [el("small", { textContent: isHi ? "आवास" : "Habitat" }), el("strong", { textContent: spCopy.habitat })]),
          el("div", { className: "nf-meta-chip" }, [el("small", { textContent: isHi ? "खिलने का मौसम" : "Bloom Season" }), el("strong", { textContent: spCopy.season })]),
          el("div", { className: "nf-meta-chip" }, [el("small", { textContent: isHi ? "परागणक" : "Pollinators" }), el("strong", { textContent: spCopy.pollinator })]),
          el("div", { className: "nf-meta-chip" }, [el("small", { textContent: isHi ? "कुल" : "Family" }), el("strong", { textContent: spCopy.family })]),
        ]),
        el("div", { className: "nf-petal-fact-box" }, [
          el("small", { textContent: isHi ? `रोचक तथ्य ${state.selectedFactIdx + 1} / ${spCopy.facts.length}` : `Plant Fact ${state.selectedFactIdx + 1} / ${spCopy.facts.length}` }),
          el("p", { textContent: spCopy.facts[state.selectedFactIdx] || spCopy.facts[0] }),
        ]),
        el("label", { className: "nf-sun-row" }, [
          el("span", { textContent: isHi ? "सूरज की रोशनी" : "Sunlight angle" }),
          el("input", {
            type: "range",
            min: "-45",
            max: "45",
            value: String(state.sunAngle),
            onInput: (ev) => {
              state.sunAngle = Number(ev.target.value) || 0;
              scene.style.setProperty("--nf-sun-angle", `${state.sunAngle}deg`);
            },
          }),
        ]),
        el("div", { className: "nf-fact-actions" }, [
          el("button", {
            type: "button",
            className: "nature-pill-btn is-active",
            textContent: isHi ? "अगला तथ्य देखें" : "Next plant fact",
            onClick: () => {
              state.selectedFactIdx = (state.selectedFactIdx + 1) % spCopy.facts.length;
              playSoftChime();
              render();
            },
          }),
          el("button", {
            type: "button",
            className: "nature-pill-btn",
            textContent: isHi ? "फिर से खिलते देखें" : "Replay bloom",
            onClick: () => render(),
          }),
        ]),
      ]);

      scene.append(strip, el("div", { className: "nf-atlas-grid" }, [svgStage, factCard]));
    } else {
      // HOLD-TO-WATER GROWTH GAME
      const currentTier = state.moisture >= 1 ? resolveTier(state.moisture) : null;
      const gameStage = el("div", { className: `nf-game-stage${state.isWatering ? " is-watering" : ""}`, id: "nf-game-stage" });
      const svgHolder = el("div", {}, [buildWaterGameSvg(state.moisture, state.resultTier)]);
      gameStage.append(svgHolder);

      const pctLabel = el("span", { className: "nf-meter-pct", id: "nf-water-pct", textContent: `${Math.round(state.moisture)}%` });
      const fillEl = el("div", { className: "nf-meter-fill", id: "nf-water-fill", style: `width: ${state.moisture}%;` });
      const markerEls = activeTiers.map((tier) =>
        el("span", {
          className: currentTier?.id === tier.id ? "is-current" : "",
          "data-tier": tier.id,
          textContent: `${tier.icon} ${tier[loc].range}`,
        }),
      );

      const stopWatering = () => {
        if (!state.isWatering) return;
        state.isWatering = false;
        if (state.waterRaf) cancelAnimationFrame(state.waterRaf);
        state.waterRaf = 0;
        if (state.moisture >= 1) {
          state.resultTier = resolveTier(state.moisture);
          state.discovered.add(state.resultTier.id);
          saveDiscovered(state.discovered);
          playSoftChime();
        }
        render();
      };

      const startWatering = () => {
        if (state.isWatering) return;
        if (state.resultTier) {
          state.resultTier = null;
          state.moisture = 0;
        }
        state.isWatering = true;
        state.lastTick = performance.now();
        gameStage.classList.add("is-watering");
        waterBtn.classList.add("is-holding");
        const step = (now) => {
          if (!state.isWatering) return;
          const dt = Math.min(80, now - state.lastTick);
          state.lastTick = now;
          state.moisture = Math.min(100, state.moisture + dt * 0.032);
          pctLabel.textContent = `${Math.round(state.moisture)}%`;
          fillEl.style.width = `${state.moisture}%`;
          const liveTier = resolveTier(state.moisture);
          markerEls.forEach((m) => m.classList.toggle("is-current", m.dataset.tier === liveTier.id));
          svgHolder.replaceChildren(buildWaterGameSvg(state.moisture, null));
          if (state.moisture >= 100) {
            stopWatering();
            return;
          }
          state.waterRaf = requestAnimationFrame(step);
        };
        state.waterRaf = requestAnimationFrame(step);
      };

      const waterBtn = el("button", {
        type: "button",
        id: "nf-water-btn",
        className: `nf-water-btn${state.isWatering ? " is-holding" : ""}`,
        textContent: isHi ? "💧 पानी देने के लिए दबाए रखें" : "💧 Hold to Water",
      });
      waterBtn.addEventListener("pointerdown", (ev) => { ev.preventDefault(); startWatering(); });
      waterBtn.addEventListener("pointerup", stopWatering);
      waterBtn.addEventListener("pointerleave", stopWatering);
      waterBtn.addEventListener("pointercancel", stopWatering);
      waterBtn.addEventListener("keydown", (ev) => {
        if ((ev.key === " " || ev.key === "Enter") && !ev.repeat) {
          ev.preventDefault();
          startWatering();
        }
      });
      waterBtn.addEventListener("keyup", (ev) => {
        if (ev.key === " " || ev.key === "Enter") {
          ev.preventDefault();
          stopWatering();
        }
      });

      const resetBtn = el("button", {
        type: "button",
        className: "nature-pill-btn",
        textContent: isHi ? "🌱 नया बीज बोएँ" : "🌱 Plant new seed",
        onClick: () => {
          cancelNatureFlora(websiteKey);
          state.moisture = 0;
          state.resultTier = null;
          render();
        },
      });

      const meterPanel = el("div", { className: "nf-meter-panel" }, [
        el("div", { className: "nf-meter-head" }, [
          el("strong", { textContent: isHi ? "मिट्टी की नमी (अलग % पर अलग फूल या फल)" : "Soil Moisture (Each % grows a different flower or fruit)" }),
          pctLabel,
        ]),
        el("div", { className: "nf-meter-bar" }, [fillEl]),
        el("div", { className: "nf-tier-markers" }, markerEls),
        el("div", { className: "nf-game-controls" }, [waterBtn, resetBtn]),
        state.resultTier
          ? el("div", { className: "nf-result-card", id: "nf-game-result" }, [
              el("strong", { textContent: `${state.resultTier.icon} ${state.resultTier[loc].name} (${Math.round(state.moisture)}% · ${state.resultTier[loc].badge})` }),
              el("p", { textContent: state.resultTier[loc].fact }),
            ])
          : null,
        el("div", { className: "nf-shelf" }, [
          el("div", { className: "nf-shelf-head" }, [
            el("span", { textContent: isHi ? "आपका वनस्पति संग्रह" : "Botanical Discovery Shelf" }),
            el("strong", { textContent: `${state.discovered.size} / ${WATERING_TIERS.length}` }),
          ]),
          el("div", { className: "nf-shelf-grid" },
            activeTiers.map((tier) => {
              const found = state.discovered.has(tier.id);
              return el("div", { className: `nf-shelf-slot${found ? " is-found" : ""}` }, [
                el("span", { className: "nf-slot-icon", textContent: found ? tier.icon : "?" }),
                el("span", { textContent: found ? tier[loc].name : tier[loc].range }),
              ]);
            }),
          ),
        ]),
      ]);

      scene.append(el("div", { className: "nf-game-wrap" }, [gameStage, meterPanel]));
    }

    shell.append(toolbar, modeTabs, scene);
    mount.replaceChildren(shell);
  }

  render();
}
