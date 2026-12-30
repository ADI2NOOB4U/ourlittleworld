/**
 * Real-Time 3D New Year Surprise Graphics Simulator
 * Zero external dependencies — perspective-projected 3D HTML5 Canvas engine:
 * - Rotating 3D starfield nebula with parallax depth
 * - Dual tilted 3D orbital golden halos
 * - 3D firework shells bursting into tilted 3D hearts, Fibonacci spheres, and willow cascades
 * - Real 3D tumbling metallic confetti quads
 * - Interactive tap/pointer 3D firework launches + camera parallax
 * - Full reduced-motion support, keyboard Escape dismissal, and clean teardown
 */
import { playSoftChime, playHeartPop } from "./sfx.js";
import { t } from "./i18n.js";

const PALETTE = [
  "#f4d4a8", // champagne gold
  "#e8c4a2", // warm gold
  "#f39ab0", // dusty rose glow
  "#d94b6b", // velvet wine rose
  "#fff5ea", // soft ivory sparkle
  "#ffd9a0", // amber starlight
];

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
  // Rotate around Y axis
  const rx1 = x * cosY - z * sinY;
  const rz1 = x * sinY + z * cosY;
  // Rotate around X axis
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
    size: 0.9 + Math.random() * 1.9,
    phase: Math.random() * Math.PI * 2,
    speed: 14 + Math.random() * 26,
    color: Math.random() > 0.35 ? "#fff6ec" : PALETTE[Math.floor(Math.random() * 3)],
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

export function launchNewYear3DSurprise({ onClose, recipientName = "" } = {}) {
  // Prevent duplicate overlays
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

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "ny3d-close";
  closeBtn.setAttribute("aria-label", t("recipient.newYearClose"));
  closeBtn.textContent = "×";

  const card = document.createElement("div");
  card.className = "ny3d-card";

  const eyebrow = document.createElement("p");
  eyebrow.className = "ny3d-eyebrow";
  eyebrow.textContent = t("recipient.newYearEyebrow");

  const yearEl = document.createElement("div");
  yearEl.className = "ny3d-year";
  yearEl.setAttribute("aria-hidden", "true");
  yearEl.textContent = String(year);

  const title = document.createElement("h2");
  title.id = "ny3d-title";
  title.className = "ny3d-title";
  title.textContent = recipientName
    ? t("recipient.newYearTitleNamed", { year, name: recipientName })
    : t("recipient.newYearTitle", { year });

  const message = document.createElement("p");
  message.className = "ny3d-message";
  message.textContent = t("recipient.newYearMessage");

  const hint = document.createElement("p");
  hint.className = "ny3d-hint";
  hint.textContent = t("recipient.newYearTapHint");

  const actions = document.createElement("div");
  actions.className = "ny3d-actions";

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "ny3d-btn-primary";
  openBtn.textContent = t("recipient.newYearOpenLetter");

  const launchBtn = document.createElement("button");
  launchBtn.type = "button";
  launchBtn.className = "ny3d-btn-ghost";
  launchBtn.textContent = t("recipient.newYearLaunchBtn");

  actions.append(openBtn, launchBtn);
  card.append(eyebrow, yearEl, title, message, actions, hint);
  overlay.append(canvas, closeBtn, card);
  document.body.append(overlay);

  // Trigger enter animation
  requestAnimationFrame(() => overlay.classList.add("is-visible"));
  openBtn.focus({ preventScroll: true });

  const ctx = canvas.getContext("2d", { alpha: true });
  const lowPower = detectLowPower();
  const maxParticles = lowPower ? 380 : 820;
  const maxDpr = lowPower ? 1.5 : 2;
  const orbitalCount = lowPower ? 14 : 24;
  const burstScale = lowPower ? 0.62 : 1;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const focal = 620;

  let rafId = null;
  let destroyed = false;
  let pausedForHidden = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let nextAutoBurst = 0.25;
  let burstCounter = 0;

  // Smooth camera parallax
  let targetRotY = 0;
  let targetRotX = 0;
  let camRotY = 0;
  let camRotX = 0;

  const stars = Array.from({ length: lowPower ? 90 : 200 }, () => createStar(lowPower ? 620 : 920));
  const confetti = Array.from({ length: lowPower ? 26 : 64 }, () => createConfettiPiece(width));
  const rockets = [];
  const particles = [];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resize();

  function spawnBurst3D(ox, oy, oz, forcedMode = null) {
    const mode = forcedMode || (burstCounter % 3 === 1 ? "heart" : burstCounter % 3 === 2 ? "willow" : "sphere");
    burstCounter += 1;
    const baseColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const secondary = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const rawCount = mode === "heart" ? 72 : mode === "willow" ? 56 : 78;
    const count = Math.max(28, Math.round(rawCount * burstScale));

    // Random 3D tilt for heart bursts so each heart faces a slightly different angle
    const tiltY = (Math.random() - 0.5) * 0.9;
    const tiltX = (Math.random() - 0.5) * 0.5;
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
        const hz = (Math.random() - 0.5) * 2.4;
        const spd = 8.2 + Math.random() * 1.4;
        const rx = hx * cTY - hz * sTY;
        const rz1 = hx * sTY + hz * cTY;
        const ry = hy * cTX - rz1 * sTX;
        const rz = hy * sTX + rz1 * cTX;
        vx = rx * spd;
        vy = ry * spd;
        vz = rz * spd;
      } else if (mode === "sphere") {
        // Fibonacci golden-angle 3D sphere
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const spd = 115 + Math.random() * 95;
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = Math.sin(phi) * Math.sin(theta) * spd;
        vz = Math.cos(phi) * spd;
      } else {
        const phi = Math.random() * Math.PI;
        const theta = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 95;
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = -Math.abs(Math.cos(phi)) * spd * 0.7 - 30;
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
        maxLife: mode === "willow" ? 2.1 + Math.random() * 0.8 : 1.45 + Math.random() * 0.65,
        size: mode === "heart" ? 2.9 : 2.3 + Math.random() * 1.6,
        color: i % 3 === 0 ? secondary : baseColor,
        gravity: mode === "willow" ? 135 : mode === "heart" ? 36 : 74,
        drag: mode === "willow" ? 0.962 : 0.974,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }

  function launchRocket(targetScreenX = null, targetScreenY = null) {
    const spreadX = Math.max(200, Math.min(460, width * 0.42));
    const tx = targetScreenX != null ? (targetScreenX - width / 2) * 1.08 : (Math.random() - 0.5) * spreadX * 2;
    const ty = targetScreenY != null ? (targetScreenY - height / 2) * 0.95 : -height * (0.08 + Math.random() * 0.28);
    const tz = (Math.random() - 0.5) * 320;
    const startY = height * 0.56;
    rockets.push({
      x: tx * 0.88,
      y: startY,
      z: tz,
      vx: (tx - tx * 0.88) * 1.1,
      vy: -(Math.abs(startY - ty) * 1.55 + 150),
      vz: 0,
      targetY: ty,
      trail: [],
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    });
  }

  function drawBackground(cx, cy, tSec) {
    const grad = ctx.createRadialGradient(cx, cy * 0.88, 20, cx, cy, Math.max(width, height) * 0.78);
    const pulse = 0.06 + Math.sin(tSec * 1.1) * 0.025;
    grad.addColorStop(0, `rgba(116, 40, 68, ${0.48 + pulse})`);
    grad.addColorStop(0.45, "rgba(28, 12, 24, 0.92)");
    grad.addColorStop(1, "rgba(8, 4, 10, 0.98)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function drawOrbitalRings(cx, cy, tSec, sinY, cosY, sinX, cosX) {
    const radius = Math.min(width, height) * 0.46;
    const orbCount = orbitalCount;
    for (let ring = 0; ring < 2; ring += 1) {
      const tilt = ring === 0 ? 0.42 : -0.36;
      const speed = ring === 0 ? 0.34 : -0.26;
      const rScale = ring === 0 ? 1 : 0.78;
      for (let i = 0; i < orbCount; i += 1) {
        const a = (i / orbCount) * Math.PI * 2 + tSec * speed;
        const x = Math.cos(a) * radius * rScale;
        const y0 = Math.sin(a) * radius * rScale * 0.28;
        const z0 = Math.sin(a) * radius * rScale;
        const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
        const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt) + 120;
        const p = project3D(x, y, z, cx, cy, focal, sinY, cosY, sinX, cosX);
        if (!p) continue;
        const alpha = Math.max(0.08, Math.min(0.62, p.scale * 0.42));
        const rad = Math.max(1.1, p.scale * (ring === 0 ? 2.6 : 1.9));
        ctx.fillStyle = ring === 0 ? `rgba(244, 212, 168, ${alpha})` : `rgba(243, 154, 176, ${alpha * 0.9})`;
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
    const autoYaw = Math.sin(elapsed * 0.28) * 0.11;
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
      const tw = 0.45 + 0.55 * Math.sin(elapsed * 2.4 + s.phase);
      const alpha = Math.max(0.08, Math.min(0.9, tw * p.scale * 0.85));
      const r = Math.max(0.6, s.size * p.scale * 1.1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. 3D Orbital Golden Halos
    drawOrbitalRings(cx, cy, elapsed, sinY, cosY, sinX, cosX);

    // 3. Auto-launch 3D fireworks
    if (elapsed >= nextAutoBurst) {
      launchRocket();
      nextAutoBurst = elapsed + (lowPower ? 1.55 : 1.05) + Math.random() * (lowPower ? 0.65 : 0.85);
    }

    // 4. Rockets ascending with trails
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rk = rockets[i];
      rk.trail.push({ x: rk.x, y: rk.y, z: rk.z });
      if (rk.trail.length > 9) rk.trail.shift();
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      rk.vy += 170 * dt;

      for (let j = 1; j < rk.trail.length; j += 1) {
        const a = project3D(rk.trail[j - 1].x, rk.trail[j - 1].y, rk.trail[j - 1].z, cx, cy, focal, sinY, cosY, sinX, cosX);
        const b = project3D(rk.trail[j].x, rk.trail[j].y, rk.trail[j].z, cx, cy, focal, sinY, cosY, sinX, cosX);
        if (!a || !b) continue;
        const frac = j / rk.trail.length;
        ctx.strokeStyle = rk.color;
        ctx.globalAlpha = frac * 0.72;
        ctx.lineWidth = Math.max(1, b.scale * 2.4 * frac);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      if (rk.y <= rk.targetY || rk.vy >= -24) {
        spawnBurst3D(rk.x, rk.y, rk.z);
        rockets.splice(i, 1);
      }
    }

    // 5. 3D Firework Particles (trails + bokeh core)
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
      const flicker = 0.75 + 0.25 * Math.sin(elapsed * 18 + pt.twinkle);
      const alpha = Math.max(0, lifeLeft * flicker);
      const r = Math.max(0.8, pt.size * p2.scale * (0.4 + lifeLeft * 0.7));

      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = alpha * 0.55;
      ctx.lineWidth = Math.max(0.8, r * 0.9);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 6. Real 3D tumbling metallic confetti quads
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
      ctx.globalAlpha = Math.max(0.2, Math.min(0.85, p.scale * 0.68));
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
    const nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
    targetRotY = nx * 0.22;
    targetRotX = ny * 0.14;
    if (!reducedMotion) {
      card.style.setProperty("--tilt-x", `${(-ny * 6).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${(nx * 7).toFixed(2)}deg`);
    }
  }

  function handleSkyClick(e) {
    if (e.target.closest("button")) return;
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

  function close() {
    if (destroyed) return;
    destroyed = true;
    if (rafId != null) cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
    window.removeEventListener("keydown", handleKeyDown);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    overlay.removeEventListener("pointermove", handlePointerMove);
    overlay.removeEventListener("pointerdown", handleSkyClick);
    overlay.classList.remove("is-visible");
    window.setTimeout(() => {
      overlay.remove();
      previousFocus?.focus?.({ preventScroll: true });
      onClose?.();
    }, reducedMotion ? 0 : 280);
  }

  closeBtn.addEventListener("click", close);
  openBtn.addEventListener("click", close);
  launchBtn.addEventListener("click", () => {
    if (!reducedMotion) {
      spawnBurst3D((Math.random() - 0.5) * 260, -height * 0.14, (Math.random() - 0.5) * 160, "heart");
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

  if (reducedMotion) {
    renderReducedMotionSnapshot();
  } else {
    // Immediate celebratory opening pair: a heart + golden sphere
    spawnBurst3D(-Math.min(180, width * 0.22), -height * 0.18, 40, "heart");
    spawnBurst3D(Math.min(180, width * 0.22), -height * 0.14, 90, "sphere");
    lastTime = performance.now();
    rafId = requestAnimationFrame(renderFrame);
  }

  return {
    close,
    isOpen: () => !destroyed,
  };
}
