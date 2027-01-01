/**
 * LOVELY MEMORIES — Photorealistic 3D Crystal Glass Shatter Intro
 * - Zero-dependency high-DPI 2D/3D-projected Canvas crystal physics engine
 * - Thick beveled glass surface with pointer-reactive Fresnel sheen & dust motes
 * - Multi-stage sequence: Impact flash → Branching curved hairline cracks →
 *   Structural tension failure → Irregular radial 3D polygonal shards with
 *   extruded thickness edges, chromatic rim tint & dynamic specular glint →
 *   Cinematic slow-motion variable time scale → Gravity fall & clean reveal
 * - Multi-layer synchronized Web Audio crystal sound design (mute-aware)
 * - Respects prefers-reduced-motion, low-end budgets, safe-area & keyboard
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

function getThemePalette() {
  const theme = document.documentElement?.getAttribute("data-theme") || "deep-wine";
  if (theme === "warm-cream") {
    return {
      isLight: true,
      shardFill: [252, 245, 242],
      shardRim: [142, 59, 79],
      edgeShade: [110, 62, 76],
      crackCore: "rgba(92, 42, 56, ",
      crackGlow: "rgba(255, 255, 255, 0.72)",
      glint: [255, 255, 255],
      dispA: "rgba(181, 93, 110, ",
      dispB: "rgba(130, 185, 225, ",
      dust: "rgba(255, 250, 248, ",
    };
  }
  if (theme === "starlit-sapphire" || theme === "midnight-navy") {
    return {
      isLight: false,
      shardFill: [186, 214, 248],
      shardRim: [238, 246, 255],
      edgeShade: [14, 34, 64],
      crackCore: "rgba(242, 248, 255, ",
      crackGlow: "rgba(232, 196, 104, 0.42)",
      glint: [255, 246, 222],
      dispA: "rgba(130, 218, 255, ",
      dispB: "rgba(232, 196, 104, ",
      dust: "rgba(232, 242, 255, ",
    };
  }
  return {
    isLight: false,
    shardFill: [242, 224, 232],
    shardRim: [255, 244, 246],
    edgeShade: [46, 16, 28],
    crackCore: "rgba(255, 246, 248, ",
    crackGlow: "rgba(232, 196, 162, 0.45)",
    glint: [255, 244, 230],
    dispA: "rgba(165, 224, 255, ",
    dispB: "rgba(232, 196, 162, ",
    dust: "rgba(255, 242, 238, ",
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

  function makeNoiseBuffer(audio, duration, exponent) {
    const len = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, len, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      const env = Math.pow(1 - i / len, exponent);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  function playCrack(intensity = 0.5) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;

    // Layer 1: Crisp contact snap
    const snap = audio.createBufferSource();
    snap.buffer = makeNoiseBuffer(audio, 0.045, 3.8);
    const snapFilter = audio.createBiquadFilter();
    snapFilter.type = "highpass";
    snapFilter.frequency.setValueAtTime(3200 + intensity * 1400, now);
    const snapGain = audio.createGain();
    snapGain.gain.setValueAtTime(0.2 + intensity * 0.14, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    snap.connect(snapFilter).connect(snapGain).connect(audio.destination);
    snap.start(now);
    snap.stop(now + 0.05);

    // Layer 2: Short crack propagation grit
    const grit = audio.createBufferSource();
    grit.buffer = makeNoiseBuffer(audio, 0.11 + intensity * 0.08, 2.4);
    const gritFilter = audio.createBiquadFilter();
    gritFilter.type = "bandpass";
    gritFilter.frequency.setValueAtTime(2200 + intensity * 2000, now + 0.015);
    gritFilter.Q.value = 3.6;
    const gritGain = audio.createGain();
    gritGain.gain.setValueAtTime(0.11 + intensity * 0.1, now + 0.015);
    gritGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    grit.connect(gritFilter).connect(gritGain).connect(audio.destination);
    grit.start(now + 0.015);
    grit.stop(now + 0.2);

    // Layer 3: Subtle high-frequency crystal ping
    const osc = audio.createOscillator();
    const oscGain = audio.createGain();
    osc.type = "sine";
    const freq = 2400 + Math.random() * 1400 + intensity * 600;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.68, now + 0.09);
    oscGain.gain.setValueAtTime(0.045, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
    osc.connect(oscGain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function playShatter() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;

    // Layer 1: Sharp impact transient
    const impact = audio.createBufferSource();
    impact.buffer = makeNoiseBuffer(audio, 0.08, 2.8);
    const impFilter = audio.createBiquadFilter();
    impFilter.type = "highpass";
    impFilter.frequency.setValueAtTime(2800, now);
    const impGain = audio.createGain();
    impGain.gain.setValueAtTime(0.38, now);
    impGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    impact.connect(impFilter).connect(impGain).connect(audio.destination);
    impact.start(now);
    impact.stop(now + 0.085);

    // Layer 2: Wide crystal shatter burst
    const body = audio.createBufferSource();
    body.buffer = makeNoiseBuffer(audio, 0.92, 1.85);
    const bodyFilter = audio.createBiquadFilter();
    bodyFilter.type = "bandpass";
    bodyFilter.frequency.setValueAtTime(3400, now);
    bodyFilter.frequency.exponentialRampToValueAtTime(1600, now + 0.85);
    bodyFilter.Q.value = 0.85;
    const bodyGain = audio.createGain();
    bodyGain.gain.setValueAtTime(0.3, now + 0.02);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.94);
    body.connect(bodyFilter).connect(bodyGain).connect(audio.destination);
    body.start(now + 0.02);
    body.stop(now + 0.96);

    // Layer 3: Cascading high-frequency glass tinkles synchronized to slow-mo tumble
    for (let k = 0; k < 12; k += 1) {
      const startOffset = 0.05 + k * 0.068 + Math.random() * 0.05;
      const t0 = now + startOffset;
      const dur = 0.14 + Math.random() * 0.22;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = k % 3 === 0 ? "triangle" : "sine";
      const baseFreq = 2100 + Math.random() * 3400;
      osc.frequency.setValueAtTime(baseFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (0.94 + Math.random() * 0.08), t0 + dur);
      const amp = (0.048 - k * 0.0028) * (0.65 + Math.random() * 0.6);
      g.gain.setValueAtTime(Math.max(0.008, amp), t0);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      osc.connect(g).connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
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

function rotatePoint3D(px, py, pz, rx, ry, rz) {
  // Rotate around Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  let x = px * cz - py * sz;
  let y = px * sz + py * cz;
  let z = pz;
  // Rotate around X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  y = y1;
  z = z1;
  // Rotate around Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x * cy + z * sy;
  const z2 = -x * sy + z * cy;
  return [x2, y, z2];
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
  const palette = getThemePalette();
  const audio = createGlassAudio();

  let taps = 0;
  let shattering = false;
  let finished = false;
  let lastTapAt = 0;
  let rafId = 0;
  let pausedAt = 0;
  let totalPausedMs = 0;
  let pointerX = 0.32;
  let pointerY = 0.25;
  let unsubscribeLanguage = () => {};

  const crackBranches = [];
  const impactPoints = [];
  let shards = [];
  let dustParticles = [];
  let ambientMotes = [];
  let shockwave = null;

  const overlay = document.createElement("div");
  overlay.id = "glass-break-intro";
  overlay.className = "gbi-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", cfg.title);
  overlay.tabIndex = 0;

  const bevelFrame = document.createElement("div");
  bevelFrame.className = "gbi-bevel-frame";
  bevelFrame.setAttribute("aria-hidden", "true");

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
  overlay.append(canvas, bevelFrame, copy, controls);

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

  function initAmbientMotes() {
    const count = lowEndDevice ? 10 : 22;
    ambientMotes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.4,
      a: 0.08 + Math.random() * 0.2,
    }));
  }

  function resize() {
    const dpr = lowEndDevice ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!ambientMotes.length) initAmbientMotes();
      if (!shattering) drawGlassAndCracks();
    }
  }

  function spawnBranch(x, y, baseAngle, totalLen, depth, strength) {
    const segments = [];
    let cx = x;
    let cy = y;
    let angle = baseAngle;
    const steps = depth === 0 ? (6 + Math.floor(Math.random() * 5)) : (3 + Math.floor(Math.random() * 3));
    const stepLen = totalLen / steps;
    for (let s = 0; s < steps; s += 1) {
      const curveJitter = depth === 0 ? 0.34 : 0.42;
      angle += (Math.random() - 0.5) * curveJitter;
      const nx = cx + Math.cos(angle) * stepLen * (0.68 + Math.random() * 0.62);
      const ny = cy + Math.sin(angle) * stepLen * (0.68 + Math.random() * 0.62);
      segments.push([cx, cy, nx, ny]);
      // Recursive secondary fork for authentic tempered glass branching
      if (depth < 2 && s > 0 && Math.random() < (depth === 0 ? 0.44 : 0.28)) {
        const forkDir = Math.random() < 0.5 ? -1 : 1;
        spawnBranch(
          nx,
          ny,
          angle + forkDir * (0.45 + Math.random() * 0.55),
          totalLen * (0.36 + Math.random() * 0.28),
          depth + 1,
          strength * 0.72,
        );
      }
      cx = nx;
      cy = ny;
    }
    crackBranches.push({
      segments,
      width: depth === 0 ? (1.2 + strength * 0.8) : (depth === 1 ? 0.85 : 0.5),
      alpha: (depth === 0 ? 0.62 : 0.38) + strength * 0.28,
      depth,
    });
  }

  function addCracksAt(x, y, strength) {
    impactPoints.push({ x, y, strength, flash: 1 });
    const count = lowEndDevice ? 5 : (7 + Math.floor(strength * 6));
    const maxLen = Math.hypot(width, height) * (0.13 + strength * 0.24);
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.52;
      spawnBranch(x, y, angle, maxLen * (0.55 + Math.random() * 0.7), 0, strength);
    }
    // Delicate concentric tempered-glass stress arc
    const arcRadius = 18 + strength * 34;
    const arcCount = 2 + Math.floor(strength * 2);
    for (let a = 0; a < arcCount; a += 1) {
      const r = arcRadius * (0.6 + a * 0.58);
      const startA = Math.random() * Math.PI * 2;
      const span = 0.55 + Math.random() * 1.1;
      const segs = [];
      const steps = 5;
      for (let s = 0; s < steps; s += 1) {
        const a0 = startA + (span * s) / steps;
        const a1 = startA + (span * (s + 1)) / steps;
        const j0 = (Math.random() - 0.5) * 4;
        const j1 = (Math.random() - 0.5) * 4;
        segs.push([
          x + Math.cos(a0) * (r + j0),
          y + Math.sin(a0) * (r + j0),
          x + Math.cos(a1) * (r + j1),
          y + Math.sin(a1) * (r + j1),
        ]);
      }
      crackBranches.push({ segments: segs, width: 0.75, alpha: 0.42 + strength * 0.25, depth: 1 });
    }
  }

  function drawGlassAndCracks() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // 1. Subtle pointer-reactive diagonal Fresnel reflection across thick glass
    const gx = width * pointerX;
    const gy = height * pointerY;
    const sheen = ctx.createLinearGradient(gx - width * 0.45, gy - height * 0.45, gx + width * 0.55, gy + height * 0.55);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(0.38, palette.isLight ? "rgba(255, 255, 255, 0.28)" : "rgba(255, 255, 255, 0.08)");
    sheen.addColorStop(0.47, palette.isLight ? "rgba(255, 255, 255, 0.06)" : "rgba(210, 232, 255, 0.04)");
    sheen.addColorStop(0.56, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);

    // 2. Ambient dust motes illuminated softly inside the room
    for (const m of ambientMotes) {
      ctx.fillStyle = `${palette.dust}${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Branching hairline cracks with specular double-edge
    for (const branch of crackBranches) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // Subtle refracted shadow/dispersion offset
      ctx.strokeStyle = `${palette.dispA}${Math.min(0.32, branch.alpha * 0.4)})`;
      ctx.lineWidth = branch.width + 0.8;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of branch.segments) {
        ctx.moveTo(x1 + 0.7, y1 + 0.7);
        ctx.lineTo(x2 + 0.7, y2 + 0.7);
      }
      ctx.stroke();

      // Core bright hairline fracture
      ctx.strokeStyle = `${palette.crackCore}${Math.min(0.96, branch.alpha)})`;
      ctx.lineWidth = branch.width;
      if (!lowEndDevice && branch.depth === 0) {
        ctx.shadowColor = palette.crackGlow;
        ctx.shadowBlur = 5;
      }
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of branch.segments) {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Local contact flash + radial stress ring at every tap origin
    for (const pt of impactPoints) {
      const radius = 26 + pt.strength * 42;
      const rGrad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, radius);
      rGrad.addColorStop(0, `rgba(255, 255, 255, ${0.42 + pt.strength * 0.25})`);
      rGrad.addColorStop(0.28, `${palette.dispB}0.16)`);
      rGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Generates authentic irregular radial-ring polygonal crystal shards centered on
   * the exact impact coordinate (large plates, medium wedges, small edge splinters).
   */
  function buildRadialShards(originX, originY) {
    const out = [];
    const maxR = Math.hypot(
      Math.max(originX, width - originX),
      Math.max(originY, height - originY),
    ) * 1.12;

    const ringCount = lowEndDevice ? 4 : 6;
    const baseSectors = lowEndDevice ? 10 : 16;
    const rings = [];

    for (let r = 0; r <= ringCount; r += 1) {
      const frac = r / ringCount;
      const radius = maxR * Math.pow(frac, 1.38);
      const count = r === 0 ? 1 : baseSectors;
      const pts = [];
      for (let i = 0; i < count; i += 1) {
        if (r === 0) {
          pts.push([originX, originY]);
        } else {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * (Math.PI / count) * 0.62;
          const jitterR = radius * (0.82 + Math.random() * 0.34);
          pts.push([
            originX + Math.cos(angle) * jitterR,
            originY + Math.sin(angle) * jitterR,
          ]);
        }
      }
      rings.push(pts);
    }

    const pushShard = (worldPoly, ringFrac) => {
      let cx = 0;
      let cy = 0;
      for (const [px, py] of worldPoly) { cx += px; cy += py; }
      cx /= worldPoly.length;
      cy /= worldPoly.length;

      // Skip completely off-screen shards
      if (cx < -width * 0.25 || cx > width * 1.25 || cy < -height * 0.25 || cy > height * 1.25) return;

      const localPts = worldPoly.map(([px, py]) => [px - cx, py - cy]);
      const dx = cx - originX;
      const dy = cy - originY;
      const dist = Math.hypot(dx, dy) || 1;
      const nearFactor = Math.max(0.25, 1 - ringFrac * 0.65);
      const speed = (180 + Math.random() * 440) * (0.65 + nearFactor * 0.75);
      const zVel = 120 + Math.random() * 280 * nearFactor;
      const sizeMetric = Math.max(18, Math.min(180, Math.hypot(localPts[0][0], localPts[0][1]) * 1.6));
      const inertia = Math.min(1.4, Math.max(0.45, 75 / sizeMetric));

      out.push({
        x: cx,
        y: cy,
        z: 0,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 95,
        vy: (dy / dist) * speed - (65 + Math.random() * 140),
        vz: zVel,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: (Math.random() - 0.5) * 5.2 * inertia,
        vry: (Math.random() - 0.5) * 5.8 * inertia,
        vrz: (Math.random() - 0.5) * 3.8 * inertia,
        thickness: 4 + Math.random() * 6,
        pts: localPts,
        tintOffset: (Math.random() - 0.5) * 0.14,
        alpha: 0.96,
      });
    };

    for (let r = 0; r < ringCount; r += 1) {
      const ringFrac = r / ringCount;
      for (let i = 0; i < baseSectors; i += 1) {
        const next = (i + 1) % baseSectors;
        if (r === 0) {
          pushShard([rings[0][0], rings[1][i], rings[1][next]], ringFrac);
        } else {
          // Randomly split ~40% of quads diagonally into sharper crystal wedges
          if (Math.random() < 0.42) {
            pushShard([rings[r][i], rings[r + 1][i], rings[r + 1][next]], ringFrac);
            pushShard([rings[r][i], rings[r + 1][next], rings[r][next]], ringFrac);
          } else {
            pushShard([rings[r][i], rings[r + 1][i], rings[r + 1][next], rings[r][next]], ringFrac);
          }
        }
      }
    }

    // Fine crystalline dust & micro-splinters emerging from impact zone
    const dustCount = lowEndDevice ? 22 : 52;
    dustParticles = Array.from({ length: dustCount }, () => {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 480;
      return {
        x: originX + (Math.random() - 0.5) * 26,
        y: originY + (Math.random() - 0.5) * 26,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        r: 1 + Math.random() * 2.6,
        alpha: 0.85,
        sparkle: Math.random() * Math.PI * 2,
      };
    });

    return out;
  }

  function triggerShatter(originX, originY) {
    shattering = true;
    overlay.classList.remove("is-shaking");
    overlay.classList.add("is-shattering", "is-impact-heavy");
    audio.playShatter();
    if (reducedMotion || !ctx) {
      finishIntro();
      return;
    }

    shards = buildRadialShards(originX, originY);
    shockwave = { x: originX, y: originY, r: 6, alpha: 0.85 };
    const start = performance.now();
    const duration = lowEndDevice ? 980 : 1850;
    let lastNow = start;

    function frame(now) {
      if (finished) return;
      if (pausedAt) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      const elapsed = now - start - totalPausedMs;
      const progress = Math.min(1, elapsed / duration);
      const rawDt = Math.min(0.032, Math.max(0.008, (now - lastNow) / 1000));
      lastNow = now;

      // Variable Phantom-camera slow-motion curve:
      // Fast snap (0–0.08) → dramatic slow motion (0.08–0.46) → accelerating fall (0.46–1.0)
      let timeScale = 1;
      if (progress > 0.07 && progress < 0.48) {
        const s = (progress - 0.07) / 0.41;
        timeScale = 0.26 + 0.16 * Math.sin(s * Math.PI);
      } else if (progress >= 0.48) {
        timeScale = 0.42 + (progress - 0.48) * 1.48;
      }
      const dt = rawDt * timeScale;

      ctx.clearRect(0, 0, width, height);

      // Brief optical shockwave ring expanding from impact point
      if (shockwave && shockwave.alpha > 0.01) {
        shockwave.r += rawDt * Math.hypot(width, height) * 1.15;
        shockwave.alpha = Math.max(0, 0.85 * (1 - progress * 4.2));
        ctx.save();
        ctx.strokeStyle = `rgba(255, 250, 244, ${shockwave.alpha})`;
        ctx.lineWidth = 3 * shockwave.alpha + 0.6;
        ctx.beginPath();
        ctx.arc(shockwave.x, shockwave.y, shockwave.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Depth-sort shards by Z for genuine 3D overlap
      shards.sort((a, b) => a.z - b.z);

      const focal = 720;
      const [fr, fg, fb] = palette.shardFill;
      const [er, eg, eb] = palette.edgeShade;
      const [gr, gg, gb] = palette.glint;

      for (const s of shards) {
        // Air drag + realistic gravity
        const drag = Math.pow(0.92, dt * 60 * 0.12);
        s.vx *= drag;
        s.vy = s.vy * drag + 860 * dt;
        s.vz *= drag;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        s.rz += s.vrz * dt;
        s.alpha = Math.max(0, 0.96 * (1 - Math.pow(progress, 1.55)));
        if (s.alpha <= 0.01) continue;

        const scale = focal / Math.max(120, focal - Math.min(480, s.z * 0.65));
        const front = s.pts.map(([px, py]) => {
          const [rx, ry, rz] = rotatePoint3D(px, py, 0, s.rx, s.ry, s.rz);
          const p = focal / Math.max(120, focal - rz);
          return [s.x + rx * scale * p, s.y + ry * scale * p];
        });
        const back = s.pts.map(([px, py]) => {
          const [rx, ry, rz] = rotatePoint3D(px, py, -s.thickness, s.rx, s.ry, s.rz);
          const p = focal / Math.max(120, focal - rz);
          return [s.x + rx * scale * p, s.y + ry * scale * p];
        });

        // Compute dynamic face normal lighting for real Fresnel glint
        const [nx, ny, nz] = rotatePoint3D(0, 0, 1, s.rx, s.ry, s.rz);
        const lightDot = Math.abs(nx * -0.45 + ny * -0.6 + nz * 0.66);
        const specular = Math.pow(lightDot, 5);
        const fresnel = Math.pow(1 - Math.min(1, Math.abs(nz)), 2.2);

        ctx.save();
        ctx.globalAlpha = s.alpha;

        // 1. Extruded glass thickness edge wall
        ctx.fillStyle = `rgba(${er}, ${eg}, ${eb}, ${0.32 + fresnel * 0.25})`;
        for (let i = 0; i < front.length; i += 1) {
          const next = (i + 1) % front.length;
          ctx.beginPath();
          ctx.moveTo(front[i][0], front[i][1]);
          ctx.lineTo(front[next][0], front[next][1]);
          ctx.lineTo(back[next][0], back[next][1]);
          ctx.lineTo(back[i][0], back[i][1]);
          ctx.closePath();
          ctx.fill();
        }

        // 2. Transparent crystal shard body with refractive gradient
        let minY = Infinity;
        let maxY = -Infinity;
        for (const [, py] of front) {
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        const grad = ctx.createLinearGradient(s.x - 30, minY, s.x + 30, maxY);
        const baseAlpha = Math.max(0.12, Math.min(0.62, 0.2 + s.tintOffset + fresnel * 0.26));
        grad.addColorStop(0, `rgba(${gr}, ${gg}, ${gb}, ${Math.min(0.86, baseAlpha + specular * 0.58)})`);
        grad.addColorStop(0.55, `rgba(${fr}, ${fg}, ${fb}, ${baseAlpha})`);
        grad.addColorStop(1, `rgba(${er}, ${eg}, ${eb}, ${baseAlpha * 0.65})`);

        ctx.beginPath();
        front.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // 3. Subtle chromatic dispersion rim split on catching light
        if (specular > 0.22 || fresnel > 0.45) {
          ctx.strokeStyle = `${palette.dispA}${Math.min(0.75, 0.25 + specular * 0.5)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // 4. Razor-sharp beveled crystal highlight edge
        ctx.strokeStyle = `rgba(${palette.shardRim[0]}, ${palette.shardRim[1]}, ${palette.shardRim[2]}, ${Math.min(0.95, 0.48 + specular * 0.5 + fresnel * 0.3)})`;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        ctx.restore();
      }

      // Sparkling crystalline dust particles
      for (const p of dustParticles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.sparkle += dt * 12;
        const twinkle = 0.5 + 0.5 * Math.sin(p.sparkle);
        p.alpha = Math.max(0, 0.85 * (1 - Math.pow(progress, 1.3)));
        if (p.alpha <= 0.01) continue;
        ctx.fillStyle = `${palette.dust}${p.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.7 + twinkle * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        finishIntro();
      }
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      pausedAt = performance.now();
    } else if (pausedAt) {
      totalPausedMs += performance.now() - pausedAt;
      pausedAt = 0;
    }
  }

  function handlePointerMove(ev) {
    if (shattering || finished || lowEndDevice) return;
    pointerX = Math.max(0, Math.min(1, ev.clientX / Math.max(1, width)));
    pointerY = Math.max(0, Math.min(1, ev.clientY / Math.max(1, height)));
    drawGlassAndCracks();
  }

  function handleKeyDown(ev) {
    if (ev.key === "Enter" || ev.key === " ") {
      if (ev.target?.closest?.("button")) return;
      ev.preventDefault();
      handleTap({ clientX: width / 2, clientY: height / 2, target: overlay });
    }
  }

  function finishIntro() {
    if (finished) return;
    finished = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    overlay.removeEventListener("pointerdown", handleTap);
    overlay.removeEventListener("pointermove", handlePointerMove);
    overlay.removeEventListener("keydown", handleKeyDown);
    unsubscribeLanguage();
    audio.dispose();
    overlay.classList.add("is-leaving");
    window.setTimeout(() => {
      overlay.remove();
      if (typeof onComplete === "function") onComplete();
    }, reducedMotion ? 10 : 320);
  }

  function handleTap(ev) {
    if (shattering || finished) return;
    if (ev.target?.closest?.(".gbi-controls")) return;
    const now = performance.now();
    if (now - lastTapAt < 110) return;
    lastTapAt = now;

    if (reducedMotion) {
      finishIntro();
      return;
    }

    taps += 1;
    const strength = taps / cfg.tapsRequired;
    dots.forEach((d, idx) => d.classList.toggle("is-filled", idx < taps));

    const ix = Number.isFinite(ev.clientX) && ev.clientX > 0 ? ev.clientX : width / 2;
    const iy = Number.isFinite(ev.clientY) && ev.clientY > 0 ? ev.clientY : height / 2;

    if (taps >= cfg.tapsRequired) {
      triggerShatter(ix, iy);
      return;
    }

    audio.playCrack(strength);
    addCracksAt(ix, iy, strength);
    drawGlassAndCracks();

    const remaining = cfg.tapsRequired - taps;
    hintEl.textContent = remaining === 1
      ? t("glassIntro.lastTap")
      : t("glassIntro.tapsRemaining", { count: remaining });
    overlay.classList.remove("is-shaking");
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
    document.addEventListener("visibilitychange", handleVisibilityChange);
    overlay.addEventListener("pointerdown", handleTap);
    overlay.addEventListener("pointermove", handlePointerMove, { passive: true });
    overlay.addEventListener("keydown", handleKeyDown);
    overlay.addEventListener("mousedown", blockSelection);
    overlay.addEventListener("selectstart", blockSelection);
    overlay.addEventListener("contextmenu", blockSelection);
  } catch {
    finishIntro();
    return null;
  }

  return { finish: finishIntro };
}
