/**
 * LOVELY MEMORIES — Interactive Glass Break Intro
 * - Canvas 2D crack propagation from exact touch/pointer coordinates
 * - Outward-flying rotating glass shards on final tap
 * - Procedural Web Audio API glass tap/crack/shatter (zero copyrighted files)
 * - Respects prefers-reduced-motion, includes Mute/Unmute and Skip intro
 * - Never blocks editor or admin dashboard; degrades gracefully on errors
 */

import { onLanguageChange, t } from "./i18n.js";

export const DEFAULT_GLASS_INTRO_CONFIG = {
  enabled: true,
  tapsRequired: 5,
  title: "Lovely Memories",
  subtitle: "Every memory begins with a touch.",
  hint: "Tap the screen to begin",
};

export function normalizeGlassIntroConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const taps = Number.parseInt(src.tapsRequired, 10);
  return {
    enabled: src.enabled !== false,
    tapsRequired: Number.isFinite(taps) ? Math.min(8, Math.max(1, taps)) : DEFAULT_GLASS_INTRO_CONFIG.tapsRequired,
    title: typeof src.title === "string" && src.title.trim() ? src.title.trim().slice(0, 60) : t("glassIntro.defaultTitle"),
    subtitle: typeof src.subtitle === "string" && src.subtitle.trim() ? src.subtitle.trim().slice(0, 120) : t("glassIntro.defaultSubtitle"),
    hint: typeof src.hint === "string" && src.hint.trim() ? src.hint.trim().slice(0, 80) : t("glassIntro.defaultHint"),
  };
}

function createGlassAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try { ctx = new AudioCtx(); } catch { return null; }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function playCrack(intensity = 0.5) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const duration = 0.09 + intensity * 0.06;
    const bufferSize = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      const env = Math.pow(1 - i / bufferSize, 2.2);
      data[i] = (Math.random() * 2 - 1) * env * 0.4;
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400 + intensity * 1800, now);
    filter.Q.value = 3.2;

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.18 + intensity * 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter).connect(gain).connect(audio.destination);
    noise.start(now);
    noise.stop(now + duration);

    // Subtle glassy ping
    const osc = audio.createOscillator();
    const oscGain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1600 + Math.random() * 900, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.08);
    oscGain.gain.setValueAtTime(0.06, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(oscGain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function playShatter() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const duration = 0.65;
    const bufferSize = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      const env = Math.pow(1 - i / bufferSize, 1.7);
      data[i] = (Math.random() * 2 - 1) * env * 0.55;
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(1800, now);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter).connect(gain).connect(audio.destination);
    noise.start(now);
    noise.stop(now + duration);

    // Cascading crystalline tinkles
    for (let k = 0; k < 6; k += 1) {
      const t = now + k * 0.055 + Math.random() * 0.03;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1800 + Math.random() * 2400, t);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      osc.connect(g).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  return {
    playCrack,
    playShatter,
    setMuted(next) { muted = Boolean(next); },
    isMuted() { return muted; },
    dispose() {
      if (ctx) {
        try { ctx.close(); } catch {}
        ctx = null;
      }
    },
  };
}

export function initGlassBreakIntro({ config = {}, onComplete = null } = {}) {
  if (typeof document === "undefined" || typeof window === "undefined") return null;
  if (document.getElementById("glass-break-intro")) return null;

  const cfg = normalizeGlassIntroConfig(config);
  if (!cfg.enabled) return null;
  const sourceConfig = config && typeof config === "object" ? config : {};
  const hasCustomTitle = typeof sourceConfig.title === "string" && Boolean(sourceConfig.title.trim());
  const hasCustomSubtitle = typeof sourceConfig.subtitle === "string" && Boolean(sourceConfig.subtitle.trim());
  const hasCustomHint = typeof sourceConfig.hint === "string" && Boolean(sourceConfig.hint.trim());

  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const lowEndDevice = Boolean(
    (navigator.deviceMemory && navigator.deviceMemory <= 2)
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
    || navigator.connection?.saveData,
  );
  const audio = createGlassAudio();

  let taps = 0;
  let shattering = false;
  let finished = false;
  let lastTapAt = 0;
  let rafId = 0;
  let unsubscribeLanguage = () => {};
  const crackBranches = [];
  const impactPoints = [];
  let shards = [];

  const overlay = document.createElement("div");
  overlay.id = "glass-break-intro";
  overlay.className = "gbi-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", cfg.title);

  const canvas = document.createElement("canvas");
  canvas.className = "gbi-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const copy = document.createElement("div");
  copy.className = "gbi-copy";
  const titleEl = document.createElement("h1");
  titleEl.className = "gbi-title";
  titleEl.textContent = cfg.title;
  const subEl = document.createElement("p");
  subEl.className = "gbi-subtitle";
  subEl.textContent = cfg.subtitle;
  const hintEl = document.createElement("p");
  hintEl.className = "gbi-hint";
  hintEl.textContent = cfg.hint;

  const dotsEl = document.createElement("div");
  dotsEl.className = "gbi-dots";
  dotsEl.setAttribute("aria-hidden", "true");
  const dots = Array.from({ length: cfg.tapsRequired }, () => {
    const dot = document.createElement("span");
    dot.className = "gbi-dot";
    dotsEl.append(dot);
    return dot;
  });

  copy.append(titleEl, subEl, hintEl, dotsEl);

  const controls = document.createElement("div");
  controls.className = "gbi-controls";
  const muteBtn = document.createElement("button");
  muteBtn.type = "button";
  muteBtn.className = "gbi-btn";
  muteBtn.textContent = t("glassIntro.soundOn");
  muteBtn.setAttribute("aria-pressed", "false");
  muteBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    muteBtn.textContent = nextMuted ? t("glassIntro.soundOff") : t("glassIntro.soundOn");
    muteBtn.setAttribute("aria-pressed", String(nextMuted));
  });

  const skipBtn = document.createElement("button");
  skipBtn.type = "button";
  skipBtn.className = "gbi-btn";
  skipBtn.textContent = t("glassIntro.skip");
  skipBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    finishIntro();
  });

  controls.append(muteBtn, skipBtn);
  overlay.append(canvas, copy, controls);

  function updateLanguage() {
    if (!hasCustomTitle) {
      cfg.title = t("glassIntro.defaultTitle");
      titleEl.textContent = cfg.title;
      overlay.setAttribute("aria-label", cfg.title);
    }
    if (!hasCustomSubtitle) subEl.textContent = t("glassIntro.defaultSubtitle");
    if (!hasCustomHint) {
      const remaining = cfg.tapsRequired - taps;
      hintEl.textContent = taps === 0
        ? t("glassIntro.defaultHint")
        : remaining === 1
          ? t("glassIntro.lastTap")
          : t("glassIntro.tapsRemaining", { count: remaining });
    }
    muteBtn.textContent = audio.isMuted() ? t("glassIntro.soundOff") : t("glassIntro.soundOn");
    skipBtn.textContent = t("glassIntro.skip");
  }

  let ctx = null;
  let width = 0;
  let height = 0;

  function resize() {
    const dpr = lowEndDevice ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGlassAndCracks();
    }
  }

  function addCracksAt(x, y, strength) {
    impactPoints.push({ x, y, strength });
    const count = lowEndDevice ? 4 : (6 + Math.floor(strength * 5));
    const maxLen = Math.hypot(width, height) * (0.14 + strength * 0.22);
    for (let i = 0; i < count; i += 1) {
      const baseAngle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const segments = [];
      let cx = x;
      let cy = y;
      let angle = baseAngle;
      const steps = 4 + Math.floor(Math.random() * 4);
      const stepLen = maxLen / steps;
      for (let s = 0; s < steps; s += 1) {
        angle += (Math.random() - 0.5) * 0.35;
        const nx = cx + Math.cos(angle) * stepLen * (0.7 + Math.random() * 0.6);
        const ny = cy + Math.sin(angle) * stepLen * (0.7 + Math.random() * 0.6);
        segments.push([cx, cy, nx, ny]);
        cx = nx;
        cy = ny;
      }
      crackBranches.push({ segments, alpha: 0.45 + strength * 0.45 });
    }
  }

  function drawGlassAndCracks() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Subtle glass sheen across the viewport
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "rgba(255, 232, 240, 0.08)");
    grad.addColorStop(0.45, "rgba(255, 255, 255, 0.02)");
    grad.addColorStop(1, "rgba(214, 150, 178, 0.07)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Crack lines
    for (const branch of crackBranches) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 242, 247, ${branch.alpha})`;
      ctx.lineWidth = 1.25;
      if (!lowEndDevice) {
        ctx.shadowColor = "rgba(255, 200, 220, 0.55)";
        ctx.shadowBlur = 4;
      }
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of branch.segments) {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Impact glow rings
    for (const pt of impactPoints) {
      const rGrad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 38 + pt.strength * 28);
      rGrad.addColorStop(0, "rgba(255, 240, 246, 0.35)");
      rGrad.addColorStop(1, "rgba(255, 240, 246, 0)");
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 38 + pt.strength * 28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function buildShards(originX, originY) {
    const out = [];
    const cols = lowEndDevice ? 3 : 6;
    const rows = lowEndDevice ? 3 : 5;
    const cw = width / cols;
    const ch = height / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const cx = (c + 0.5) * cw;
        const cy = (r + 0.5) * ch;
        const dx = cx - originX;
        const dy = cy - originY;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 260 + Math.random() * 420;
        const pts = [
          [-cw * (0.45 + Math.random() * 0.2), -ch * (0.4 + Math.random() * 0.2)],
          [cw * (0.42 + Math.random() * 0.2), -ch * (0.35 + Math.random() * 0.25)],
          [cw * (0.38 + Math.random() * 0.25), ch * (0.45 + Math.random() * 0.2)],
          [-cw * (0.45 + Math.random() * 0.2), ch * (0.4 + Math.random() * 0.2)],
        ];
        out.push({
          x: cx,
          y: cy,
          vx: (dx / dist) * speed + (Math.random() - 0.5) * 140,
          vy: (dy / dist) * speed - 60 + Math.random() * 140,
          rot: 0,
          vRot: (Math.random() - 0.5) * 5.2,
          pts,
          alpha: 0.92,
        });
      }
    }
    return out;
  }

  function triggerShatter(originX, originY) {
    shattering = true;
    overlay.classList.add("is-shattering");
    audio.playShatter();
    if (reducedMotion || !ctx) {
      finishIntro();
      return;
    }

    shards = buildShards(originX, originY);
    const start = performance.now();
    const duration = lowEndDevice ? 550 : 950;

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const dt = 0.016;
      ctx.clearRect(0, 0, width, height);
      for (const s of shards) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 420 * dt;
        s.rot += s.vRot * dt;
        s.alpha = Math.max(0, 0.92 * (1 - Math.pow(t, 1.35)));
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = "rgba(42, 22, 36, 0.85)";
        ctx.strokeStyle = "rgba(255, 232, 240, 0.72)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        s.pts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (t < 1 && !finished) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        finishIntro();
      }
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function finishIntro() {
    if (finished) return;
    finished = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
    overlay.removeEventListener("pointerdown", handleTap);
    unsubscribeLanguage();
    audio.dispose();
    overlay.classList.add("is-leaving");
    window.setTimeout(() => {
      overlay.remove();
      if (typeof onComplete === "function") onComplete();
    }, reducedMotion ? 10 : 260);
  }

  function handleTap(ev) {
    if (shattering || finished) return;
    if (ev.target?.closest?.(".gbi-controls")) return;
    const now = performance.now();
    if (now - lastTapAt < 110) return; // guard accidental duplicate triggers
    lastTapAt = now;

    if (reducedMotion) {
      finishIntro();
      return;
    }

    taps += 1;
    const strength = taps / cfg.tapsRequired;
    dots.forEach((d, idx) => d.classList.toggle("is-filled", idx < taps));

    if (taps >= cfg.tapsRequired) {
      triggerShatter(ev.clientX || width / 2, ev.clientY || height / 2);
      return;
    }

    audio.playCrack(strength);
    addCracksAt(ev.clientX || width / 2, ev.clientY || height / 2, strength);
    drawGlassAndCracks();

    const remaining = cfg.tapsRequired - taps;
    hintEl.textContent = remaining === 1
      ? t("glassIntro.lastTap")
      : t("glassIntro.tapsRemaining", { count: remaining });
    overlay.classList.remove("is-shaking");
    // Re-trigger micro-shake cleanly via rAF
    window.requestAnimationFrame(() => overlay.classList.add("is-shaking"));
  }

  try {
    unsubscribeLanguage = onLanguageChange(updateLanguage);
    document.body.append(overlay);
    resize();
    const blockSelection = (ev) => {
      if (ev.target?.closest?.("button")) return;
      ev.preventDefault();
      window.getSelection?.()?.removeAllRanges?.();
    };
    window.addEventListener("resize", resize);
    overlay.addEventListener("pointerdown", handleTap);
    overlay.addEventListener("mousedown", blockSelection);
    overlay.addEventListener("selectstart", blockSelection);
    overlay.addEventListener("contextmenu", blockSelection);
  } catch {
    finishIntro();
    return null;
  }

  return { finish: finishIntro };
}
