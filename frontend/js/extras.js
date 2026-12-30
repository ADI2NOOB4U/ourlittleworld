/**
 * Interactive PRD experiences:
 * - Heart Burst & Animated SVG Rose (progressive milestones + replay)
 * - Scratch-to-Open Wax Seal (Canvas)
 * - Virtual Hug Meter (press-and-hold levels + 50+ messages + reset)
 * - Surprise Scratch Card (50+ rotating outcomes + new card)
 * - Little Reminders (50+ lines across categories + custom reminders)
 */
import {
  playSoftChime,
  playWaxCrack,
  playHeartPop,
  playHugWarmth,
  playRoseBloom,
} from "./sfx.js";
import { t } from "./i18n.js";
import { hapticHeart, hapticCelebration } from "./haptics.js";
import { ROMANTIC_CATEGORIES, pickRandomLine } from "../data/romantic-library.js";
import { demoWebsite } from "../data/content.js";

const CUSTOM_REMINDERS_KEY = "our-little-world:custom-reminders";
const localizedDefaultMessages = new Map([
  [demoWebsite.optionalSurprises.virtualHugMessage, "extras.defaultVirtualHug"],
  [demoWebsite.optionalSurprises.scratchCardMessage, "extras.defaultScratchMessage"],
  ...demoWebsite.optionalSurprises.compliments.map((message, index) => [message, `extras.defaultCompliment${["One", "Two", "Three", "Four"][index]}`]),
  ["Surprise! Dessert is officially my treat next time.", "extras.defaultDessertSurprise"],
  ["You found a hidden reminder: you are genuinely adored.", "extras.defaultHiddenReminder"],
]);

function localizeDefaultMessage(message) {
  const key = localizedDefaultMessages.get(message);
  return key ? t(key) : message;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function loadCustomReminders() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_REMINDERS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string" && item.trim()) : [];
  } catch {
    return [];
  }
}

function saveCustomReminders(list) {
  try {
    localStorage.setItem(CUSTOM_REMINDERS_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore storage failures
  }
}

/* =========================================================
   HEART BURST & ANIMATED ROSE
   ========================================================= */
export function initHeartRose({ mount, config }) {
  if (!mount) return;
  const baseMessage = config?.message === demoWebsite.heartRose.message
    ? t("extras.demoHeartMessage")
    : config?.message || "";
  let taps = 0;
  let bloomed = false;

  mount.replaceChildren();

  const stage = document.createElement("div");
  stage.className = "heart-rose-stage";

  const heartBtn = document.createElement("button");
  heartBtn.type = "button";
  heartBtn.className = "heart-tap-btn";
  heartBtn.setAttribute("aria-label", t("extras.heartAria"));
  heartBtn.style.setProperty("--liquid-level", "22%");
  heartBtn.innerHTML = `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <clipPath id="olwLiquidHeartClip">
          <path d="M32 54s-21-13.2-21-28.4A12.2 12.2 0 0 1 32 16.4a12.2 12.2 0 0 1 21 9.2C53 40.8 32 54 32 54Z"/>
        </clipPath>
        <linearGradient id="olwLiquidHeartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent-soft, #f2b494)"/>
          <stop offset="55%" stop-color="var(--accent-primary, #c93a56)"/>
          <stop offset="100%" stop-color="#6f172f"/>
        </linearGradient>
      </defs>
      <path d="M32 54s-21-13.2-21-28.4A12.2 12.2 0 0 1 32 16.4a12.2 12.2 0 0 1 21 9.2C53 40.8 32 54 32 54Z" fill="rgba(201,58,86,0.16)" stroke="currentColor" stroke-width="2"/>
      <g clip-path="url(#olwLiquidHeartClip)">
        <g class="liquid-heart-group">
          <path class="liquid-heart-wave" d="M-24 6 Q-12 0 0 6 T24 6 T48 6 T72 6 T96 6 L96 70 L-24 70 Z" fill="url(#olwLiquidHeartGrad)"/>
        </g>
      </g>
    </svg>
  `;

  const hint = document.createElement("p");
  hint.className = "heart-rose-hint";
  hint.textContent = t("extras.heartHint0");

  const burstLayer = document.createElement("div");
  burstLayer.className = "heart-burst-layer";
  burstLayer.setAttribute("aria-hidden", "true");

  const roseWrap = document.createElement("div");
  roseWrap.className = "animated-rose-wrap";
  roseWrap.hidden = true;
  roseWrap.innerHTML = `
    <svg class="animated-rose-svg" viewBox="0 0 200 260" aria-hidden="true">
      <defs>
        <radialGradient id="roseBloomGrad" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stop-color="var(--accent-secondary)"/>
          <stop offset="45%" stop-color="var(--accent-primary)"/>
          <stop offset="100%" stop-color="#5e1326"/>
        </radialGradient>
      </defs>
      <path class="rose-stem" d="M100 244 C98 195, 106 155, 100 105" fill="none" stroke="var(--accent-secondary)" stroke-width="4" stroke-linecap="round"/>
      <path class="rose-leaf rose-leaf-left" d="M100 186 C74 178, 56 160, 52 146 C72 146, 92 162, 100 186Z" fill="var(--accent-secondary)" opacity="0.72"/>
      <path class="rose-leaf rose-leaf-right" d="M102 162 C128 156, 146 138, 150 124 C130 124, 110 140, 102 162Z" fill="var(--accent-secondary)" opacity="0.72"/>
      <g class="rose-bloom">
        <ellipse cx="100" cy="88" rx="36" ry="30" fill="url(#roseBloomGrad)" opacity="0.78"/>
        <path d="M100 50 C122 50, 134 72, 122 92 C110 112, 90 112, 78 92 C66 72, 78 50, 100 50Z" fill="url(#roseBloomGrad)"/>
        <path d="M100 62 C114 62, 120 76, 112 88 C104 98, 92 98, 86 86 C80 74, 88 62, 100 62Z" fill="var(--accent-soft)" opacity="0.82"/>
        <path d="M100 72 C108 72, 110 82, 102 86 C94 90, 90 80, 96 74" fill="none" stroke="var(--accent-secondary)" stroke-width="2" stroke-linecap="round"/>
      </g>
    </svg>
    <p class="rose-message"></p>
    <button class="editor-reset heart-rose-replay" type="button"></button>
  `;
  const replayBtn = roseWrap.querySelector(".heart-rose-replay");
  if (replayBtn) replayBtn.textContent = t("extras.replayBloom");
  const msgEl = roseWrap.querySelector(".rose-message");
  if (msgEl)   msgEl.textContent = baseMessage || t("extras.heartDefaultMessage");

  function spawnHearts(intensity = 1) {
    if (prefersReducedMotion()) return;
    const count = Math.min(28, 10 + intensity * 4);
    for (let i = 0; i < count; i += 1) {
      const h = document.createElement("span");
      h.className = "burst-heart";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const dist = 48 + Math.random() * (60 + intensity * 14);
      h.style.setProperty("--bx", `${Math.cos(angle) * dist}px`);
      h.style.setProperty("--by", `${Math.sin(angle) * dist - 20}px`);
      h.style.setProperty("--bs", `${0.65 + Math.random() * 0.65}`);
      h.textContent = "♥";
      burstLayer.append(h);
      window.setTimeout(() => h.remove(), 860);
    }
  }

  heartBtn.addEventListener("click", () => {
    taps += 1;
    hapticHeart();
    const liquidLevel = Math.min(100, 22 + taps * 26);
    heartBtn.style.setProperty("--liquid-level", `${liquidLevel}%`);
    spawnHearts(Math.min(taps, 5));
    heartBtn.classList.remove("is-pulsing");
    void heartBtn.offsetWidth;
    heartBtn.classList.add("is-pulsing");

    if (taps < 3 && !bloomed) {
      playHeartPop();
      stage.dataset.growthStage = String(taps);
      hint.textContent = taps === 1
        ? t("extras.heartHint1")
        : t("extras.heartHint2");
      return;
    }

    bloomed = true;
    playRoseBloom();
    stage.dataset.growthStage = "3";
    hint.textContent = taps === 3 ? t("extras.heartBloomed") : t("extras.heartBloomedCount", { count: taps });
    if (msgEl) {
      msgEl.textContent = taps === 3 && baseMessage
        ? baseMessage
        : localizeDefaultMessage(pickRandomLine("compliments", "heart-rose-line"));
    }
    roseWrap.hidden = false;
    roseWrap.classList.remove("is-blooming");
    void roseWrap.offsetWidth;
    roseWrap.classList.add("is-blooming");
  });

  roseWrap.querySelector(".heart-rose-replay")?.addEventListener("click", () => {
    taps = 0;
    bloomed = false;
    heartBtn.style.setProperty("--liquid-level", "22%");
    stage.dataset.growthStage = "0";
    roseWrap.hidden = true;
    roseWrap.classList.remove("is-blooming");
    hint.textContent = t("extras.heartHint0");
  });

  stage.append(burstLayer, heartBtn, hint, roseWrap);
  mount.append(stage);
}

/* =========================================================
   SCRATCH-TO-OPEN CANVAS UTILITY
   ========================================================= */
export function attachScratchCanvas(canvas, { color = "#9e253e", label = "Scratch", threshold = 0.42, onComplete }) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const width = canvas.width;
  const height = canvas.height;
  let completed = false;
  let scratching = false;

  function drawCover() {
    completed = false;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);
    const grad = ctx.createRadialGradient(width * 0.35, height * 0.3, 4, width * 0.5, height * 0.5, width * 0.6);
    grad.addColorStop(0, "#d64560");
    grad.addColorStop(0.6, color);
    grad.addColorStop(1, "#5c1425");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(232, 196, 162, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.min(width, height) * 0.38, 0, Math.PI * 2);
    ctx.stroke();

    if (label) {
      ctx.fillStyle = "rgba(245, 235, 230, 0.92)";
      ctx.font = '600 11px "DM Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, width / 2, height / 2);
    }
  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches?.[0];
    const clientX = touch ? touch.clientX : event.clientX;
    const clientY = touch ? touch.clientY : event.clientY;
    if (clientX == null || clientY == null || !rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height,
    };
  }

  function checkProgress() {
    if (completed) return;
    const pixels = ctx.getImageData(0, 0, width, height).data;
    let cleared = 0;
    let total = 0;
    for (let i = 3; i < pixels.length; i += 16) {
      total += 1;
      if (pixels[i] < 128) cleared += 1;
    }
    if (total > 0 && cleared / total >= threshold) {
      completed = true;
      playWaxCrack();
      onComplete?.();
    }
  }

  function scratch(event) {
    if (!scratching || completed) return;
    const pt = getPoint(event);
    if (!pt) return;
    event.preventDefault();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(12, Math.min(width, height) * 0.14), 0, Math.PI * 2);
    ctx.fill();
    checkProgress();
  }

  const onDown = (event) => {
    scratching = true;
    scratch(event);
  };
  const onUp = () => {
    scratching = false;
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", scratch);
  window.addEventListener("pointerup", onUp);
  canvas.addEventListener("touchstart", onDown, { passive: false });
  canvas.addEventListener("touchmove", scratch, { passive: false });
  window.addEventListener("touchend", onUp);

  drawCover();

  return {
    reset: drawCover,
    destroy: () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", scratch);
      window.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("touchstart", onDown);
      canvas.removeEventListener("touchmove", scratch);
      window.removeEventListener("touchend", onUp);
    },
  };
}

/* =========================================================
   OPTIONAL SURPRISES: VIRTUAL HUG METER, SCRATCH CARD, REMINDERS
   ========================================================= */
let optionalScratchCleanup = null;

const REMINDER_CATEGORY_OPTIONS = [
  { id: "compliments", label: "Sweet" },
  { id: "cuteTeasing", label: "Cute Teasing" },
  { id: "flirty", label: "Flirty" },
  { id: "hindiEnglish", label: "Hindi-English" },
  { id: "hinglishFlirt", label: "Hinglish Flirt" },
  { id: "reminders", label: "Reminders" },
  { id: "funnyCouple", label: "Funny" },
  { id: "kissingMessages", label: "Kiss Notes" },
  { id: "goodMorningNight", label: "Morning / Night" },
  { id: "boldRomance", label: "Bold Romance" },
];

export function initOptionalSurprises({ mount, config }) {
  if (!mount) return;
  if (optionalScratchCleanup) {
    optionalScratchCleanup();
    optionalScratchCleanup = null;
  }
  mount.replaceChildren();
  const grid = document.createElement("div");
  grid.className = "optional-surprises-grid";

  // 1. Virtual Hug Meter (5 escalating tiers + no text selection on hold)
  if (config?.virtualHugEnabled !== false) {
    const HUG_TIERS = [
      {
        id: 1,
        min: 0,
        max: 10,
        label: () => (isHindi() ? "लेवल 1 · हल्की चिंगारी" : "Level 1 · Sweet Spark"),
        lines: () => (isHindi()
          ? [
            "बस एक छोटा सा हग… और सारा दिन खूबसूरत हो जाए।",
            "तुम्हारे पास आते ही दिल की धड़कन थोड़ी तेज़ हो जाती है।",
            "अभी बस शुरुआत है… छोड़ना मत।",
          ]
          : [
            "Just one little hug… and suddenly the whole day feels softer.",
            "The moment you're close, my heartbeat skips ahead of me.",
            "We're only just getting started… don't let go.",
          ]),
      },
      {
        id: 2,
        min: 10,
        max: 30,
        label: () => (isHindi() ? "लेवल 2 · और करीब" : "Level 2 · Closer"),
        lines: () => (isHindi()
          ? [
            "थोड़ा और करीब आओ… आज जाने देने का मन बिल्कुल नहीं है।",
            "तुम्हारी बाँहों में ही तो मेरा असली सुकून है।",
            "हर साँस में बस तुम्हारा ही नाम आ रहा है।",
          ]
          : [
            "Come a little closer… I have zero plans of letting you go today.",
            "Your arms feel like the quietest place I've ever belonged.",
            "Every slow breath just pulls you right back onto my mind.",
          ]),
      },
      {
        id: 3,
        min: 30,
        max: 50,
        label: () => (isHindi() ? "लेवल 3 · गहरी गर्माहट" : "Level 3 · Warm Embrace"),
        lines: () => (isHindi()
          ? [
            "अब वक्त रुक सा गया है… सिर्फ़ तुम, मैं और ये खामोश गर्मी।",
            "इतना करीब रहो कि हमारी धड़कनें एक ही ताल पर चलें।",
            "बाकी दुनिया इंतज़ार कर सकती है, ये पल सिर्फ़ हमारा है।",
          ]
          : [
            "Time feels suspended right now—just you, me, and all this warmth.",
            "Hold me close enough that our heartbeats forget which one is whose.",
            "The rest of the world can wait; this moment is entirely ours.",
          ]),
      },
      {
        id: 4,
        min: 50,
        max: 80,
        label: () => (isHindi() ? "लेवल 4 · बेबाक इश्क़ (फ़्लर्टी)" : "Level 4 · Bold & Flirty"),
        lines: () => (isHindi()
          ? [
            "इतनी देर तक पकड़ोगे तो मैं सच में जाने नहीं दूँगा… फिर शिकवा मत करना।",
            "तुम्हारी ये नज़दीकी नशा बन रही है—ज़रा सँभलकर रहो।",
            "बाँहें कसने से दिल और बेकाबू हो रहा है… आगे जो हो, उसकी ज़िम्मेदारी तुम्हारी।",
            "ये हग अब मासूम नहीं रहा… तुम्हारी हर धड़कन साफ़ कह रही है।",
          ]
          : [
            "Hold me like this much longer and I won't let you leave—don't say I didn't warn you.",
            "This closeness is dangerously distracting… and I don't want to behave.",
            "Every extra second makes my thoughts a little bolder and a lot less innocent.",
            "Careful—this hug just crossed from sweet straight into irresistible.",
          ]),
      },
      {
        id: 5,
        min: 80,
        max: 100,
        label: () => (isHindi() ? "लेवल 5 · आधी रात की शायरी" : "Level 5 · Midnight Shayari"),
        lines: () => (isHindi()
          ? [
            "“साँसों की सरगोशी में कुछ इस तरह घुल जाओ तुम, रात भी शर्माए और सुबह भी रुक जाए।”",
            "“क़रीब आओ कि फ़ासलों की हर दीवार पिघल जाए, धड़कन मेरी और इरादे तुम्हारे एक हो जाएँ।”",
            "“नज़रें झुकें तो इश्क़, और पास आओ तो जुनून… बस इतना कहूँ कि आज तुम्हारा नशा उतारने का मन नहीं।”",
            "“लबों पे खामोशी है और आँखों में गहरा तूफ़ान है, मेरी हर चाहत का अब बस तुम ही नाम हो।”",
          ]
          : [
            "“Saanson ki sargoshi mein kuch is tarah ghul jao tum, raat bhi sharmaaye aur subah bhi ruk jaaye.”",
            "“Qareeb aao ki faaslon ki har deewar pighal jaaye, meri har dhadkan bas tumhara naam dohraaye.”",
            "“Nazrein jhukein toh ishq, aur paas aao toh junoon—aaj raat tumhare nasha utarne ka mann hi nahi.”",
            "“Khamoshi mein bhi teri chahat ki aag jalti hai, ek tere kareeb aane se meri poori duniya badalti hai.”",
          ]),
      },
    ];

    const isHindi = () => {
      try {
        return (document.documentElement.lang || "").toLowerCase().startsWith("hi");
      } catch {
        return false;
      }
    };

    const getTier = (pct) => {
      if (pct >= 80) return HUG_TIERS[4];
      if (pct >= 50) return HUG_TIERS[3];
      if (pct >= 30) return HUG_TIERS[2];
      if (pct >= 10) return HUG_TIERS[1];
      return HUG_TIERS[0];
    };

    const pickFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];

    const hugCard = document.createElement("article");
    hugCard.className = "optional-card hug-card";
    const hugTitle = document.createElement("h3");
    hugTitle.textContent = t("extras.hugTitle");
    const hugLevel = document.createElement("p");
    hugLevel.className = "hug-level-label";
    const hugStatus = document.createElement("p");
    hugStatus.textContent = t("extras.hugPressHint");
    const hugBar = document.createElement("div");
    hugBar.className = "hug-progress";
    hugBar.setAttribute("role", "progressbar");
    hugBar.setAttribute("aria-valuemin", "0");
    hugBar.setAttribute("aria-valuemax", "100");
    hugBar.setAttribute("aria-valuenow", "0");
    const hugFill = document.createElement("span");
    hugBar.append(hugFill);
    const hugActions = document.createElement("div");
    hugActions.className = "optional-card-actions";
    const hugBtn = document.createElement("button");
    hugBtn.type = "button";
    hugBtn.className = "entry-button hug-hold-btn";
    hugBtn.textContent = t("extras.hugHoldBtn");
    const hugReset = document.createElement("button");
    hugReset.type = "button";
    hugReset.className = "btn-ghost";
    hugReset.textContent = t("extras.hugResetBtn");

    let progress = 0;
    let holdInterval = null;
    let completed = false;
    let lastTierId = 0;

    const updateBar = () => {
      const tier = getTier(progress);
      hugFill.style.width = `${progress}%`;
      hugBar.setAttribute("aria-valuenow", String(progress));
      hugLevel.textContent = `${tier.label()} · ${progress}%`;
      if (tier.id !== lastTierId && progress > 0) {
        lastTierId = tier.id;
        hugStatus.textContent = pickFrom(tier.lines());
      }
    };

    const lockMark = () => {
      if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
      }
      if (completed || progress <= 0) return;
      completed = true;
      updateBar();
      playHugWarmth();
      hapticCelebration();
      hugBtn.disabled = true;
      hugBtn.textContent = progress >= 100
        ? t("extras.hugSentBtn")
        : t("extras.hugMarkedBtn", { pct: progress });
    };

    const startHold = (ev) => {
      if (ev && typeof ev.preventDefault === "function") {
        ev.preventDefault();
        window.getSelection?.()?.removeAllRanges?.();
      }
      if (completed) return;
      if (ev?.pointerId != null) {
        try {
          hugBtn.setPointerCapture(ev.pointerId);
        } catch {
          // Ignore if pointer capture is unsupported
        }
      }
      clearInterval(holdInterval);
      if (progress === 0) {
        lastTierId = 1;
        hugStatus.textContent = pickFrom(HUG_TIERS[0].lines());
      }
      holdInterval = window.setInterval(() => {
        progress = Math.min(100, progress + 2);
        updateBar();
        if (progress >= 100) {
          lockMark();
        }
      }, 60);
    };
    const endHold = () => {
      if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
      }
      if (!completed && progress > 0) {
        lockMark();
      }
    };
    const resetHug = () => {
      if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
      }
      progress = 0;
      completed = false;
      lastTierId = 0;
      hugBtn.disabled = false;
      updateBar();
      hugBtn.textContent = t("extras.hugHoldBtn");
      hugStatus.textContent = t("extras.hugPressHint");
    };

    hugCard.addEventListener("selectstart", (ev) => ev.preventDefault());
    hugBtn.addEventListener("contextmenu", (ev) => ev.preventDefault());
    hugBtn.addEventListener("pointerdown", startHold);
    hugBtn.addEventListener("pointerup", endHold);
    hugBtn.addEventListener("pointerleave", endHold);
    hugBtn.addEventListener("pointercancel", endHold);
    hugBtn.addEventListener("keydown", (event) => {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        startHold();
      }
    });
    hugBtn.addEventListener("keyup", (event) => {
      if (event.key === " " || event.key === "Enter") {
        endHold();
      }
    });
    hugBtn.addEventListener("blur", endHold);
    hugReset.addEventListener("click", resetHug);

    updateBar();
    hugActions.append(hugBtn, hugReset);
    hugCard.append(hugTitle, hugLevel, hugStatus, hugBar, hugActions);
    grid.append(hugCard);
  }

  // 2. Secret Scratch Card (50+ rotating outcomes)
  if (config?.scratchCardEnabled !== false) {
    const scCard = document.createElement("article");
    scCard.className = "optional-card";
    const scTitle = document.createElement("h3");
    scTitle.textContent = t("extras.scratchTitle");
    const scWrap = document.createElement("div");
    scWrap.className = "scratch-card-wrap";
    const secret = document.createElement("p");
    secret.className = "scratch-secret";
    const pool = [
      ...(config?.scratchCardMessage ? [config.scratchCardMessage] : []),
      ...ROMANTIC_CATEGORIES.surpriseMessages,
    ];
    secret.textContent = localizeDefaultMessage(pickRandomLine("surpriseMessages", "scratch-card", pool));
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 100;
    canvas.className = "scratch-card-canvas";
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "button");
    canvas.setAttribute("aria-label", t("extras.scratchAria"));
    const revealScratch = () => {
      canvas.style.opacity = "0";
      canvas.style.pointerEvents = "none";
    };
    canvas.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        revealScratch();
      }
    });
    const scratchCtrl = attachScratchCanvas(canvas, {
      label: t("extras.scratchLabel"),
      threshold: 0.45,
      onComplete: revealScratch,
    });
    optionalScratchCleanup = () => scratchCtrl.destroy?.();
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "btn-ghost";
    resetBtn.textContent = t("extras.scratchNewCard");
    resetBtn.addEventListener("click", () => {
      secret.textContent = localizeDefaultMessage(pickRandomLine("surpriseMessages", "scratch-card", pool));
      canvas.style.opacity = "1";
      canvas.style.pointerEvents = "auto";
      scratchCtrl.reset?.();
    });

    scWrap.append(secret, canvas);
    scCard.append(scTitle, scWrap, resetBtn);
    grid.append(scCard);
  }

  // 3. Little Reminders (50+ per category + custom saved reminders)
  if (config?.complimentsEnabled !== false) {
    const compCard = document.createElement("article");
    compCard.className = "optional-card";
    const compTitle = document.createElement("h3");
    compTitle.textContent = t("extras.remindersTitle");

    const select = document.createElement("select");
    select.className = "reminder-category-select";
    select.setAttribute("aria-label", t("extras.remindersMoodAria"));
    REMINDER_CATEGORY_OPTIONS.forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.id;
      option.textContent = opt.label;
      select.append(option);
    });
    const customOpt = document.createElement("option");
    customOpt.value = "custom";
    customOpt.textContent = t("extras.remindersCustomOpt");
    select.append(customOpt);

    const compText = document.createElement("p");
    compText.className = "compliment-text";
    compText.textContent = t("extras.remindersPrompt");

    const compBtn = document.createElement("button");
    compBtn.type = "button";
    compBtn.className = "editor-reset";
    compBtn.textContent = t("extras.remindersShowOne");

    compBtn.addEventListener("click", () => {
      playSoftChime();
      const cat = select.value;
      if (cat === "custom") {
        const saved = loadCustomReminders();
        if (!saved.length) {
          compText.textContent = t("extras.remindersEmptyCustom");
          return;
        }
        compText.textContent = pickRandomLine("compliments", "custom-reminders", saved);
        return;
      }
      const extra = cat === "compliments" && Array.isArray(config?.compliments) ? config.compliments : [];
      const localizedExtra = extra.map(localizeDefaultMessage);
      const pool = localizedExtra.length ? [...localizedExtra, ...ROMANTIC_CATEGORIES[cat]] : ROMANTIC_CATEGORIES[cat];
      compText.textContent = localizeDefaultMessage(pickRandomLine(cat, `reminder:${cat}`, pool));
    });

    const addForm = document.createElement("form");
    addForm.className = "reminder-add-form";
    const addInput = document.createElement("input");
    addInput.type = "text";
    addInput.maxLength = 160;
    addInput.placeholder = t("extras.remindersPlaceholder");
    addInput.setAttribute("aria-label", t("extras.remindersInputAria"));
    const addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.className = "btn-ghost";
    addBtn.textContent = t("extras.remindersSave");
    addForm.append(addInput, addBtn);
    addForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = addInput.value.trim();
      if (!text) return;
      const saved = loadCustomReminders();
      saved.unshift(text);
      saveCustomReminders(saved);
      addInput.value = "";
      select.value = "custom";
      compText.textContent = text;
      playHeartPop();
    });

    compCard.append(compTitle, select, compText, compBtn, addForm);
    grid.append(compCard);
  }

  mount.append(grid);
}
