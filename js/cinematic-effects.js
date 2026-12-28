/**
 * Our Little World — Cinematic Romantic Effects Engine
 * Reusable, GPU-friendly, per-page configurable interactive effects.
 * Respects prefers-reduced-motion, touch devices, and performance profiles.
 */

export const EFFECT_CATEGORIES = [
  "Page Transitions",
  "Scroll Effects",
  "Cursor Effects",
  "Photo Effects",
  "Typography Effects",
  "Atmospheric Effects",
  "Special Experiences",
];

export const PERFORMANCE_PROFILES = [
  { id: "low", label: "Low", description: "Battery-friendly. Subtle reveals only; disables continuous pointer/particle loops." },
  { id: "balanced", label: "Balanced", description: "Smooth 60fps experience across laptops and phones." },
  { id: "cinematic", label: "Cinematic", description: "Full visual richness, deeper parallax, and richer particles." },
];

export const EFFECT_CATALOG = [
  {
    id: "sunset-scroll",
    name: "Sunset Scroll",
    category: "Atmospheric Effects",
    description: "As you scroll, the sky melts from warm daytime glow through golden sunset into a starry night.",
    defaultTrigger: "scroll",
    allowedTriggers: ["scroll", "load"],
  },
  {
    id: "pond-ripple",
    name: "Pond Ripple",
    category: "Cursor Effects",
    description: "Soft water-like rings gently expand beneath cursor movement and taps.",
    defaultTrigger: "hover",
    allowedTriggers: ["hover", "click"],
  },
  {
    id: "ink-reveal",
    name: "Ink Reveal",
    category: "Photo Effects",
    description: "Photographs emerge smoothly beneath an organic flowing ink mask as they enter view.",
    defaultTrigger: "scroll",
    allowedTriggers: ["scroll", "hover"],
  },
  {
    id: "portal-zoom",
    name: "Portal Zoom",
    category: "Photo Effects",
    description: "Featured memories expand subtly like stepping into the photograph while scrolling.",
    defaultTrigger: "scroll",
    allowedTriggers: ["scroll"],
  },
  {
    id: "particle-text",
    name: "Particle Text",
    category: "Typography Effects",
    description: "Selected headings scatter gently away from the cursor and reform seamlessly.",
    defaultTrigger: "hover",
    allowedTriggers: ["hover"],
  },
  {
    id: "liquid-glass",
    name: "Liquid Glass Menu",
    category: "Atmospheric Effects",
    description: "Translucent glass navigation with controlled blur, warm reflections, and crisp contrast.",
    defaultTrigger: "load",
    allowedTriggers: ["load"],
  },
  {
    id: "paper-burn",
    name: "Paper Burn Transition",
    category: "Page Transitions",
    description: "An artistic warm amber corner peel transition between major romantic sections.",
    defaultTrigger: "click",
    allowedTriggers: ["click"],
  },
  {
    id: "silk-page",
    name: "Silk Page",
    category: "Scroll Effects",
    description: "Fabric-like gentle 3D tilt and soft sheen on love letters and memory cards.",
    defaultTrigger: "hover",
    allowedTriggers: ["hover"],
  },
  {
    id: "flashlight-mode",
    name: "Flashlight Mode",
    category: "Special Experiences",
    description: "Optional torch-lit nighttime reveal following your cursor or touch, with an instant exit button.",
    defaultTrigger: "click",
    allowedTriggers: ["click", "load"],
  },
  {
    id: "glass-shatter",
    name: "Glass Shatter",
    category: "Page Transitions",
    description: "Optional dramatic crystalline transition when opening a special surprise (never default).",
    defaultTrigger: "click",
    allowedTriggers: ["click"],
  },
];

export const CINEMATIC_PAGES = [
  { id: "home", label: "Home / Hero" },
  { id: "our-story", label: "Our Story" },
  { id: "memories", label: "Memories" },
  { id: "love-letter", label: "Love Letter" },
  { id: "music", label: "Music" },
  { id: "surprises", label: "Secret Surprise" },
  { id: "proposal", label: "Anniversary" },
];

export const DEFAULT_CINEMATIC_CONFIG = {
  profile: "balanced",
  pages: {
    home: [
      { type: "sunset-scroll", enabled: true, intensity: 0.7, speed: 1, trigger: "scroll" },
      { type: "particle-text", enabled: true, intensity: 0.65, speed: 1, trigger: "hover" },
      { type: "liquid-glass", enabled: true, intensity: 0.6, speed: 1, trigger: "load" },
      { type: "pond-ripple", enabled: true, intensity: 0.4, speed: 1, trigger: "hover" },
    ],
    "our-story": [
      { type: "silk-page", enabled: true, intensity: 0.55, speed: 1, trigger: "hover" },
      { type: "paper-burn", enabled: true, intensity: 0.6, speed: 1, trigger: "click" },
    ],
    memories: [
      { type: "ink-reveal", enabled: true, intensity: 0.7, speed: 1, trigger: "scroll" },
      { type: "portal-zoom", enabled: true, intensity: 0.55, speed: 1, trigger: "scroll" },
      { type: "pond-ripple", enabled: true, intensity: 0.4, speed: 1, trigger: "hover" },
    ],
    "love-letter": [
      { type: "silk-page", enabled: true, intensity: 0.65, speed: 0.9, trigger: "hover" },
    ],
    music: [
      { type: "liquid-glass", enabled: true, intensity: 0.55, speed: 1, trigger: "load" },
      { type: "pond-ripple", enabled: true, intensity: 0.35, speed: 1, trigger: "hover" },
    ],
    surprises: [
      { type: "flashlight-mode", enabled: false, intensity: 0.75, speed: 1, trigger: "click" },
      { type: "glass-shatter", enabled: false, intensity: 0.65, speed: 1, trigger: "click" },
    ],
    proposal: [
      { type: "sunset-scroll", enabled: true, intensity: 0.8, speed: 1, trigger: "scroll" },
      { type: "particle-text", enabled: true, intensity: 0.7, speed: 1, trigger: "hover" },
    ],
  },
};

const VALID_EFFECT_IDS = new Set(EFFECT_CATALOG.map((e) => e.id));
const VALID_PROFILES = new Set(PERFORMANCE_PROFILES.map((p) => p.id));
const VALID_TRIGGERS = new Set(["scroll", "hover", "click", "load"]);

function clamp(num, min, max, fallback) {
  const n = Number(num);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

export function normalizeCinematicConfig(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const profile = VALID_PROFILES.has(input.profile) ? input.profile : "balanced";
  const pages = {};
  const sourcePages = input.pages && typeof input.pages === "object" ? input.pages : {};

  for (const page of CINEMATIC_PAGES) {
    const incoming = Array.isArray(sourcePages[page.id])
      ? sourcePages[page.id]
      : DEFAULT_CINEMATIC_CONFIG.pages[page.id] || [];
    const seen = new Set();
    const cleaned = [];
    for (const item of incoming) {
      if (!item || typeof item !== "object" || !VALID_EFFECT_IDS.has(item.type) || seen.has(item.type)) continue;
      seen.add(item.type);
      const def = EFFECT_CATALOG.find((e) => e.id === item.type);
      cleaned.push({
        type: item.type,
        enabled: Boolean(item.enabled),
        intensity: clamp(item.intensity, 0.1, 1, 0.65),
        speed: clamp(item.speed, 0.4, 2, 1),
        trigger: VALID_TRIGGERS.has(item.trigger) ? item.trigger : (def?.defaultTrigger || "scroll"),
      });
    }
    pages[page.id] = cleaned;
  }

  return { profile, pages };
}

export function getPageEffect(config, pageId, effectType) {
  const norm = normalizeCinematicConfig(config);
  return norm.pages[pageId]?.find((e) => e.type === effectType) || null;
}

export function setPageEffect(config, pageId, effectType, patch = {}) {
  const norm = normalizeCinematicConfig(config);
  if (!VALID_EFFECT_IDS.has(effectType)) return norm;
  if (!Array.isArray(norm.pages[pageId])) norm.pages[pageId] = [];
  const list = norm.pages[pageId];
  const idx = list.findIndex((e) => e.type === effectType);
  const def = EFFECT_CATALOG.find((e) => e.id === effectType);
  const base = idx >= 0
    ? list[idx]
    : { type: effectType, enabled: false, intensity: 0.65, speed: 1, trigger: def?.defaultTrigger || "scroll" };
  const next = {
    type: effectType,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : base.enabled,
    intensity: patch.intensity !== undefined ? clamp(patch.intensity, 0.1, 1, base.intensity) : base.intensity,
    speed: patch.speed !== undefined ? clamp(patch.speed, 0.4, 2, base.speed) : base.speed,
    trigger: patch.trigger && VALID_TRIGGERS.has(patch.trigger) ? patch.trigger : base.trigger,
  };
  if (idx >= 0) list[idx] = next;
  else list.push(next);
  return norm;
}

export function createCinematicEngine({ getConfig } = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      applyPage() {},
      updateConfig() {},
      previewEffect() {},
      destroy() {},
    };
  }

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  let activePage = "home";
  let config = normalizeCinematicConfig(getConfig?.());
  let sunsetLayer = null;
  let flashlightOverlay = null;
  let flashlightExit = null;
  let lastRippleAt = 0;
  let rafScroll = 0;
  let inkObserver = null;
  const cleanups = [];

  function getEffectsMap(pageId) {
    const map = new Map();
    const list = config.pages[pageId] || [];
    for (const item of list) {
      if (item.enabled) map.set(item.type, item);
    }
    return map;
  }

  function ensureSunsetLayer() {
    if (sunsetLayer) return sunsetLayer;
    sunsetLayer = document.createElement("div");
    sunsetLayer.className = "cinematic-sunset-layer";
    sunsetLayer.setAttribute("aria-hidden", "true");
    sunsetLayer.innerHTML = '<div class="cinematic-sunset-sun"></div><div class="cinematic-sunset-stars"></div>';
    document.body.appendChild(sunsetLayer);
    return sunsetLayer;
  }

  function updateScrollEffects() {
    rafScroll = 0;
    const fx = getEffectsMap(activePage);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));

    const sunset = fx.get("sunset-scroll");
    if (sunset && config.profile !== "low") {
      const layer = ensureSunsetLayer();
      layer.classList.add("is-active");
      layer.style.setProperty("--sunset-p", String(progress));
      layer.style.setProperty("--sunset-intensity", String(sunset.intensity));
    } else if (sunsetLayer) {
      sunsetLayer.classList.remove("is-active");
    }

    const portal = fx.get("portal-zoom");
    if (portal && !reducedMotion()) {
      document.querySelectorAll(`[id="${activePage}"] [data-fx-portal="true"]`).forEach((node) => {
        const rect = node.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const p = Math.min(1, Math.max(0, 1 - rect.top / vh));
        node.style.setProperty("--portal-p", String(p));
        node.style.setProperty("--portal-scale", String(0.08 + portal.intensity * 0.16));
      });
    }
  }

  function onScroll() {
    if (rafScroll) return;
    rafScroll = window.requestAnimationFrame(updateScrollEffects);
  }

  function spawnRipple(x, y, intensity = 0.45, speed = 1) {
    if (reducedMotion() || config.profile === "low") return;
    const now = performance.now();
    if (now - lastRippleAt < (config.profile === "cinematic" ? 90 : 160)) return;
    lastRippleAt = now;
    const ring = document.createElement("div");
    ring.className = "cinematic-ripple";
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.style.setProperty("--ripple-opacity", String(0.25 + intensity * 0.5));
    ring.style.setProperty("--ripple-duration", `${Math.round(950 / Math.max(0.4, speed))}ms`);
    document.body.appendChild(ring);
    window.setTimeout(() => ring.remove(), Math.round(1050 / Math.max(0.4, speed)));
  }

  function onPointerMove(e) {
    const fx = getEffectsMap(activePage);
    if (flashlightOverlay) {
      flashlightOverlay.style.setProperty("--torch-x", `${e.clientX}px`);
      flashlightOverlay.style.setProperty("--torch-y", `${e.clientY}px`);
    }
    const ripple = fx.get("pond-ripple");
    if (ripple && ripple.trigger === "hover") {
      spawnRipple(e.clientX, e.clientY, ripple.intensity, ripple.speed);
    }
  }

  function onPointerDown(e) {
    const fx = getEffectsMap(activePage);
    const ripple = fx.get("pond-ripple");
    if (ripple) spawnRipple(e.clientX, e.clientY, ripple.intensity, ripple.speed);
  }

  function enableFlashlight(intensity = 0.75) {
    disableFlashlight();
    flashlightOverlay = document.createElement("div");
    flashlightOverlay.className = "fx-flashlight-overlay";
    flashlightOverlay.setAttribute("aria-hidden", "true");
    flashlightOverlay.style.setProperty("--torch-size", `${Math.round(130 + intensity * 95)}px`);
    flashlightExit = document.createElement("button");
    flashlightExit.type = "button";
    flashlightExit.className = "fx-flashlight-exit";
    flashlightExit.textContent = "Exit Flashlight";
    flashlightExit.addEventListener("click", disableFlashlight);
    document.body.append(flashlightOverlay, flashlightExit);
  }

  function disableFlashlight() {
    flashlightOverlay?.remove();
    flashlightExit?.remove();
    flashlightOverlay = null;
    flashlightExit = null;
  }

  function triggerPaperBurn(speed = 1) {
    if (reducedMotion()) return;
    const overlay = document.createElement("div");
    overlay.className = "fx-paper-burn-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.setProperty("--fx-duration", `${Math.round(900 / Math.max(0.4, speed))}ms`);
    document.body.appendChild(overlay);
    window.setTimeout(() => overlay.remove(), Math.round(960 / Math.max(0.4, speed)));
  }

  function triggerGlassShatter(speed = 1) {
    if (reducedMotion()) return;
    const overlay = document.createElement("div");
    overlay.className = "fx-glass-shatter-overlay";
    overlay.setAttribute("aria-hidden", "true");
    const dur = Math.round(850 / Math.max(0.4, speed));
    overlay.style.setProperty("--fx-duration", `${dur}ms`);
    for (let i = 0; i < 12; i += 1) {
      const shard = document.createElement("div");
      shard.className = "fx-glass-shard";
      shard.style.setProperty("--sx", `${Math.round((Math.random() - 0.5) * 260)}px`);
      shard.style.setProperty("--sy", `${Math.round(60 + Math.random() * 220)}px`);
      shard.style.setProperty("--sr", `${Math.round((Math.random() - 0.5) * 85)}deg`);
      overlay.appendChild(shard);
    }
    document.body.appendChild(overlay);
    window.setTimeout(() => overlay.remove(), dur + 100);
  }

  function enhanceParticleHeading(heading, intensity = 0.65, speed = 1) {
    if (!heading || heading.dataset.fxParticleReady === "true" || reducedMotion() || config.profile === "low") return;
    const text = heading.textContent || "";
    if (!text.trim() || text.length > 90) return;
    heading.dataset.fxParticleReady = "true";
    heading.classList.add("fx-particle-heading");
    heading.setAttribute("aria-label", text);
    const chars = [];
    heading.replaceChildren(...Array.from(text).map((ch) => {
      const span = document.createElement("span");
      span.className = ch === " " ? "fx-particle-char is-whitespace" : "fx-particle-char";
      span.textContent = ch;
      span.setAttribute("aria-hidden", "true");
      span.style.setProperty("--particle-duration", `${Math.round(520 / Math.max(0.4, speed))}ms`);
      chars.push(span);
      return span;
    }));
    const onMove = (ev) => {
      const radius = 90 + intensity * 60;
      const force = 10 + intensity * 26;
      for (const span of chars) {
        if (span.classList.contains("is-whitespace")) continue;
        const r = span.getBoundingClientRect();
        const dx = r.left + r.width / 2 - ev.clientX;
        const dy = r.top + r.height / 2 - ev.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 0) {
          const factor = (1 - dist / radius) * force;
          span.style.transform = `translate(${((dx / dist) * factor).toFixed(1)}px, ${((dy / dist) * factor).toFixed(1)}px)`;
          span.style.opacity = String(0.65 + (dist / radius) * 0.35);
        } else {
          span.style.transform = "";
          span.style.opacity = "";
        }
      }
    };
    const onLeave = () => {
      for (const span of chars) {
        span.style.transform = "";
        span.style.opacity = "";
      }
    };
    heading.addEventListener("pointermove", onMove);
    heading.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      heading.removeEventListener("pointermove", onMove);
      heading.removeEventListener("pointerleave", onLeave);
      delete heading.dataset.fxParticleReady;
      heading.classList.remove("fx-particle-heading");
      onLeave();
    });
  }

  function enhanceSilkCard(card, intensity = 0.6) {
    if (!card || card.dataset.fxSilk === "true") return;
    card.dataset.fxSilk = "true";
    const onMove = (ev) => {
      if (reducedMotion() || config.profile === "low") return;
      const r = card.getBoundingClientRect();
      const px = (ev.clientX - r.left) / Math.max(1, r.width);
      const py = (ev.clientY - r.top) / Math.max(1, r.height);
      const tilt = 4 + intensity * 7;
      card.style.setProperty("--silk-ry", `${((px - 0.5) * tilt * 2).toFixed(2)}deg`);
      card.style.setProperty("--silk-rx", `${((0.5 - py) * tilt * 2).toFixed(2)}deg`);
      card.style.setProperty("--silk-x", `${Math.round(px * 100)}%`);
      card.style.setProperty("--silk-y", `${Math.round(py * 100)}%`);
      card.style.setProperty("--silk-sheen", String(0.5 + intensity * 0.45));
    };
    const onLeave = () => {
      card.style.setProperty("--silk-rx", "0deg");
      card.style.setProperty("--silk-ry", "0deg");
      card.style.setProperty("--silk-sheen", "0");
    };
    card.addEventListener("pointermove", onMove);
    card.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      card.removeEventListener("pointermove", onMove);
      card.removeEventListener("pointerleave", onLeave);
      delete card.dataset.fxSilk;
      onLeave();
    });
  }

  function clearElementEffects() {
    while (cleanups.length) cleanups.pop()?.();
    document.querySelectorAll('[data-fx-ink="true"]').forEach((el) => delete el.dataset.fxInk);
    document.querySelectorAll('[data-fx-portal="true"]').forEach((el) => delete el.dataset.fxPortal);
  }

  function applyPage(pageId, { transition = false } = {}) {
    clearElementEffects();
    const prevPage = activePage;
    activePage = pageId || "home";
    const fx = getEffectsMap(activePage);

    document.body.classList.toggle("fx-liquid-glass", fx.has("liquid-glass"));

    if (transition && prevPage !== activePage) {
      if (fx.has("glass-shatter")) triggerGlassShatter(fx.get("glass-shatter").speed);
      else if (fx.has("paper-burn")) triggerPaperBurn(fx.get("paper-burn").speed);
    }

    if (fx.get("flashlight-mode")?.trigger === "load") {
      enableFlashlight(fx.get("flashlight-mode").intensity);
    } else if (!fx.has("flashlight-mode")) {
      disableFlashlight();
    }

    const panel = document.getElementById(activePage);
    if (panel) {
      const particle = fx.get("particle-text");
      if (particle) {
        panel.querySelectorAll("h1, h2").forEach((h, i) => {
          if (i < 2) enhanceParticleHeading(h, particle.intensity, particle.speed);
        });
      }

      const silk = fx.get("silk-page");
      if (silk) {
        panel.querySelectorAll(".letter-card, .memory-card, .story-card, article").forEach((card) => {
          enhanceSilkCard(card, silk.intensity);
        });
      }

      const ink = fx.get("ink-reveal");
      if (ink) {
        if (!inkObserver && typeof IntersectionObserver !== "undefined") {
          inkObserver = new IntersectionObserver((entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                entry.target.classList.add("is-ink-revealed");
                inkObserver.unobserve(entry.target);
              }
            }
          }, { threshold: 0.12 });
        }
        panel.querySelectorAll("figure, .memory-card, .gallery-item, .photo-card").forEach((el) => {
          el.dataset.fxInk = "true";
          el.style.setProperty("--fx-duration", `${Math.round(1100 / Math.max(0.4, ink.speed))}ms`);
          if (inkObserver) inkObserver.observe(el);
          else el.classList.add("is-ink-revealed");
        });
      }

      const portal = fx.get("portal-zoom");
      if (portal) {
        panel.querySelectorAll("figure, .memory-card, .gallery-item, .hero-visual").forEach((el) => {
          el.dataset.fxPortal = "true";
        });
      }
    }

    updateScrollEffects();
  }

  function previewEffect(type, options = {}) {
    const intensity = Number(options.intensity ?? 0.7);
    const speed = Number(options.speed ?? 1);
    if (type === "paper-burn") triggerPaperBurn(speed);
    else if (type === "glass-shatter") triggerGlassShatter(speed);
    else if (type === "flashlight-mode") {
      if (flashlightOverlay) disableFlashlight();
      else enableFlashlight(intensity);
    } else if (type === "pond-ripple") {
      spawnRipple(window.innerWidth * 0.5, window.innerHeight * 0.45, intensity, speed);
    } else if (type === "sunset-scroll") {
      const layer = ensureSunsetLayer();
      layer.classList.add("is-active");
      layer.style.setProperty("--sunset-intensity", String(intensity));
      layer.style.setProperty("--sunset-p", "0.62");
      window.setTimeout(() => updateScrollEffects(), 1600);
    } else if (type === "liquid-glass") {
      document.body.classList.add("fx-liquid-glass");
    } else if (type === "ink-reveal") {
      document.querySelectorAll(".is-ink-revealed").forEach((n) => n.classList.remove("is-ink-revealed"));
      window.setTimeout(() => {
        document.querySelectorAll('[data-fx-ink="true"]').forEach((n) => n.classList.add("is-ink-revealed"));
      }, 120);
    }
  }

  function updateConfig(nextConfig) {
    config = normalizeCinematicConfig(nextConfig);
    applyPage(activePage);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });

  return {
    applyPage,
    updateConfig,
    previewEffect,
    enableFlashlight,
    disableFlashlight,
    destroy() {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      if (rafScroll) window.cancelAnimationFrame(rafScroll);
      inkObserver?.disconnect();
      disableFlashlight();
      sunsetLayer?.remove();
      while (cleanups.length) cleanups.pop()?.();
    },
  };
}
