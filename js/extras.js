/**
 * Interactive PRD experiences:
 * - Heart Burst & Animated SVG Rose
 * - Scratch-to-Open Wax Seal (Canvas)
 * - Virtual Hug (press-and-hold)
 * - Surprise Scratch Card
 * - Random Compliments
 */
import { playSoftChime, playWaxCrack } from "./sfx.js";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* =========================================================
   HEART BURST & ANIMATED ROSE
   ========================================================= */
export function initHeartRose({ mount, config }) {
  if (!mount) return;
  const message = config?.message || "Every little beat still blooms for you.";
  let taps = 0;
  let bloomed = false;

  mount.replaceChildren();

  const stage = document.createElement("div");
  stage.className = "heart-rose-stage";

  const heartBtn = document.createElement("button");
  heartBtn.type = "button";
  heartBtn.className = "heart-tap-btn";
  heartBtn.setAttribute("aria-label", "Tap the heart to burst and grow a rose");
  heartBtn.innerHTML = `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 54s-21-13.2-21-28.4A12.2 12.2 0 0 1 32 16.4a12.2 12.2 0 0 1 21 9.2C53 40.8 32 54 32 54Z" fill="currentColor"/>
    </svg>
  `;

  const hint = document.createElement("p");
  hint.className = "heart-rose-hint";
  hint.textContent = "Tap the heart to make it bloom";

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
    <button class="editor-reset heart-rose-replay" type="button">Replay bloom</button>
  `;
  const msgEl = roseWrap.querySelector(".rose-message");
  if (msgEl) msgEl.textContent = message;

  function spawnHearts() {
    if (prefersReducedMotion()) return;
    const count = 14;
    for (let i = 0; i < count; i += 1) {
      const h = document.createElement("span");
      h.className = "burst-heart";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const dist = 58 + Math.random() * 76;
      h.style.setProperty("--bx", `${Math.cos(angle) * dist}px`);
      h.style.setProperty("--by", `${Math.sin(angle) * dist - 18}px`);
      h.style.setProperty("--bs", `${0.65 + Math.random() * 0.65}`);
      h.textContent = "♥";
      burstLayer.append(h);
      window.setTimeout(() => h.remove(), 860);
    }
  }

  heartBtn.addEventListener("click", () => {
    taps += 1;
    playSoftChime();
    spawnHearts();
    heartBtn.classList.remove("is-pulsing");
    void heartBtn.offsetWidth;
    heartBtn.classList.add("is-pulsing");

    if (taps < 3 && !bloomed) {
      hint.textContent = taps === 1 ? "Tap again…" : "One more tap!";
      return;
    }

    bloomed = true;
    hint.textContent = "Blooming for you";
    roseWrap.hidden = false;
    roseWrap.classList.remove("is-blooming");
    void roseWrap.offsetWidth;
    roseWrap.classList.add("is-blooming");
  });

  roseWrap.querySelector(".heart-rose-replay")?.addEventListener("click", () => {
    taps = 0;
    bloomed = false;
    roseWrap.hidden = true;
    roseWrap.classList.remove("is-blooming");
    hint.textContent = "Tap the heart to make it bloom";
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
   OPTIONAL SURPRISES: VIRTUAL HUG, SCRATCH CARD, COMPLIMENTS
   ========================================================= */
let optionalScratchCleanup = null;

export function initOptionalSurprises({ mount, config }) {
  if (!mount) return;
  if (optionalScratchCleanup) {
    optionalScratchCleanup();
    optionalScratchCleanup = null;
  }
  mount.replaceChildren();
  const grid = document.createElement("div");
  grid.className = "optional-surprises-grid";

  // 1. Virtual Hug
  if (config?.virtualHugEnabled !== false) {
    const hugCard = document.createElement("article");
    hugCard.className = "optional-card";
    const hugTitle = document.createElement("h3");
    hugTitle.textContent = "Virtual Hug";
    const hugStatus = document.createElement("p");
    hugStatus.textContent = "Press and hold to send a warm hug.";
    const hugBar = document.createElement("div");
    hugBar.className = "hug-progress";
    const hugFill = document.createElement("span");
    hugBar.append(hugFill);
    const hugBtn = document.createElement("button");
    hugBtn.type = "button";
    hugBtn.className = "entry-button";
    hugBtn.textContent = "Hold for a hug";

    let timer = null;
    const startHold = () => {
      hugFill.classList.add("is-filling");
      hugStatus.textContent = "Holding tight…";
      timer = window.setTimeout(() => {
        playSoftChime();
        hugStatus.textContent = config?.virtualHugMessage || "Sending you the warmest, longest hug right now.";
      }, 900);
    };
    const endHold = () => {
      clearTimeout(timer);
      hugFill.classList.remove("is-filling");
    };

    hugBtn.addEventListener("pointerdown", startHold);
    hugBtn.addEventListener("pointerup", endHold);
    hugBtn.addEventListener("pointerleave", endHold);
    hugBtn.addEventListener("pointercancel", endHold);

    hugCard.append(hugTitle, hugStatus, hugBar, hugBtn);
    grid.append(hugCard);
  }

  // 2. Surprise Scratch Card
  if (config?.scratchCardEnabled !== false) {
    const scCard = document.createElement("article");
    scCard.className = "optional-card";
    const scTitle = document.createElement("h3");
    scTitle.textContent = "Secret Scratch Card";
    const scWrap = document.createElement("div");
    scWrap.className = "scratch-card-wrap";
    const secret = document.createElement("p");
    secret.className = "scratch-secret";
    secret.textContent = config?.scratchCardMessage || "You are my favorite notification, my favorite smile, and my favorite home.";
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 100;
    canvas.className = "scratch-card-canvas";
    canvas.setAttribute("aria-label", "Scratch to reveal secret message");
    const scratchCtrl = attachScratchCanvas(canvas, {
      label: "Scratch here",
      threshold: 0.45,
      onComplete: () => {
        canvas.style.opacity = "0";
        canvas.style.pointerEvents = "none";
      },
    });
    optionalScratchCleanup = () => scratchCtrl.destroy?.();
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "btn-ghost";
    resetBtn.textContent = "Reset card";
    resetBtn.addEventListener("click", () => {
      canvas.style.opacity = "1";
      canvas.style.pointerEvents = "auto";
      scratchCtrl.reset?.();
    });

    scWrap.append(secret, canvas);
    scCard.append(scTitle, scWrap, resetBtn);
    grid.append(scCard);
  }

  // 3. Random Compliments
  if (config?.complimentsEnabled !== false) {
    const list = (Array.isArray(config?.compliments) && config.compliments.length)
      ? config.compliments
      : [
        "Your laugh makes ordinary days feel effortless.",
        "The way you care about the little things is rare.",
        "You make every place feel warmer just by being there.",
        "I still catch myself smiling when I think of you.",
      ];
    const compCard = document.createElement("article");
    compCard.className = "optional-card";
    const compTitle = document.createElement("h3");
    compTitle.textContent = "Little Reminders";
    const compText = document.createElement("p");
    compText.className = "compliment-text";
    compText.textContent = "Tap below whenever you need a reminder.";
    const compBtn = document.createElement("button");
    compBtn.type = "button";
    compBtn.className = "editor-reset";
    compBtn.textContent = "Show one";
    let lastIdx = -1;
    compBtn.addEventListener("click", () => {
      playSoftChime();
      let idx = Math.floor(Math.random() * list.length);
      if (list.length > 1 && idx === lastIdx) idx = (idx + 1) % list.length;
      lastIdx = idx;
      compText.textContent = list[idx];
    });
    compCard.append(compTitle, compText, compBtn);
    grid.append(compCard);
  }

  mount.append(grid);
}
