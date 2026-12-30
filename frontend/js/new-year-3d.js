/**
 * Real-Time 3D New Year Surprise Graphics Simulator
 * Zero external dependencies — perspective-projected 3D HTML5 Canvas engine:
 * - Rotating 3D starfield nebula with parallax depth
 * - Floating warm 3D sky lanterns / glowing embers
 * - Dual tilted 3D orbital golden halos
 * - 3D firework shells bursting into tilted 3D hearts, Fibonacci spheres, and willow cascades
 * - Expanding 3D shockwave flash rings + 4-point starburst sparkle flares
 * - Real 3D tumbling metallic confetti quads
 * - Interactive tap/pointer 3D firework launches, camera parallax & tactile haptic vibrations
 * - Safe fallback labels, low-power mobile tuning, reduced-motion support & clean teardown
 */
import { playSoftChime, playHeartPop } from "./sfx.js";
import { t } from "./i18n.js";
import {
  isHapticsSupported,
  isHapticsEnabled,
  setHapticsEnabled,
  hapticBurst,
  hapticCelebration,
  hapticTap,
} from "./haptics.js";

const PALETTE = [
  "#f4d4a8", // champagne gold
  "#e8c4a2", // warm gold
  "#f39ab0", // dusty rose glow
  "#d94b6b", // velvet wine rose
  "#fff5ea", // soft ivory sparkle
  "#ffd9a0", // amber starlight
];

function label(key, vars, fallback) {
  const val = t(key, vars);
  if (!val || val === key || val.startsWith("recipient.newYear")) {
    return fallback.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars?.[k] != null ? String(vars[k]) : ""));
  }
  return val;
}

function detectLowPower() {
  if (typeof window === "undefined") return false;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const narrow = window.innerWidth < 640;
  const lowCpu = typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4;
  const lowMem = typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4;
  return coarse || narrow || lowCpu || lowMem;
}

export function getNewYearNumber() {
  const now = new Date();
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

function project3D(x, y, z, cx, cy, focal, sinY, cosY, sinX, cosX) {
  const rx1 = x * cosY - z * sinY;
  const rz1 = x * sinY + z * cosY;
  const ry2 = y * cosX - rz1 * sinX;
  const rz2 = y * sinX + rz1 * cosX;
  const depth = focal + rz2;
  if (depth <= 40) return null;
  const scale = focal / depth;
  return { x: cx + rx1 * scale, y: cy + ry2 * scale, scale, z: rz2 };
}

function createStar(spread = 900) {
  return {
    x: (Math.random() - 0.5) * spread * 2,
    y: (Math.random() - 0.5) * spread * 1.4,
    z: Math.random() * 1400 - 300,
    size: 0.9 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2,
    speed: 14 + Math.random() * 28,
    color: Math.random() > 0.35 ? "#fff6ec" : PALETTE[Math.floor(Math.random() * 3)],
  };
}

function createLantern(width, height) {
  return {
    x: (Math.random() - 0.5) * Math.max(460, width * 0.92) * 1.8,
    y: height * 0.55 - Math.random() * height * 1.15,
    z: 60 + Math.random() * 680,
    vy: 14 + Math.random() * 20,
    sway: Math.random() * Math.PI * 2,
    size: 4.5 + Math.random() * 4.5,
  };
}

function createConfettiPiece(width) {
  const spread = Math.max(420, width * 0.72);
  return {
    x: (Math.random() - 0.5) * spread * 2,
    y: -380 - Math.random() * 320,
    z: (Math.random() - 0.5) * 620,
    vx: (Math.random() - 0.5) * 34,
    vy: 52 + Math.random() * 58,
    vz: (Math.random() - 0.5) * 24,
    rx: Math.random() * Math.PI * 2,
    ry: Math.random() * Math.PI * 2,
    vrx: (Math.random() - 0.5) * 3.8,
    vry: (Math.random() - 0.5) * 3.4,
    w: 7 + Math.random() * 6,
    h: 4 + Math.random() * 4,
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    sway: Math.random() * Math.PI * 2,
  };
}

function drawSparkleFlare(ctx, x, y, r, color, alpha) {
  const arm = r * 3.1;
  ctx.save();
  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, r * 0.35);
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.stroke();
  ctx.restore();
}

export function launchNewYear3DSurprise({ onClose, onOpenLetter, recipientName = "" } = {}) {
  document.querySelector(".ny3d-overlay")?.remove();

  const year = getNewYearNumber();
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const overlay = document.createElement("div");
  overlay.className = "ny3d-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "ny3d-title");
  overlay.dataset.year = String(year);

  const canvas = document.createElement("canvas");
  canvas.className = "ny3d-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const topControls = document.createElement("div");
  topControls.className = "ny3d-top-controls";

  let hapticsBtn = null;
  if (isHapticsSupported()) {
    hapticsBtn = document.createElement("button");
    hapticsBtn.type = "button";
    hapticsBtn.className = "ny3d-haptics-toggle";
    const syncHapticsLabel = () => {
      const on = isHapticsEnabled();
      hapticsBtn.setAttribute("aria-pressed", String(on));
      hapticsBtn.textContent = on
        ? label("recipient.newYearVibrateOn", {}, "Vibrate: On")
        : label("recipient.newYearVibrateOff", {}, "Vibrate: Off");
    };
    syncHapticsLabel();
    hapticsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const next = setHapticsEnabled(!isHapticsEnabled());
      syncHapticsLabel();
      if (next) hapticTap();
    });
    topControls.append(hapticsBtn);
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "ny3d-close";
  closeBtn.setAttribute("aria-label", label("recipient.newYearClose", {}, "Close New Year surprise"));
  closeBtn.textContent = "×";
  topControls.append(closeBtn);

  const card = document.createElement("div");
  card.className = "ny3d-card";

  const eyebrow = document.createElement("p");
  eyebrow.className = "ny3d-eyebrow";
  eyebrow.textContent = label("recipient.newYearEyebrow", {}, "A Special Surprise for You");

  const yearEl = document.createElement("div");
  yearEl.className = "ny3d-year";
  yearEl.setAttribute("aria-hidden", "true");
  yearEl.textContent = String(year);

  const title = document.createElement("h2");
  title.id = "ny3d-title";
  title.className = "ny3d-title";
  title.textContent = recipientName
    ? label("recipient.newYearTitleNamed", { year, name: recipientName }, "Happy New Year {{year}}, {{name}}")
    : label("recipient.newYearTitle", { year }, "Happy New Year {{year}}");

  const message = document.createElement("p");
  message.className = "ny3d-message";
  message.textContent = label(
    "recipient.newYearMessage",
    {},
    "May every single moment of this year feel warm, bright, and full of love — right beside me.",
  );

  const hint = document.createElement("p");
  hint.className = "ny3d-hint";
  hint.textContent = label(
    "recipient.newYearTapHint",
    {},
    "Tap anywhere in the sky for 3D fireworks & gentle vibrations",
  );

  const actions = document.createElement("div");
  actions.className = "ny3d-actions";

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "ny3d-btn-primary";
  openBtn.textContent = label("recipient.newYearOpenLetter", {}, "Open Love Letter");

  const launchBtn = document.createElement("button");
  launchBtn.type = "button";
  launchBtn.className = "ny3d-btn-ghost";
  launchBtn.textContent = label("recipient.newYearLaunchBtn", {}, "Launch firework");

  actions.append(openBtn, launchBtn);
  card.append(eyebrow, yearEl, title, message, actions, hint);
  overlay.append(canvas, topControls, card);
  document.body.append(overlay);

  requestAnimationFrame(() => overlay.classList.add("is-visible"));
  openBtn.focus({ preventScroll: true });

  const ctx = canvas.getContext("2d", { alpha: true });
  const lowPower = detectLowPower();
  const maxParticles = lowPower ? 400 : 860;
  const maxShockwaves = lowPower ? 6 : 12;
  const maxDpr = lowPower ? 1.5 : 2;
  const orbitalCount = lowPower ? 14 : 26;
  const burstScale = lowPower ? 0.65 : 1;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const focal = 620;

  let rafId = null;
  let destroyed = false;
  let pausedForHidden = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let nextAutoBurst = 0.7;
  let burstCounter = 0;

  let targetRotY = 0;
  let targetRotX = 0;
  let camRotY = 0;
  let camRotX = 0;

  const stars = Array.from({ length: lowPower ? 95 : 210 }, () => createStar(lowPower ? 620 : 940));
  const lanterns = Array.from({ length: lowPower ? 8 : 16 }, () => createLantern(width, height));
  const confetti = Array.from({ length: lowPower ? 28 : 66 }, () => createConfettiPiece(width));
  const rockets = [];
  const particles = [];
  const shockwaves = [];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  function spawnShockwave(x, y, z, color) {
    if (shockwaves.length >= maxShockwaves) shockwaves.shift();
    shockwaves.push({ x, y, z, color, life: 0, maxLife: 0.72, radius: 18 });
  }

  function spawnBurst3D(ox, oy, oz, forcedMode = null) {
    const mode = forcedMode || (burstCounter % 3 === 1 ? "heart" : burstCounter % 3 === 2 ? "willow" : "sphere");
    burstCounter += 1;
    const baseColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const secondary = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const rawCount = mode === "heart" ? 76 : mode === "willow" ? 60 : 84;
    const count = Math.max(30, Math.round(rawCount * burstScale));

    spawnShockwave(ox, oy, oz, baseColor);

    const tiltY = (Math.random() - 0.5) * 0.85;
    const tiltX = (Math.random() - 0.5) * 0.45;
    const cTY = Math.cos(tiltY);
    const sTY = Math.sin(tiltY);
    const cTX = Math.cos(tiltX);
    const sTX = Math.sin(tiltX);

    for (let i = 0; i < count; i += 1) {
      if (particles.length >= maxParticles) particles.shift();

      let vx = 0;
      let vy = 0;
      let vz = 0;

      if (mode === "heart") {
        const u = (i / count) * Math.PI * 2;
        const hx = 16 * Math.sin(u) ** 3;
        const hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
        const hz = (Math.random() - 0.5) * 2.6;
        const spd = 8.4 + Math.random() * 1.4;
        const rx = hx * cTY - hz * sTY;
        const rz1 = hx * sTY + hz * cTY;
        const ry = hy * cTX - rz1 * sTX;
        const rz = hy * sTX + rz1 * cTX;
        vx = rx * spd;
        vy = ry * spd;
        vz = rz * spd;
      } else if (mode === "sphere") {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const spd = 120 + Math.random() * 98;
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = Math.sin(phi) * Math.sin(theta) * spd;
        vz = Math.cos(phi) * spd;
      } else {
        const phi = Math.random() * Math.PI;
        const theta = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 96;
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = -Math.abs(Math.cos(phi)) * spd * 0.72 - 34;
        vz = Math.sin(phi) * Math.sin(theta) * spd;
      }

      particles.push({
        x: ox,
        y: oy,
        z: oz,
        vx,
        vy,
        vz,
        prevX: ox,
        prevY: oy,
        prevZ: oz,
        life: 0,
        maxLife: mode === "willow" ? 2.15 + Math.random() * 0.85 : 1.5 + Math.random() * 0.7,
        size: mode === "heart" ? 3.1 : 2.4 + Math.random() * 1.7,
        color: i % 3 === 0 ? secondary : baseColor,
        gravity: mode === "willow" ? 132 : mode === "heart" ? 32 : 70,
        drag: mode === "willow" ? 0.962 : 0.974,
        twinkle: Math.random() * Math.PI * 2,
        sparkle: i % 9 === 0,
      });
    }
  }

  function launchRocket(targetScreenX = null, targetScreenY = null) {
    const spreadX = Math.max(200, Math.min(460, width * 0.42));
    const tx = targetScreenX != null ? (targetScreenX - width / 2) * 1.08 : (Math.random() - 0.5) * spreadX * 2;
    const ty = targetScreenY != null ? (targetScreenY - height / 2) * 0.95 : -height * (0.1 + Math.random() * 0.28);
    const tz = (Math.random() - 0.5) * 320;
    const startY = height * 0.58;
    rockets.push({
      x: tx * 0.88,
      y: startY,
      z: tz,
      vx: (tx - tx * 0.88) * 1.15,
      vy: -(Math.abs(startY - ty) * 1.62 + 155),
      vz: 0,
      targetY: ty,
      trail: [],
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    });
  }

  function drawBackground(cx, cy, tSec) {
    const grad = ctx.createRadialGradient(cx, cy * 0.86, 18, cx, cy, Math.max(width, height) * 0.8);
    const pulse = 0.08 + Math.sin(tSec * 1.15) * 0.03;
    grad.addColorStop(0, `rgba(128, 44, 74, ${0.52 + pulse})`);
    grad.addColorStop(0.42, "rgba(28, 12, 24, 0.92)");
    grad.addColorStop(1, "rgba(7, 3, 9, 0.99)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function drawLanterns(cx, cy, dt, tSec, sinY, cosY, sinX, cosX) {
    for (let i = 0; i < lanterns.length; i += 1) {
      const lt = lanterns[i];
      lt.y -= lt.vy * dt;
      lt.x += Math.sin(tSec * 0.7 + lt.sway) * 10 * dt;
      if (lt.y < -height * 0.68) {
        lt.y = height * 0.66;
        lt.x = (Math.random() - 0.5) * Math.max(460, width * 0.92) * 1.8;
      }
      const p = project3D(lt.x, lt.y, lt.z, cx, cy, focal, sinY, cosY, sinX, cosX);
      if (!p) continue;
      const r = Math.max(1.8, lt.size * p.scale);
      const glow = r * 4.2;
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glow);
      grad.addColorStop(0, "rgba(255, 224, 178, 0.68)");
      grad.addColorStop(0.35, "rgba(244, 168, 122, 0.24)");
      grad.addColorStop(1, "rgba(244, 168, 122, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glow, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 245, 226, 0.9)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawOrbitalRings(cx, cy, tSec, sinY, cosY, sinX, cosX) {
    const radius = Math.min(width, height) * 0.46;
    for (let ring = 0; ring < 2; ring += 1) {
      const tilt = ring === 0 ? 0.42 : -0.36;
      const speed = ring === 0 ? 0.34 : -0.26;
      const rScale = ring === 0 ? 1 : 0.78;
      for (let i = 0; i < orbitalCount; i += 1) {
        const a = (i / orbitalCount) * Math.PI * 2 + tSec * speed;
        const x = Math.cos(a) * radius * rScale;
        const y0 = Math.sin(a) * radius * rScale * 0.28;
        const z0 = Math.sin(a) * radius * rScale;
        const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
        const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt) + 120;
        const p = project3D(x, y, z, cx, cy, focal, sinY, cosY, sinX, cosX);
        if (!p) continue;
        const alpha = Math.max(0.08, Math.min(0.65, p.scale * 0.44));
        const rad = Math.max(1.2, p.scale * (ring === 0 ? 2.7 : 2.0));
        ctx.fillStyle = ring === 0 ? `rgba(244, 212, 168, ${alpha})` : `rgba(243, 154, 176, ${alpha * 0.92})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function renderFrame(now) {
    if (destroyed || !ctx) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    camRotY += (targetRotY - camRotY) * 0.06;
    camRotX += (targetRotX - camRotX) * 0.06;
    const autoYaw = Math.sin(elapsed * 0.28) * 0.12;
    const sinY = Math.sin(camRotY + autoYaw);
    const cosY = Math.cos(camRotY + autoYaw);
    const sinX = Math.sin(camRotX);
    const cosX = Math.cos(camRotX);
    const cx = width / 2;
    const cy = height / 2;

    drawBackground(cx, cy, elapsed);

    // 1. 3D Starfield
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      s.z -= s.speed * dt;
      if (s.z < -420) {
        s.z = 1100;
        s.x = (Math.random() - 0.5) * width * 2.2;
        s.y = (Math.random() - 0.5) * height * 1.8;
      }
      const p = project3D(s.x, s.y, s.z, cx, cy, focal, sinY, cosY, sinX, cosX);
      if (!p) continue;
      const tw = 0.45 + 0.55 * Math.sin(elapsed * 2.6 + s.phase);
      const alpha = Math.max(0.08, Math.min(0.92, tw * p.scale * 0.88));
      const r = Math.max(0.6, s.size * p.scale * 1.15);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Floating warm 3D sky lanterns
    drawLanterns(cx, cy, dt, elapsed, sinY, cosY, sinX, cosX);

    // 3. 3D Orbital Golden Halos
    drawOrbitalRings(cx, cy, elapsed, sinY, cosY, sinX, cosX);

    // 4. Auto-launch 3D fireworks (occasional dual volley!)
    if (elapsed >= nextAutoBurst) {
      launchRocket();
      if (!lowPower && Math.random() > 0.62) launchRocket();
      nextAutoBurst = elapsed + (lowPower ? 1.4 : 0.95) + Math.random() * (lowPower ? 0.6 : 0.78);
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 5. Shockwave flash rings
    for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        shockwaves.splice(i, 1);
        continue;
      }
      const frac = sw.life / sw.maxLife;
      const p = project3D(sw.x, sw.y, sw.z, cx, cy, focal, sinY, cosY, sinX, cosX);
      if (!p) continue;
      const rad = (sw.radius + frac * 145) * p.scale;
      const alpha = (1 - frac) * 0.55;
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1, (1 - frac) * 3.2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.stroke();

      if (frac < 0.35) {
        const flashR = rad * 0.45;
        const fGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, flashR);
        fGrad.addColorStop(0, "rgba(255, 248, 232, 0.52)");
        fGrad.addColorStop(1, "rgba(255, 248, 232, 0)");
        ctx.globalAlpha = (1 - frac / 0.35) * 0.75;
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, flashR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Rockets ascending with trails & bright white-hot heads
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rk = rockets[i];
      rk.trail.push({ x: rk.x, y: rk.y, z: rk.z });
      if (rk.trail.length > 10) rk.trail.shift();
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      rk.vy += 170 * dt;

      for (let j = 1; j < rk.trail.length; j += 1) {
        const a = project3D(rk.trail[j - 1].x, rk.trail[j - 1].y, rk.trail[j - 1].z, cx, cy, focal, sinY, cosY, sinX, cosX);
        const b = project3D(rk.trail[j].x, rk.trail[j].y, rk.trail[j].z, cx, cy, focal, sinY, cosY, sinX, cosX);
        if (!a || !b) continue;
        const frac = j / rk.trail.length;
        ctx.strokeStyle = rk.color;
        ctx.globalAlpha = frac * 0.8;
        ctx.lineWidth = Math.max(1, b.scale * 2.8 * frac);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      const head = project3D(rk.x, rk.y, rk.z, cx, cy, focal, sinY, cosY, sinX, cosX);
      if (head) {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = "#fffaf2";
        ctx.beginPath();
        ctx.arc(head.x, head.y, Math.max(1.8, head.scale * 3.1), 0, Math.PI * 2);
        ctx.fill();
      }

      if (rk.y <= rk.targetY || rk.vy >= -24) {
        spawnBurst3D(rk.x, rk.y, rk.z);
        rockets.splice(i, 1);
      }
    }

    // 7. 3D Firework Particles (trails + bokeh core + starburst flares)
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      pt.prevX = pt.x;
      pt.prevY = pt.y;
      pt.prevZ = pt.z;

      const dragPow = Math.pow(pt.drag, dt * 60);
      pt.vx *= dragPow;
      pt.vy = pt.vy * dragPow + pt.gravity * dt;
      pt.vz *= dragPow;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;

      const p1 = project3D(pt.prevX, pt.prevY, pt.prevZ, cx, cy, focal, sinY, cosY, sinX, cosX);
      const p2 = project3D(pt.x, pt.y, pt.z, cx, cy, focal, sinY, cosY, sinX, cosX);
      if (!p1 || !p2) continue;

      const lifeLeft = 1 - pt.life / pt.maxLife;
      const flicker = 0.72 + 0.28 * Math.sin(elapsed * 20 + pt.twinkle);
      const alpha = Math.max(0, lifeLeft * flicker);
      const r = Math.max(0.9, pt.size * p2.scale * (0.4 + lifeLeft * 0.72));

      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = alpha * 0.58;
      ctx.lineWidth = Math.max(0.9, r * 0.92);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, r, 0, Math.PI * 2);
      ctx.fill();

      if (pt.sparkle && lifeLeft > 0.35 && flicker > 0.86) {
        drawSparkleFlare(ctx, p2.x, p2.y, r, "#fff9ee", alpha);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 8. Real 3D tumbling metallic confetti quads
    for (let i = 0; i < confetti.length; i += 1) {
      const c = confetti[i];
      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      c.x += (c.vx + Math.sin(elapsed * 1.4 + c.sway) * 18) * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y > height * 0.68) {
        c.y = -height * 0.62 - Math.random() * 140;
        c.x = (Math.random() - 0.5) * Math.max(420, width * 0.85) * 2;
      }

      const p = project3D(c.x, c.y, c.z, cx, cy, focal, sinY, cosY, sinX, cosX);
      if (!p) continue;
      const cw = c.w * p.scale * Math.cos(c.ry);
      const ch = c.h * p.scale * Math.sin(c.rx);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(c.rx * 0.55);
      ctx.globalAlpha = Math.max(0.22, Math.min(0.88, p.scale * 0.7));
      ctx.fillStyle = c.color;
      ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    rafId = requestAnimationFrame(renderFrame);
  }

  function renderReducedMotionSnapshot() {
    if (!ctx) return;
    const cx = width / 2;
    const cy = height / 2;
    drawBackground(cx, cy, 0);
    spawnBurst3D(-width * 0.24, -height * 0.2, 60, "heart");
    spawnBurst3D(width * 0.26, -height * 0.16, 120, "sphere");
    drawOrbitalRings(cx, cy, 0.2, 0, 1, 0, 1);
    for (const s of stars) {
      const p = project3D(s.x, s.y, s.z, cx, cy, focal, 0, 1, 0, 1);
      if (!p) continue;
      ctx.globalAlpha = Math.min(0.8, p.scale * 0.7);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, s.size * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of particles) {
      const x = pt.x + pt.vx * 0.75;
      const y = pt.y + pt.vy * 0.75;
      const z = pt.z + pt.vz * 0.75;
      const p = project3D(x, y, z, cx, cy, focal, 0, 1, 0, 1);
      if (!p) continue;
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.2, pt.size * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function handlePointerMove(e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
    targetRotY = nx * 0.24;
    targetRotX = ny * 0.16;
    if (!reducedMotion) {
      card.style.setProperty("--tilt-x", `${(-ny * 5).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${(nx * 6).toFixed(2)}deg`);
    }
  }

  function handleSkyClick(e) {
    if (e.target.closest("button")) return;
    hapticBurst();
    if (reducedMotion) return;
    const bx = (e.clientX - width / 2) * 1.05;
    const by = (e.clientY - height / 2) * 0.92;
    const bz = (Math.random() - 0.5) * 180;
    spawnBurst3D(bx, by, bz);
    playHeartPop();
  }

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  function handleVisibilityChange() {
    if (destroyed || reducedMotion) return;
    if (document.hidden) {
      pausedForHidden = true;
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (pausedForHidden) {
      pausedForHidden = false;
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function close(reason = "dismiss") {
    if (destroyed) return;
    destroyed = true;
    if (rafId != null) cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
    window.removeEventListener("keydown", handleKeyDown);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    overlay.removeEventListener("pointermove", handlePointerMove);
    overlay.removeEventListener("pointerdown", handleSkyClick);
    overlay.style.pointerEvents = "none";
    overlay.setAttribute("aria-hidden", "true");
    overlay.classList.remove("is-visible");
    window.setTimeout(() => {
      overlay.remove();
      if (reason !== "open-letter") {
        previousFocus?.focus?.({ preventScroll: true });
      }
      onClose?.(reason);
    }, reducedMotion ? 0 : 240);
  }

  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    close("dismiss");
  });
  openBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    hapticTap();
    onOpenLetter?.();
    close("open-letter");
  });
  launchBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    hapticBurst();
    if (!reducedMotion) {
      spawnBurst3D((Math.random() - 0.5) * 260, -height * 0.16, (Math.random() - 0.5) * 160, "heart");
      launchRocket();
      playSoftChime();
    }
  });

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", handleKeyDown);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  overlay.addEventListener("pointermove", handlePointerMove);
  overlay.addEventListener("pointerdown", handleSkyClick);

  playSoftChime();
  hapticCelebration();

  if (reducedMotion) {
    renderReducedMotionSnapshot();
  } else {
    // Opening triple finale: left rose heart + center champagne sphere + right warm willow
    spawnBurst3D(-Math.min(200, width * 0.25), -height * 0.18, 40, "heart");
    spawnBurst3D(0, -height * 0.24, 140, "sphere");
    spawnBurst3D(Math.min(200, width * 0.25), -height * 0.16, 90, "willow");
    lastTime = performance.now();
    rafId = requestAnimationFrame(renderFrame);
  }

  return {
    close,
    isOpen: () => !destroyed,
  };
}
