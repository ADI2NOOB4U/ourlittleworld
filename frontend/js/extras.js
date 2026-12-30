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

  // 1. Virtual Hug Meter (with levels + 50+ messages + reset)
  if (config?.virtualHugEnabled !== false) {
    const hugCard = document.createElement("article");
    hugCard.className = "optional-card";
    const hugTitle = document.createElement("h3");
    hugTitle.textContent = t("extras.hugTitle");
    const hugLevel = document.createElement("p");
    hugLevel.className = "hug-level-label";
    hugLevel.textContent = t("extras.hugWarmth", { pct: 0 });
    const hugStatus = document.createElement("p");
    hugStatus.textContent = t("extras.hugPressHint");
    const hugBar = document.createElement("div");
    hugBar.className = "hug-progress";
    const hugFill = document.createElement("span");
    hugBar.append(hugFill);
    const hugActions = document.createElement("div");
    hugActions.className = "optional-card-actions";
    const hugBtn = document.createElement("button");
    hugBtn.type = "button";
    hugBtn.className = "entry-button";
    hugBtn.textContent = t("extras.hugHoldBtn");
    const hugReset = document.createElement("button");
    hugReset.type = "button";
    hugReset.className = "btn-ghost";
    hugReset.textContent = t("extras.hugResetBtn");

    let progress = 0;
    let holdInterval = null;
    let completed = false;

    const getLevelName = (pct) => {
      if (pct >= 100) return t("extras.hugLevelFull");
      if (pct >= 70) return t("extras.hugLevelTight");
      if (pct >= 40) return t("extras.hugLevelWarm");
      if (pct > 0) return t("extras.hugLevelGentle");
      return t("extras.hugLevelReady");
    };

    const updateBar = () => {
      hugFill.style.width = `${progress}%`;
      hugLevel.textContent = `${getLevelName(progress)} · ${progress}%`;
    };

    const startHold = () => {
      if (completed) return;
      clearInterval(holdInterval);
      hugStatus.textContent = t("extras.hugHolding");
      holdInterval = window.setInterval(() => {
        progress = Math.min(100, progress + 5);
        updateBar();
        if (progress >= 100) {
          clearInterval(holdInterval);
          holdInterval = null;
          completed = true;
          playHugWarmth();
          hugStatus.textContent = config?.virtualHugMessage && Math.random() < 0.2
            ? localizeDefaultMessage(config.virtualHugMessage)
            : localizeDefaultMessage(pickRandomLine("hugMessages", "hug-meter"));
          hugBtn.textContent = t("extras.hugSentBtn");
        }
      }, 65);
    };
    const endHold = () => {
      if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
      }
      if (!completed && progress > 0 && progress < 100) {
        hugStatus.textContent = t("extras.hugKeepHolding");
      }
    };
    const resetHug = () => {
      if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
      }
      progress = 0;
      completed = false;
      hugFill.classList.remove("is-filling");
      updateBar();
      hugBtn.textContent = t("extras.hugHoldBtn");
      hugStatus.textContent = t("extras.hugPressHint");
    };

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
