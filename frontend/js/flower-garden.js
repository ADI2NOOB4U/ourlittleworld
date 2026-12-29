import { LOVE_LANGUAGES_50, demoWebsite } from "../data/content.js";
import { playSoftChime, setSfxMuted, isSfxMuted } from "./sfx.js";
import { t } from "./i18n.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const gardenStates = new Map();

const PALETTES = {
  crimson: {
    inner: "#6e1328",
    mid: "#c43454",
    outer: "#eb8fa2",
    rim: "#ffd6df",
    stem: "#5d7a58",
    leaf: "#4c6b4a",
    center: "#e8c4a2",
    glow: "rgba(214, 69, 96, 0.34)",
    lightTextOnPetal: true,
  },
  blush: {
    inner: "#9c475a",
    mid: "#d98899",
    outer: "#f5ccd5",
    rim: "#fff3f6",
    stem: "#647f5d",
    leaf: "#516e4c",
    center: "#f0d3a8",
    glow: "rgba(217, 154, 168, 0.32)",
    lightTextOnPetal: false,
  },
  gold: {
    inner: "#7a4414",
    mid: "#d68d28",
    outer: "#f7cd6b",
    rim: "#fff1c2",
    stem: "#5e784b",
    leaf: "#4a633b",
    center: "#4e2812",
    glow: "rgba(232, 196, 162, 0.34)",
    lightTextOnPetal: false,
  },
  lavender: {
    inner: "#4c326e",
    mid: "#9374bf",
    outer: "#d6c5f2",
    rim: "#f2ecff",
    stem: "#546e63",
    leaf: "#435952",
    center: "#f4a7b9",
    glow: "rgba(200, 182, 255, 0.32)",
    lightTextOnPetal: true,
  },
};

function resolvePalette(paletteKey, flowerId) {
  if (paletteKey && PALETTES[paletteKey]) return PALETTES[paletteKey];
  // Theme-adaptive defaults
  const activeTheme = document.documentElement.dataset.theme || "deep-wine";
  if (flowerId === "sunflower") return PALETTES.gold;
  if (flowerId === "cherry" || flowerId === "lotus") return PALETTES.blush;
  if (activeTheme === "midnight-navy") return PALETTES.lavender;
  if (activeTheme === "warm-cream") return PALETTES.blush;
  return PALETTES.crimson;
}

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => node.append(c));
  return node;
}

/**
 * Generates an organic, species-authentic curved botanical petal path
 * centered locally at (0, 0) pointing upward (-Y), plus a readable curved
 * text arc tucked cleanly inside the wider upper blade.
 */
function buildPetalGeometry(flowerId, length, width, seed) {
  const skew = ((seed % 7) - 3) * 1.5;
  let d;

  if (flowerId === "cherry") {
    const wMid = width * 0.94;
    const wTop = width * 0.92;
    const notch = length * 0.14;
    d = [
      `M 0 0`,
      `C ${-wMid * 0.56 + skew} ${-length * 0.32}, ${-wTop + skew} ${-length * 0.78}, ${-wTop * 0.28 + skew * 0.4} ${-length}`,
      `Q ${skew * 0.3} ${-length + notch}, ${wTop * 0.28 + skew * 0.4} ${-length}`,
      `C ${wTop + skew} ${-length * 0.78}, ${wMid * 0.56 + skew} ${-length * 0.32}, 0 0`,
      `Z`,
    ].join(" ");
  } else if (flowerId === "lotus") {
    const wMid = width * 0.88;
    d = [
      `M 0 0`,
      `C ${-wMid * 0.78 + skew} ${-length * 0.36}, ${-wMid * 0.52 + skew} ${-length * 0.74}, ${skew * 0.3} ${-length}`,
      `C ${wMid * 0.52 + skew} ${-length * 0.74}, ${wMid * 0.78 + skew} ${-length * 0.36}, 0 0`,
      `Z`,
    ].join(" ");
  } else if (flowerId === "sunflower") {
    const wMid = width * 0.58;
    const wTop = width * 0.42;
    d = [
      `M 0 0`,
      `C ${-wMid + skew * 0.6} ${-length * 0.35}, ${-wTop + skew} ${-length * 0.78}, ${skew * 0.5} ${-length}`,
      `C ${wTop + skew} ${-length * 0.78}, ${wMid + skew * 0.6} ${-length * 0.35}, 0 0`,
      `Z`,
    ].join(" ");
  } else if (flowerId === "tulip") {
    const wMid = width * 1.04;
    const wTop = width * 0.86;
    d = [
      `M 0 0`,
      `C ${-wMid * 0.82 + skew} ${-length * 0.28}, ${-wTop + skew} ${-length * 0.82}, ${skew * 0.3} ${-length}`,
      `C ${wTop + skew} ${-length * 0.82}, ${wMid * 0.82 + skew} ${-length * 0.28}, 0 0`,
      `Z`,
    ].join(" ");
  } else {
    const wMid = width * 0.98;
    const wTop = width * 0.94;
    d = [
      `M 0 0`,
      `C ${-wMid * 0.74 + skew} ${-length * 0.26}, ${-wTop + skew} ${-length * 0.74}, ${-wTop * 0.32 + skew * 0.4} ${-length * 0.98}`,
      `Q ${skew * 0.4} ${-length * 1.04}, ${wTop * 0.32 + skew * 0.4} ${-length * 0.98}`,
      `C ${wTop + skew} ${-length * 0.74}, ${wMid * 0.74 + skew} ${-length * 0.26}, 0 0`,
      `Z`,
    ].join(" ");
  }

  const arcY = -length * 0.7;
  const arcHalf = Math.max(15, width * (flowerId === "sunflower" ? 0.56 : 0.72));
  const arcControlY = -length * 0.84;
  return { d, arcLeft: -arcHalf + skew * 0.4, arcRight: arcHalf + skew * 0.4, arcY, arcControlY };
}

function rotatePoint(x, y, cx, cy, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: cx + x * cos - y * sin,
    y: cy + x * sin + y * cos,
  };
}

function buildWorldArcPath(geom, cx, cy, angleDeg) {
  // Keep text right-side-up on bottom-facing petals (angles between 95 and 265 deg).
  const norm = ((angleDeg % 360) + 360) % 360;
  const flip = norm > 95 && norm < 265;
  const pStart = rotatePoint(flip ? geom.arcRight : geom.arcLeft, geom.arcY, cx, cy, angleDeg);
  const pCtrl = rotatePoint(0, geom.arcControlY, cx, cy, angleDeg);
  const pEnd = rotatePoint(flip ? geom.arcLeft : geom.arcRight, geom.arcY, cx, cy, angleDeg);
  return `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} Q ${pCtrl.x.toFixed(1)} ${pCtrl.y.toFixed(1)} ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`;
}

function createBotanicalSvg(flowerId, flowerLabel, palette, showLanguages, onPetalSelect) {
  const cx = 230;
  const cy = 196;
  const uid = `fg-${Math.random().toString(36).slice(2, 7)}`;

  const svg = svgEl("svg", {
    class: `botanical-svg ${palette.lightTextOnPetal ? "is-rich-petal" : "is-soft-petal"}`,
    viewBox: "0 0 460 500",
    role: "group",
    "aria-label": t("games.flowerGarden.aria", { flower: flowerLabel }),
  });

  // Defs: gradients, soft petal shadow, ambient glow
  const defs = svgEl("defs");

  const petalGrad = svgEl("radialGradient", { id: `${uid}-petal`, cx: "50%", cy: "82%", r: "78%" }, [
    svgEl("stop", { offset: "0%", "stop-color": palette.inner }),
    svgEl("stop", { offset: "54%", "stop-color": palette.mid }),
    svgEl("stop", { offset: "90%", "stop-color": palette.outer }),
    svgEl("stop", { offset: "100%", "stop-color": palette.rim, "stop-opacity": "0.92" }),
  ]);

  const outerPetalGrad = svgEl("radialGradient", { id: `${uid}-outer`, cx: "50%", cy: "85%", r: "80%" }, [
    svgEl("stop", { offset: "0%", "stop-color": palette.inner }),
    svgEl("stop", { offset: "65%", "stop-color": palette.mid }),
    svgEl("stop", { offset: "100%", "stop-color": palette.outer, "stop-opacity": "0.88" }),
  ]);

  const leafGrad = svgEl("linearGradient", { id: `${uid}-leaf`, x1: "0%", y1: "100%", x2: "100%", y2: "0%" }, [
    svgEl("stop", { offset: "0%", "stop-color": palette.leaf }),
    svgEl("stop", { offset: "100%", "stop-color": palette.stem }),
  ]);

  const haloGrad = svgEl("radialGradient", { id: `${uid}-halo`, cx: "50%", cy: "50%", r: "50%" }, [
    svgEl("stop", { offset: "0%", "stop-color": palette.glow }),
    svgEl("stop", { offset: "100%", "stop-color": "transparent" }),
  ]);

  defs.append(petalGrad, outerPetalGrad, leafGrad, haloGrad);
  svg.append(defs);

  // Stage 1: Atmospheric glow & seed base
  const glow = svgEl("circle", { class: "fg-halo", cx, cy: 204, r: 185, fill: `url(#${uid}-halo)` });
  const seedGlow = svgEl("circle", { class: "fg-seed-glow", cx, cy: 464, r: 18, fill: `url(#${uid}-halo)` });
  const seed = svgEl("ellipse", { class: "fg-seed", cx, cy: 464, rx: 5.5, ry: 8, fill: palette.center });
  svg.append(glow, seedGlow, seed);

  // Stage 2: Curved stem + veined botanical leaves
  const stemGroup = svgEl("g", { class: "fg-stem-group" });
  const stemPath = svgEl("path", {
    class: "fg-stem-path",
    d: "M 230 464 C 210 398, 250 322, 230 236",
    fill: "none",
    stroke: palette.stem,
    "stroke-width": "5.8",
    "stroke-linecap": "round",
  });

  // Left veined leaf
  const leafLeft = svgEl("g", { class: "fg-leaf fg-leaf-left" }, [
    svgEl("path", {
      d: "M 225 366 C 188 358, 150 334, 132 308 C 164 302, 202 324, 225 366 Z",
      fill: `url(#${uid}-leaf)`,
      stroke: palette.rim,
      "stroke-opacity": "0.24",
      "stroke-width": "0.9",
    }),
    svgEl("path", {
      class: "fg-vein",
      d: "M 223 364 Q 182 342 138 311 M 200 349 L 190 327 M 182 339 L 170 319 M 194 346 L 174 347 M 172 333 L 154 333",
      fill: "none",
      stroke: palette.rim,
      "stroke-opacity": "0.45",
      "stroke-width": "0.9",
      "stroke-linecap": "round",
    }),
  ]);

  // Right veined leaf (balanced opposite left leaf)
  const leafRight = svgEl("g", { class: "fg-leaf fg-leaf-right" }, [
    svgEl("path", {
      d: "M 235 348 C 272 340, 314 316, 336 290 C 300 284, 260 306, 235 348 Z",
      fill: `url(#${uid}-leaf)`,
      stroke: palette.rim,
      "stroke-opacity": "0.24",
      "stroke-width": "0.9",
    }),
    svgEl("path", {
      class: "fg-vein",
      d: "M 237 346 Q 280 322 330 293 M 262 331 L 272 309 M 280 320 L 294 300 M 268 327 L 288 328 M 292 315 L 310 315",
      fill: "none",
      stroke: palette.rim,
      "stroke-opacity": "0.45",
      "stroke-width": "0.9",
      "stroke-linecap": "round",
    }),
  ]);

  stemGroup.append(stemPath, leafLeft, leafRight);
  svg.append(stemGroup);

  // Stage 3: Calyx Sepals / Bud base
  const budGroup = svgEl("g", { class: "fg-bud-calyx" }, [
    svgEl("path", { d: "M 230 244 C 204 244, 184 228, 178 212 C 200 218, 216 228, 230 244Z", fill: palette.leaf }),
    svgEl("path", { d: "M 230 244 C 256 244, 276 228, 282 212 C 260 218, 244 228, 230 244Z", fill: palette.leaf }),
    svgEl("path", { d: "M 230 248 C 216 234, 212 218, 218 206 C 226 216, 234 216, 242 206 C 248 218, 244 234, 230 248Z", fill: palette.stem }),
  ]);
  svg.append(budGroup);

  // Stage 4, 5 & 6: 50 Layered Botanical Petals (16 + 14 + 12 + 8 = 50)
  const whorls = [
    { count: 16, len: flowerId === "sunflower" ? 148 : 146, wid: flowerId === "sunflower" ? 32 : 58, offset: 0, fill: `url(#${uid}-outer)` },
    { count: 14, len: flowerId === "sunflower" ? 124 : 118, wid: flowerId === "sunflower" ? 28 : 50, offset: 12, fill: `url(#${uid}-petal)` },
    { count: 12, len: flowerId === "sunflower" ? 98 : 90, wid: flowerId === "sunflower" ? 24 : 42, offset: 6, fill: `url(#${uid}-petal)` },
    { count: 8, len: flowerId === "sunflower" ? 74 : 64, wid: flowerId === "sunflower" ? 20 : 34, offset: 22, fill: `url(#${uid}-petal)` },
  ];

  const bloomCrown = svgEl("g", { class: "fg-bloom-crown" });
  let langIndex = 0;

  whorls.forEach((whorl, wIdx) => {
    const whorlGroup = svgEl("g", {
      class: `fg-whorl fg-whorl-${wIdx}`,
      style: `--whorl-delay:${wIdx * 190}ms;`,
    });
    const localCy = flowerId === "tulip" ? cy + 28 - wIdx * 12 : cy;
    for (let i = 0; i < whorl.count; i += 1) {
      const entry = LOVE_LANGUAGES_50[langIndex % LOVE_LANGUAGES_50.length];
      const baseAngle = (i / whorl.count) * 360 + whorl.offset;
      const jitter = ((langIndex * 13) % 7) - 3;
      const angle = flowerId === "tulip"
        ? (-62 + wIdx * 6) + (i / Math.max(1, whorl.count - 1)) * (124 - wIdx * 12) + jitter * 0.5
        : baseAngle + jitter;

      const len = whorl.len + ((langIndex % 3) - 1) * 4;
      const wid = whorl.wid + ((langIndex % 2) * 2);
      const geom = buildPetalGeometry(flowerId, len, wid, langIndex);

      const petalGroup = svgEl("g", {
        class: "fg-petal",
        tabindex: "0",
        role: "button",
        "aria-label": `${entry.lang}: ${entry.phrase}`,
        "data-hindi-exempt": "multilingual",
      });

      const petalShape = svgEl("path", {
        class: "fg-petal-blade",
        d: geom.d,
        transform: `translate(${cx}, ${localCy}) rotate(${angle})`,
        fill: whorl.fill,
        "fill-opacity": wIdx === 0 ? "0.91" : "0.96",
        stroke: palette.rim,
        "stroke-opacity": "0.38",
        "stroke-width": "0.9",
      });

      const veinPath = svgEl("path", {
        class: "fg-petal-vein",
        d: `M 0 ${-len * 0.14} Q ${((langIndex % 3) - 1) * 2.2} ${-len * 0.45} 0 ${-len * 0.8}`,
        transform: `translate(${cx}, ${localCy}) rotate(${angle})`,
        fill: "none",
        stroke: palette.rim,
        "stroke-opacity": "0.22",
        "stroke-width": "0.75",
      });

      petalGroup.append(petalShape, veinPath);

      if (showLanguages) {
        const arcId = `${uid}-arc-${entry.id}`;
        const arcD = buildWorldArcPath(geom, cx, localCy, angle);
        defs.append(svgEl("path", { id: arcId, d: arcD, fill: "none" }));

        const phraseLen = entry.phrase.length;
        const fontSize = phraseLen > 20 ? 6.2 : phraseLen > 12 ? 7.1 : 8.2;

        const textEl = svgEl("text", {
          class: "fg-petal-text",
          "font-size": String(fontSize),
          direction: entry.rtl ? "rtl" : "ltr",
        });
        const tp = svgEl("textPath", {
          href: `#${arcId}`,
          startOffset: "50%",
          "text-anchor": "middle",
        });
        tp.textContent = entry.phrase;
        textEl.append(tp);
        petalGroup.append(textEl);
      }

      const activate = () => onPetalSelect(entry, petalGroup);
      petalGroup.addEventListener("click", activate);
      petalGroup.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });

      whorlGroup.append(petalGroup);
      langIndex += 1;
    }
    bloomCrown.append(whorlGroup);
  });

  svg.append(bloomCrown);

  // Detailed Botanical Flower Center (Stamen / Fibonacci Disk / Spiral Heart)
  const centerGroup = svgEl("g", { class: "fg-center" });
  if (flowerId === "sunflower") {
    centerGroup.append(svgEl("circle", { cx, cy, r: 30, fill: palette.center }));
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 55; i += 1) {
      const r = 26 * Math.sqrt(i / 55);
      const a = i * goldenAngle;
      centerGroup.append(svgEl("circle", {
        cx: (cx + Math.cos(a) * r).toFixed(1),
        cy: (cy + Math.sin(a) * r).toFixed(1),
        r: (1.2 + (i % 3) * 0.35).toFixed(1),
        fill: palette.rim,
        opacity: "0.75",
      }));
    }
  } else {
    centerGroup.append(svgEl("circle", { cx, cy, r: 16, fill: palette.inner, opacity: "0.9" }));
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const sx = cx + Math.cos(a) * 10;
      const sy = cy + Math.sin(a) * 10;
      const ex = cx + Math.cos(a) * 20;
      const ey = cy + Math.sin(a) * 20;
      centerGroup.append(svgEl("line", {
        x1: sx.toFixed(1),
        y1: sy.toFixed(1),
        x2: ex.toFixed(1),
        y2: ey.toFixed(1),
        stroke: palette.center,
        "stroke-width": "1.1",
        opacity: "0.78",
      }));
      centerGroup.append(svgEl("circle", {
        cx: ex.toFixed(1),
        cy: ey.toFixed(1),
        r: "1.9",
        fill: palette.center,
      }));
    }
    centerGroup.append(svgEl("circle", { cx, cy, r: 6.5, fill: palette.center, opacity: "0.92" }));
  }
  svg.append(centerGroup);

  return svg;
}

export function initFlowerGarden({ websiteKey, config, mount }) {
  if (!mount) return;
  cancelFlowerGarden(websiteKey);

  const availableEntries = Object.entries(config?.flowers || {}).filter(([id]) => (
    !Array.isArray(config.enabledFlowers)
    || !config.enabledFlowers.length
    || config.enabledFlowers.includes(id)
  ));

  const defaultFlower = availableEntries.some(([id]) => id === config?.defaultFlower)
    ? config.defaultFlower
    : (availableEntries[0]?.[0] || "rose");

  const state = {
    flower: defaultFlower,
    paused: false,
    bloomed: false,
    timers: [],
    selectedLangId: null,
    themeObserver: null,
    particleRaf: null,
    particleObserver: null,
    particleResizeObserver: null,
    onResize: null,
    resumeParticles: null,
    mount,
  };
  gardenStates.set(websiteKey, state);

  mount.replaceChildren();

  const stageWrap = document.createElement("div");
  stageWrap.className = "botanical-stage";

  const svgHost = document.createElement("div");
  svgHost.className = "botanical-svg-host";

  const particleCanvas = document.createElement("canvas");
  particleCanvas.className = "fg-particles-canvas";
  particleCanvas.setAttribute("aria-hidden", "true");

  // Interactive Petal Translation Detail Card
  const detailCard = document.createElement("div");
  detailCard.className = "petal-detail-card";
  detailCard.setAttribute("aria-live", "polite");
  detailCard.hidden = true;

  // Caption
  const subtitleEl = document.createElement("p");
  subtitleEl.className = "flower-subtitle";
  subtitleEl.textContent = config?.subtitle === demoWebsite.flowerGarden.subtitle
    ? t("games.flowerGarden.defaultSubtitle")
    : config?.subtitle || t("games.flowerGarden.defaultSubtitle");

  // Flower Selector & Controls
  const selectorRow = document.createElement("div");
  selectorRow.className = "flower-selector";
  selectorRow.setAttribute("aria-label", t("games.flowerGarden.chooseAria"));

  availableEntries.forEach(([id, flower]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "flower-option";
    btn.dataset.flower = id;
    const defaultFlower = demoWebsite.flowerGarden.flowers[id];
    btn.textContent = defaultFlower && flower.label === defaultFlower.label
      ? t(`games.flowerGarden.${id}`)
      : flower.label;
    btn.setAttribute("aria-pressed", String(id === state.flower));
    btn.addEventListener("click", () => {
      state.flower = id;
      selectorRow.querySelectorAll(".flower-option").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.flower === id));
      });
      startBloom({ immediate: false });
    });
    selectorRow.append(btn);
  });

  const actionRow = document.createElement("div");
  actionRow.className = "flower-action-row";

  const replayBtn = document.createElement("button");
  replayBtn.type = "button";
  replayBtn.className = "flower-replay";
  replayBtn.textContent = config?.autoBloom === false ? t("games.flowerGarden.bloom") : t("games.flowerGarden.replay");

  const pauseBtn = document.createElement("button");
  pauseBtn.type = "button";
  pauseBtn.className = "editor-reset";
  pauseBtn.textContent = t("games.flowerGarden.pause");

  const soundBtn = document.createElement("button");
  soundBtn.type = "button";
  soundBtn.className = "editor-reset";
  const syncSound = () => {
    const muted = isSfxMuted();
    soundBtn.textContent = muted ? t("games.flowerGarden.soundOff") : t("games.flowerGarden.soundOn");
    soundBtn.setAttribute("aria-pressed", String(!muted));
  };
  syncSound();
  soundBtn.addEventListener("click", () => {
    setSfxMuted(!isSfxMuted());
    syncSound();
  });

  const listToggle = document.createElement("button");
  listToggle.type = "button";
  listToggle.className = "editor-reset";
  listToggle.textContent = t("games.flowerGarden.showAll");
  listToggle.setAttribute("aria-expanded", "false");

  actionRow.append(replayBtn, pauseBtn, soundBtn, listToggle);

  // Full 50-Languages Directory Drawer
  const langDrawer = document.createElement("div");
  langDrawer.className = "flower-lang-drawer";
  langDrawer.hidden = true;
  const langGrid = document.createElement("div");
  langGrid.className = "flower-lang-grid";
  LOVE_LANGUAGES_50.forEach((item) => {
    const cell = document.createElement("div");
    cell.className = "flower-lang-cell";
    const name = document.createElement("small");
    name.textContent = `${item.id}. ${item.lang}${item.verified ? "" : ` · ${t("games.flowerGarden.needsReview")}`}`;
    const phrase = document.createElement("strong");
    phrase.textContent = item.phrase;
    if (item.code) phrase.lang = item.code;
    phrase.dir = item.dir || (item.rtl ? "rtl" : "ltr");
    cell.append(name, phrase);
    langGrid.append(cell);
  });
  langDrawer.append(langGrid);

  listToggle.addEventListener("click", () => {
    const open = langDrawer.hidden;
    langDrawer.hidden = !open;
    listToggle.setAttribute("aria-expanded", String(open));
    listToggle.textContent = open ? t("games.flowerGarden.hideAll") : t("games.flowerGarden.showAll");
  });

  function clearTimers() {
    state.timers.forEach((t) => clearTimeout(t));
    state.timers = [];
  }

  function showPetalDetail(entry, petalEl) {
    playSoftChime();
    svgHost.querySelectorAll(".fg-petal.is-selected").forEach((el) => el.classList.remove("is-selected"));
    petalEl?.classList.add("is-selected");
    detailCard.hidden = false;
    detailCard.replaceChildren();
    const langTag = document.createElement("span");
    langTag.className = "eyebrow";
    langTag.textContent = `${entry.lang} · #${entry.id}${entry.verified ? "" : ` · ${t("games.flowerGarden.unverified")}`}`;
    const phraseEl = document.createElement("strong");
    phraseEl.textContent = entry.phrase;
    if (entry.code) phraseEl.lang = entry.code;
    phraseEl.dir = entry.dir || (entry.rtl ? "rtl" : "ltr");
    detailCard.append(langTag, phraseEl);
  }

  function renderSvg() {
    const palette = resolvePalette(config?.palette, state.flower);
    const showLangs = config?.showLanguages !== false;
    const selectedFlower = availableEntries.find(([id]) => id === state.flower)?.[1];
    const defaultFlower = demoWebsite.flowerGarden.flowers[state.flower];
    const flowerLabel = defaultFlower && selectedFlower?.label === defaultFlower.label
      ? t(`games.flowerGarden.${state.flower}`)
      : selectedFlower?.label || state.flower;
    const svg = createBotanicalSvg(state.flower, flowerLabel, palette, showLangs, showPetalDetail);
    svgHost.replaceChildren(particleCanvas, svg);
    return svg;
  }

  // Keep ambient motion lightweight on compact and memory-constrained devices.
  function startParticles() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const compact = window.matchMedia("(max-width: 47.999rem)").matches;
    const constrained = compact
      || (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)
      || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
    const particleGroups = [[], [], []];
    Array.from({ length: constrained ? 18 : 36 }, () => {
      const group = Math.floor(Math.random() * particleGroups.length);
      const particle = {
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.4,
        vy: 0.008 + Math.random() * 0.016,
        vx: (Math.random() - 0.5) * 0.006,
      };
      particleGroups[group].push(particle);
      return particle;
    });
    let inView = true;
    let width = 0;
    let height = 0;
    let lastFrame = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, constrained ? 1 : 1.5);
    const particleFrameInterval = 1000 / 30;
    const ctx = particleCanvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    function resizeCanvas() {
      const rect = svgHost.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        width = 0;
        height = 0;
        return false;
      }
      width = rect.width;
      height = rect.height;
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (particleCanvas.width !== pixelWidth || particleCanvas.height !== pixelHeight) {
        particleCanvas.width = pixelWidth;
        particleCanvas.height = pixelHeight;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return true;
    }

    function stopParticles() {
      if (state.particleRaf) cancelAnimationFrame(state.particleRaf);
      state.particleRaf = null;
      lastFrame = 0;
    }

    const draw = (timestamp) => {
      state.particleRaf = null;
      if (state.paused || document.hidden || !inView || !width || !height) {
        lastFrame = 0;
        return;
      }
      if (lastFrame && timestamp - lastFrame < particleFrameInterval) {
        state.particleRaf = requestAnimationFrame(draw);
        return;
      }
      const frameStep = lastFrame ? Math.min((timestamp - lastFrame) / 16.67, 2) : 1;
      lastFrame = timestamp;
      ctx.clearRect(0, 0, width, height);
      const palette = resolvePalette(config?.palette, state.flower);
      ctx.fillStyle = palette.rim;
      particleGroups.forEach((group, index) => {
        ctx.beginPath();
        group.forEach((particle) => {
          particle.y -= particle.vy * 0.04 * frameStep;
          particle.x += particle.vx * 0.04 * frameStep;
          if (particle.y < -0.02) { particle.y = 1.02; particle.x = Math.random(); }
          if (particle.x < 0) particle.x = 1;
          if (particle.x > 1) particle.x = 0;
          ctx.moveTo(particle.x * width + particle.r, particle.y * height);
          ctx.arc(particle.x * width, particle.y * height, particle.r, 0, Math.PI * 2);
        });
        ctx.globalAlpha = [0.2, 0.34, 0.48][index];
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      state.particleRaf = requestAnimationFrame(draw);
    };

    const resume = () => {
      if (!state.particleRaf && !state.paused && !document.hidden && inView && width && height) {
        state.particleRaf = requestAnimationFrame(draw);
      }
    };

    state.onVisChange = () => {
      stageWrap.classList.toggle("is-page-hidden", document.hidden);
      if (document.hidden) stopParticles();
      else resume();
    };
    stageWrap.classList.toggle("is-page-hidden", document.hidden);
    document.addEventListener("visibilitychange", state.onVisChange);
    state.onResize = () => {
      if (resizeCanvas()) resume();
    };
    if ("ResizeObserver" in window) {
      state.particleResizeObserver = new ResizeObserver(state.onResize);
      state.particleResizeObserver.observe(svgHost);
    } else {
      window.addEventListener("resize", state.onResize);
    }
    resizeCanvas();
    if ("IntersectionObserver" in window) {
      state.particleObserver = new IntersectionObserver((entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (!inView) stopParticles();
        resume();
      }, { threshold: 0.05 });
      state.particleObserver.observe(svgHost);
    }
    state.resumeParticles = resume;
    resume();
  }

  function startBloom({ immediate = false, seedOnly = false } = {}) {
    clearTimers();
    state.paused = false;
    pauseBtn.textContent = t("games.flowerGarden.pause");
    stageWrap.classList.remove("is-paused");
    state.resumeParticles?.();
    detailCard.hidden = true;

    const svg = renderSvg();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (seedOnly && !reduced) {
      svg.classList.add("is-seed-only");
      subtitleEl.classList.remove("is-visible");
      replayBtn.textContent = t("games.flowerGarden.bloom");
      return;
    }

    replayBtn.textContent = t("games.flowerGarden.replay");

    if (immediate || reduced) {
      svg.classList.add("is-bloomed-instant");
      subtitleEl.classList.add("is-visible");
      state.bloomed = true;
      return;
    }

    subtitleEl.classList.remove("is-visible");
    svg.classList.add("is-blooming");
    state.bloomed = false;

    state.timers.push(window.setTimeout(() => {
      playSoftChime();
    }, 1800));

    state.timers.push(window.setTimeout(() => {
      subtitleEl.classList.add("is-visible");
      state.bloomed = true;
    }, 3900));
  }

  replayBtn.addEventListener("click", () => startBloom({ immediate: false }));

  pauseBtn.addEventListener("click", () => {
    state.paused = !state.paused;
    stageWrap.classList.toggle("is-paused", state.paused);
    pauseBtn.textContent = state.paused ? t("games.flowerGarden.resume") : t("games.flowerGarden.pause");
    if (!state.paused) state.resumeParticles?.();
  });

  if (typeof MutationObserver !== "undefined") {
    state.themeObserver = new MutationObserver(() => {
      if (mount.closest(".tab-panel")?.hidden) return;
      startBloom({ immediate: true });
    });
    state.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }

  stageWrap.append(svgHost, detailCard);
  mount.append(stageWrap, subtitleEl, selectorRow, actionRow, langDrawer);

  const auto = config?.autoBloom !== false;
  startBloom({ seedOnly: !auto });
  startParticles();
}

export function cancelFlowerGarden(websiteKey) {
  const state = gardenStates.get(websiteKey);
  if (!state) return;
  state.timers.forEach((t) => clearTimeout(t));
  state.timers = [];
  if (state.particleRaf) {
    cancelAnimationFrame(state.particleRaf);
    state.particleRaf = null;
  }
  if (state.particleObserver) {
    state.particleObserver.disconnect();
    state.particleObserver = null;
  }
  if (state.particleResizeObserver) {
    state.particleResizeObserver.disconnect();
    state.particleResizeObserver = null;
  }
  if (state.onResize) {
    window.removeEventListener("resize", state.onResize);
    state.onResize = null;
  }
  if (state.onVisChange) {
    document.removeEventListener("visibilitychange", state.onVisChange);
    state.onVisChange = null;
  }
  if (state.themeObserver) {
    state.themeObserver.disconnect();
    state.themeObserver = null;
  }
  state.mount?.replaceChildren();
  gardenStates.delete(websiteKey);
}
