/**
 * Our Little World — 40-Effect Cinematic & Tactile Engine
 * 4 Categories x 10 Effects | Per-Page Config | Performance Profiles | Reduced-Motion Safe
 */

export const EFFECT_CATEGORIES = [
  "Signature Romantic & Atmospheric",
  "Spatial, Gallery & Memory Experiences",
  "Scroll, Typography & Editorial Storytelling",
  "Tactile Micro-Interactions & Controls",
];

export const PERFORMANCE_PROFILES = [
  { id: "low", label: "Low", description: "Battery-friendly. Subtle reveals only; disables continuous pointer/particle loops." },
  { id: "balanced", label: "Balanced", description: "Smooth 60fps experience across laptops and phones." },
  { id: "cinematic", label: "Cinematic", description: "Full visual richness, deeper parallax, and richer particles." },
];

export const EFFECT_CATALOG = [
  // Category 1: Signature Romantic & Atmospheric (10)
  { id: "sunset-scroll", name: "Sunset Scroll", category: "Signature Romantic & Atmospheric", description: "Continuous scroll-linked sky transition from warm day through golden sunset into starry night.", defaultTrigger: "scroll", allowedTriggers: ["scroll", "load"] },
  { id: "pond-ripple", name: "Pond Ripple", category: "Signature Romantic & Atmospheric", description: "Soft water-like rings gently expanding beneath cursor movement and taps.", defaultTrigger: "hover", allowedTriggers: ["hover", "click"] },
  { id: "ink-reveal", name: "Ink Reveal", category: "Signature Romantic & Atmospheric", description: "Photographs emerge smoothly beneath an organic flowing ink mask as they enter view.", defaultTrigger: "scroll", allowedTriggers: ["scroll", "hover"] },
  { id: "portal-zoom", name: "Portal Zoom", category: "Signature Romantic & Atmospheric", description: "Featured memories expand subtly like stepping into the photograph while scrolling.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },
  { id: "particle-text", name: "Particle Text", category: "Signature Romantic & Atmospheric", description: "Selected headings scatter gently away from the cursor and reform seamlessly.", defaultTrigger: "hover", allowedTriggers: ["hover"] },
  { id: "liquid-glass", name: "Liquid Glass", category: "Signature Romantic & Atmospheric", description: "Translucent glass navigation with controlled blur, warm reflections, and crisp contrast.", defaultTrigger: "load", allowedTriggers: ["load"] },
  { id: "paper-burn", name: "Paper Burn", category: "Signature Romantic & Atmospheric", description: "Artistic warm amber corner peel transition between major romantic sections.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "silk-page", name: "Silk Page", category: "Signature Romantic & Atmospheric", description: "Fabric-like gentle 3D tilt and soft sheen on love letters and memory cards.", defaultTrigger: "hover", allowedTriggers: ["hover"] },
  { id: "flashlight-mode", name: "Flashlight Mode", category: "Signature Romantic & Atmospheric", description: "Optional torch-lit nighttime reveal following cursor or touch, with an instant exit button.", defaultTrigger: "click", allowedTriggers: ["click", "load"] },
  { id: "glass-shatter", name: "Glass Shatter", category: "Signature Romantic & Atmospheric", description: "Optional dramatic crystalline transition when opening a special surprise (never default).", defaultTrigger: "click", allowedTriggers: ["click"] },

  // Category 2: Spatial, Gallery & Memory Experiences (10)
  { id: "dot-matrix-reveal", name: "Dot Matrix Reveal", category: "Spatial, Gallery & Memory Experiences", description: "Halftone dot-grid mask expansion revealing memory photos and cards.", defaultTrigger: "scroll", allowedTriggers: ["scroll", "hover"] },
  { id: "liquid-distortion", name: "Liquid Distortion", category: "Spatial, Gallery & Memory Experiences", description: "Subtle fluid wave displacement hover on featured hero and gallery images.", defaultTrigger: "hover", allowedTriggers: ["hover"] },
  { id: "particle-morph", name: "Particle Morph", category: "Spatial, Gallery & Memory Experiences", description: "Smooth particle-like crossfade morph for hero titles, quotes, and captions.", defaultTrigger: "load", allowedTriggers: ["load", "scroll"] },
  { id: "record-wall", name: "Record Wall", category: "Spatial, Gallery & Memory Experiences", description: "Interactive vinyl/album-sleeve wall for the Music section with hover lift.", defaultTrigger: "hover", allowedTriggers: ["hover", "load"] },
  { id: "rift-transition", name: "Rift Transition", category: "Spatial, Gallery & Memory Experiences", description: "Luminous split-horizon seam reveal when switching between story chapters.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "floral-scramble", name: "Floral Scramble", category: "Spatial, Gallery & Memory Experiences", description: "Romantic petal-accented character scramble/unscramble on special headings and dates.", defaultTrigger: "hover", allowedTriggers: ["hover", "load"] },
  { id: "grid-collage", name: "Grid Collage", category: "Spatial, Gallery & Memory Experiences", description: "Staggered editorial collage tilt and reveal across Memory photo collections.", defaultTrigger: "hover", allowedTriggers: ["hover", "scroll"] },
  { id: "book-flip", name: "Book Flip", category: "Spatial, Gallery & Memory Experiences", description: "3D page-turn perspective transition for Love Letters and Story chapters.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "warped-grid", name: "Warped Grid", category: "Spatial, Gallery & Memory Experiences", description: "Subtle pointer-reactive perspective mesh across gallery photo grids.", defaultTrigger: "hover", allowedTriggers: ["hover"] },
  { id: "walkthrough-zoom", name: "Walkthrough Zoom", category: "Spatial, Gallery & Memory Experiences", description: "Multi-step depth zoom guiding visitors sequentially through timeline milestones.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },

  // Category 3: Scroll, Typography & Editorial Storytelling (10)
  { id: "parallax-layers", name: "Parallax Layers", category: "Scroll, Typography & Editorial Storytelling", description: "Multi-depth foreground/background scroll parallax on Hero and Our Story.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },
  { id: "scroll-video", name: "Scroll Video", category: "Scroll, Typography & Editorial Storytelling", description: "Viewport/scroll-linked framing and playback for video memories.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },
  { id: "link-preview", name: "Link Preview", category: "Scroll, Typography & Editorial Storytelling", description: "Floating snippet preview card on hover/focus over story links and milestones.", defaultTrigger: "hover", allowedTriggers: ["hover"] },
  { id: "rising-lines", name: "Rising Lines", category: "Scroll, Typography & Editorial Storytelling", description: "Masked line-by-line upward poetic reveal for love letters and story paragraphs.", defaultTrigger: "scroll", allowedTriggers: ["scroll", "load"] },
  { id: "hero-zoom", name: "Hero Zoom", category: "Scroll, Typography & Editorial Storytelling", description: "Gentle cinematic scale on the Hero visual as the visitor begins scrolling.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },
  { id: "circle-reveal", name: "Circle Reveal", category: "Scroll, Typography & Editorial Storytelling", description: "Radial iris expansion revealing featured memories and surprise cards.", defaultTrigger: "scroll", allowedTriggers: ["scroll", "click"] },
  { id: "film-grain", name: "Film Grain", category: "Scroll, Typography & Editorial Storytelling", description: "Lightweight analog cinema grain overlay for warm nostalgic atmosphere.", defaultTrigger: "load", allowedTriggers: ["load"] },
  { id: "curved-text", name: "Curved Text", category: "Scroll, Typography & Editorial Storytelling", description: "Editorial arc-styled romantic badge typography on seals and dates.", defaultTrigger: "load", allowedTriggers: ["load"] },
  { id: "logo-menu", name: "Logo Menu", category: "Scroll, Typography & Editorial Storytelling", description: "Interactive brand/couple monogram anchor with smooth hover scale.", defaultTrigger: "hover", allowedTriggers: ["hover", "load"] },
  { id: "sticky-titles", name: "Sticky Titles", category: "Scroll, Typography & Editorial Storytelling", description: "Editorial pinned chapter headings that stay anchored while entries scroll past.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },

  // Category 4: Tactile Micro-Interactions & Controls (10)
  { id: "toggle-squash", name: "Toggle Squash", category: "Tactile Micro-Interactions & Controls", description: "Springy squash-and-stretch feedback on switches, toggles, and buttons.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "hold-to-confirm", name: "Hold to Confirm", category: "Tactile Micro-Interactions & Controls", description: "Press-and-hold tactile confirmation feedback for special reveals.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "magnetic-button", name: "Magnetic Button", category: "Tactile Micro-Interactions & Controls", description: "Subtle pointer-attracted CTA buttons on desktop with clean touch fallback.", defaultTrigger: "hover", allowedTriggers: ["hover"] },
  { id: "tab-pill-glide", name: "Tab Pill Glide", category: "Tactile Micro-Interactions & Controls", description: "Smooth gliding highlight following active navigation tabs and section pills.", defaultTrigger: "click", allowedTriggers: ["click", "load"] },
  { id: "skeleton-handoff", name: "Skeleton Handoff", category: "Tactile Micro-Interactions & Controls", description: "Smooth shimmer handoff into loaded photos, playlists, and cards.", defaultTrigger: "load", allowedTriggers: ["load"] },
  { id: "button-to-progress", name: "Button to Progress", category: "Tactile Micro-Interactions & Controls", description: "Action buttons morph smoothly into an inline progress confirmation state.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "origin-aware-menu", name: "Origin-Aware Menu", category: "Tactile Micro-Interactions & Controls", description: "Dialogs and drawers scale cleanly from their trigger origin.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "search-expand", name: "Search Expand", category: "Tactile Micro-Interactions & Controls", description: "Smooth expanding search/filter focus ring in galleries and studio.", defaultTrigger: "click", allowedTriggers: ["click"] },
  { id: "velocity-tilt", name: "Velocity Tilt", category: "Tactile Micro-Interactions & Controls", description: "Scroll velocity-driven subtle card skew that settles smoothly at rest.", defaultTrigger: "scroll", allowedTriggers: ["scroll"] },
  { id: "liquid-heart", name: "Liquid Heart", category: "Tactile Micro-Interactions & Controls", description: "Organic pulsing liquid-fill heart reaction on love notes and anniversaries.", defaultTrigger: "click", allowedTriggers: ["click", "hover"] },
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

const fx = (type, enabled = true, intensity = 0.65, speed = 1, trigger = "scroll") => ({
  type, enabled, intensity, speed, trigger,
});

export const DEFAULT_CINEMATIC_CONFIG = {
  profile: "balanced",
  dimensionMode: "3d",
  depthIntensity: 0.65,
  perspectiveStrength: 1000,
  pages: {
    home: [
      fx("sunset-scroll", true, 0.7, 1, "scroll"),
      fx("particle-text", true, 0.65, 1, "hover"),
      fx("liquid-glass", true, 0.6, 1, "load"),
      fx("parallax-layers", true, 0.5, 1, "scroll"),
      fx("hero-zoom", true, 0.5, 1, "scroll"),
      fx("magnetic-button", true, 0.55, 1, "hover"),
      fx("tab-pill-glide", true, 0.6, 1, "click"),
      fx("pond-ripple", true, 0.4, 1, "hover"),
    ],
    "our-story": [
      fx("silk-page", true, 0.55, 1, "hover"),
      fx("paper-burn", true, 0.6, 1, "click"),
      fx("book-flip", true, 0.6, 1, "click"),
      fx("rising-lines", true, 0.65, 1, "scroll"),
      fx("sticky-titles", true, 0.6, 1, "scroll"),
      fx("walkthrough-zoom", true, 0.55, 1, "scroll"),
    ],
    memories: [
      fx("ink-reveal", true, 0.7, 1, "scroll"),
      fx("portal-zoom", true, 0.55, 1, "scroll"),
      fx("pond-ripple", true, 0.4, 1, "hover"),
      fx("dot-matrix-reveal", true, 0.55, 1, "scroll"),
      fx("grid-collage", true, 0.6, 1, "hover"),
      fx("warped-grid", false, 0.45, 1, "hover"),
      fx("circle-reveal", true, 0.6, 1, "scroll"),
      fx("velocity-tilt", true, 0.45, 1, "scroll"),
      fx("skeleton-handoff", true, 0.6, 1, "load"),
    ],
    "love-letter": [
      fx("silk-page", true, 0.65, 0.9, "hover"),
      fx("rising-lines", true, 0.65, 1, "scroll"),
      fx("film-grain", true, 0.35, 1, "load"),
      fx("curved-text", true, 0.6, 1, "load"),
      fx("liquid-heart", true, 0.7, 1, "click"),
    ],
    music: [
      fx("liquid-glass", true, 0.55, 1, "load"),
      fx("record-wall", true, 0.65, 1, "hover"),
      fx("pond-ripple", true, 0.35, 1, "hover"),
      fx("scroll-video", true, 0.55, 1, "scroll"),
      fx("search-expand", true, 0.6, 1, "click"),
    ],
    surprises: [
      fx("flashlight-mode", false, 0.75, 1, "click"),
      fx("glass-shatter", false, 0.65, 1, "click"),
      fx("rift-transition", false, 0.6, 1, "click"),
      fx("hold-to-confirm", true, 0.6, 1, "click"),
      fx("liquid-distortion", true, 0.55, 1, "hover"),
    ],
    proposal: [
      fx("sunset-scroll", true, 0.8, 1, "scroll"),
      fx("particle-text", true, 0.7, 1, "hover"),
      fx("floral-scramble", true, 0.6, 1, "hover"),
      fx("particle-morph", true, 0.65, 1, "load"),
      fx("liquid-heart", true, 0.75, 1, "click"),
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
  const dimensionMode = input.dimensionMode === "2d" ? "2d" : "3d";
  const depthIntensity = clamp(input.depthIntensity, 0, 1, 0.65);
  const perspectiveStrength = Math.round(clamp(input.perspectiveStrength, 600, 1600, 1000));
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

  return { profile, dimensionMode, depthIntensity, perspectiveStrength, pages };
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

export function attachHoldToConfirm(button, { durationMs = 1200, onConfirm, onProgress, onCancel } = {}) {
  if (!button || typeof window === "undefined") return () => {};
  let rafId = 0;
  let startedAt = 0;
  let holding = false;
  let confirmed = false;

  const setProgress = (value) => {
    const clamped = Math.min(1, Math.max(0, value));
    button.style.setProperty("--hold-progress", clamped.toFixed(3));
    button.classList.toggle("is-holding", holding && clamped > 0 && clamped < 1);
    onProgress?.(clamped);
  };

  const stopHold = (didCancel = true) => {
    if (!holding && !rafId) return;
    holding = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (!confirmed) {
      setProgress(0);
      if (didCancel) onCancel?.();
    }
  };

  const tick = (now) => {
    if (!holding || confirmed) return;
    const progress = (now - startedAt) / durationMs;
    if (progress >= 1) {
      confirmed = true;
      holding = false;
      rafId = 0;
      setProgress(1);
      button.classList.add("is-confirmed");
      onConfirm?.();
      return;
    }
    setProgress(progress);
    rafId = window.requestAnimationFrame(tick);
  };

  const startHold = (event) => {
    if (button.disabled || confirmed || holding) return;
    if (event.type === "pointerdown" && event.button !== 0 && event.pointerType === "mouse") return;
    if (event.type === "keydown") {
      if (event.repeat || (event.key !== " " && event.key !== "Enter")) return;
      event.preventDefault();
    }
    holding = true;
    startedAt = performance.now();
    if (event.type === "pointerdown" && typeof button.setPointerCapture === "function") {
      try { button.setPointerCapture(event.pointerId); } catch {}
    }
    setProgress(0.02);
    rafId = window.requestAnimationFrame(tick);
  };

  const onEnd = () => stopHold(true);
  const onKeyUp = (event) => {
    if (event.key === " " || event.key === "Enter") stopHold(true);
  };
  const onContext = (event) => event.preventDefault();

  button.classList.add("hold-confirm-btn");
  setProgress(0);
  button.addEventListener("pointerdown", startHold);
  button.addEventListener("pointerup", onEnd);
  button.addEventListener("pointercancel", onEnd);
  button.addEventListener("pointerleave", onEnd);
  button.addEventListener("keydown", startHold);
  button.addEventListener("keyup", onKeyUp);
  button.addEventListener("blur", onEnd);
  button.addEventListener("contextmenu", onContext);

  return () => {
    stopHold(false);
    button.removeEventListener("pointerdown", startHold);
    button.removeEventListener("pointerup", onEnd);
    button.removeEventListener("pointercancel", onEnd);
    button.removeEventListener("pointerleave", onEnd);
    button.removeEventListener("keydown", startHold);
    button.removeEventListener("keyup", onKeyUp);
    button.removeEventListener("blur", onEnd);
    button.removeEventListener("contextmenu", onContext);
  };
}

export async function withButtonProgress(button, task, { workingLabel = "", doneLabel = "", resetMs = 950 } = {}) {
  if (!button) return task(() => {});
  const originalText = button.textContent;
  const originalDisabled = button.disabled;
  let timer = 0;
  const setProgress = (ratio, label) => {
    const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));
    button.style.setProperty("--fx-btn-progress", `${pct}%`);
    if (label) button.textContent = label;
  };
  button.disabled = true;
  button.classList.add("fx-btn-progress-active");
  button.classList.remove("is-done");
  setProgress(0.18, workingLabel || originalText);
  try {
    const result = await task(setProgress);
    setProgress(1, doneLabel || originalText);
    button.classList.add("is-done");
    timer = window.setTimeout(() => {
      button.classList.remove("fx-btn-progress-active", "is-done");
      button.style.removeProperty("--fx-btn-progress");
      if (button.isConnected) {
        button.textContent = originalText;
        button.disabled = originalDisabled;
      }
    }, resetMs);
    return result;
  } catch (err) {
    if (timer) window.clearTimeout(timer);
    button.classList.remove("fx-btn-progress-active", "is-done");
    button.style.removeProperty("--fx-btn-progress");
    if (button.isConnected) {
      button.textContent = originalText;
      button.disabled = originalDisabled;
    }
    throw err;
  }
}

export function attachTabPillGlide(container, activeSelector = '[aria-current="page"], .is-active') {
  if (!container || typeof window === "undefined") return { update() {}, destroy() {} };
  let pill = container.querySelector(".fx-tab-glide-pill");
  if (!pill) {
    pill = document.createElement("span");
    pill.className = "fx-tab-glide-pill";
    pill.setAttribute("aria-hidden", "true");
    container.prepend(pill);
  }
  container.classList.add("has-tab-glide");

  const update = () => {
    const active = container.querySelector(activeSelector);
    if (!active || active.offsetParent === null) {
      pill.style.opacity = "0";
      return;
    }
    const cRect = container.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    const x = aRect.left - cRect.left + container.scrollLeft;
    const y = aRect.top - cRect.top + container.scrollTop;
    pill.style.opacity = "1";
    pill.style.width = `${Math.max(0, aRect.width)}px`;
    pill.style.height = `${Math.max(0, aRect.height)}px`;
    pill.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };

  const onResize = () => window.requestAnimationFrame(update);
  container.addEventListener("click", onResize, { passive: true });
  container.addEventListener("scroll", onResize, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  window.requestAnimationFrame(update);

  return {
    update,
    destroy() {
      container.removeEventListener("click", onResize);
      container.removeEventListener("scroll", onResize);
      window.removeEventListener("resize", onResize);
      pill?.remove();
      container.classList.remove("has-tab-glide");
    },
  };
}

export function createCinematicEngine({ getConfig } = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { applyPage() {}, updateConfig() {}, previewEffect() {}, destroy() {} };
  }

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  let activePage = "home";
  let config = normalizeCinematicConfig(getConfig?.());
  let sunsetLayer = null;
  let filmGrainLayer = null;
  let flashlightOverlay = null;
  let flashlightExit = null;
  let linkPreviewTip = null;
  let lastRippleAt = 0;
  let lastScrollY = window.scrollY || 0;
  let rafScroll = 0;
  let velTiltTimer = 0;
  let tabGlideController = null;
  let revealObserver = null;
  const ripplePool = [];
  const MAX_RIPPLES = 4;
  let rippleIndex = 0;
  const cleanups = [];

  function getEffectsMap(pageId) {
    const map = new Map();
    for (const item of config.pages[pageId] || []) {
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

  function ensureFilmGrain(intensity = 0.35) {
    if (!filmGrainLayer) {
      filmGrainLayer = document.createElement("div");
      filmGrainLayer.className = "fx-film-grain-overlay";
      filmGrainLayer.setAttribute("aria-hidden", "true");
      document.body.appendChild(filmGrainLayer);
    }
    filmGrainLayer.style.setProperty("--grain-opacity", String(0.02 + intensity * 0.06));
  }

  function isAuthModalOpen() {
    const authEl = document.getElementById("auth-view");
    return Boolean(authEl && !authEl.hidden);
  }

  function updateScrollEffects() {
    rafScroll = 0;
    if (isAuthModalOpen()) return;
    const fxMap = getEffectsMap(activePage);
    const scrollY = window.scrollY || 0;
    const velocity = Math.max(-12, Math.min(12, scrollY - lastScrollY));
    lastScrollY = scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, scrollY / maxScroll));

    const sunset = fxMap.get("sunset-scroll");
    if (sunset && config.profile !== "low") {
      const layer = ensureSunsetLayer();
      layer.classList.add("is-active");
      layer.style.setProperty("--sunset-p", String(progress));
      layer.style.setProperty("--sunset-intensity", String(sunset.intensity));
    } else if (sunsetLayer) {
      sunsetLayer.classList.remove("is-active");
    }

    if (reducedMotion()) return;

    const portal = fxMap.get("portal-zoom");
    if (portal) {
      document.querySelectorAll(`[id="${activePage}"] [data-fx-portal="true"]`).forEach((node) => {
        const rect = node.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, 1 - rect.top / (window.innerHeight || 1)));
        node.style.setProperty("--portal-p", String(p));
        node.style.setProperty("--portal-scale", String(0.08 + portal.intensity * 0.16));
      });
    }

    const parallax = fxMap.get("parallax-layers");
    if (parallax && config.profile !== "low") {
      document.querySelectorAll(`[id="${activePage}"] [data-fx-parallax="true"]`).forEach((node, idx) => {
        const depth = (idx % 2 === 0 ? 1 : -0.6) * (10 + parallax.intensity * 26);
        node.style.setProperty("--parallax-y", `${(progress * depth).toFixed(1)}px`);
      });
    }

    const heroZoom = fxMap.get("hero-zoom");
    if (heroZoom) {
      document.querySelectorAll(`[id="${activePage}"] [data-fx-hero-zoom="true"]`).forEach((node) => {
        node.style.setProperty("--hero-zoom-p", String(Math.min(1, progress * 2.5) * heroZoom.intensity));
      });
    }

    const velTilt = fxMap.get("velocity-tilt");
    if (velTilt && config.profile !== "low") {
      const skew = (velocity * 0.08 * velTilt.intensity).toFixed(2);
      document.querySelectorAll(`[id="${activePage}"] [data-fx-velocity-tilt="true"]`).forEach((node) => {
        node.style.setProperty("--vel-skew", `${skew}deg`);
      });
      if (velTiltTimer) window.clearTimeout(velTiltTimer);
      velTiltTimer = window.setTimeout(() => {
        document.querySelectorAll("[data-fx-velocity-tilt='true']").forEach((node) => {
          node.style.setProperty("--vel-skew", "0deg");
        });
      }, 140);
    }
  }

  function onScroll() {
    if (!rafScroll) rafScroll = window.requestAnimationFrame(updateScrollEffects);
  }

  function spawnRipple(x, y, intensity = 0.45, speed = 1) {
    if (reducedMotion() || config.profile === "low" || isAuthModalOpen()) return;
    const now = performance.now();
    if (now - lastRippleAt < (config.profile === "cinematic" ? 120 : 180)) return;
    lastRippleAt = now;

    // Reuse a bounded pool of DOM nodes without forced synchronous reflow
    let ring = ripplePool[rippleIndex];
    if (!ring) {
      ring = document.createElement("div");
      ring.className = "cinematic-ripple";
      ring.setAttribute("aria-hidden", "true");
      ripplePool.push(ring);
      document.body.appendChild(ring);
    }
    rippleIndex = (rippleIndex + 1) % MAX_RIPPLES;
    ring.classList.remove("is-pulsing");
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.style.setProperty("--ripple-opacity", String(0.22 + intensity * 0.45));
    ring.style.setProperty("--ripple-duration", `${Math.round(900 / Math.max(0.4, speed))}ms`);
    window.requestAnimationFrame(() => {
      if (ring.isConnected) ring.classList.add("is-pulsing");
    });
  }

  function onPointerMove(e) {
    if (isAuthModalOpen()) return;
    const fxMap = getEffectsMap(activePage);
    if (flashlightOverlay) {
      flashlightOverlay.style.setProperty("--torch-x", `${e.clientX}px`);
      flashlightOverlay.style.setProperty("--torch-y", `${e.clientY}px`);
    }
    const ripple = fxMap.get("pond-ripple");
    if (ripple && ripple.trigger === "hover") {
      spawnRipple(e.clientX, e.clientY, ripple.intensity, ripple.speed);
    }
  }

  function onPointerDown(e) {
    if (isAuthModalOpen()) return;
    const fxMap = getEffectsMap(activePage);
    const ripple = fxMap.get("pond-ripple");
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

  function triggerOverlay(className, speed = 1, durationMs = 850, buildChildren = null) {
    if (reducedMotion()) return;
    const overlay = document.createElement("div");
    overlay.className = className;
    overlay.setAttribute("aria-hidden", "true");
    const dur = Math.round(durationMs / Math.max(0.4, speed));
    overlay.style.setProperty("--fx-duration", `${dur}ms`);
    if (buildChildren) buildChildren(overlay);
    document.body.appendChild(overlay);
    window.setTimeout(() => overlay.remove(), dur + 100);
  }

  function triggerPaperBurn(speed = 1) { triggerOverlay("fx-paper-burn-overlay", speed, 900); }
  function triggerRiftTransition(speed = 1) { triggerOverlay("fx-rift-overlay", speed, 750); }
  function triggerGlassShatter(speed = 1) {
    triggerOverlay("fx-glass-shatter-overlay", speed, 850, (overlay) => {
      for (let i = 0; i < 12; i += 1) {
        const shard = document.createElement("div");
        shard.className = "fx-glass-shard";
        shard.style.setProperty("--sx", `${Math.round((Math.random() - 0.5) * 260)}px`);
        shard.style.setProperty("--sy", `${Math.round(60 + Math.random() * 220)}px`);
        shard.style.setProperty("--sr", `${Math.round((Math.random() - 0.5) * 85)}deg`);
        overlay.appendChild(shard);
      }
    });
  }

  function enhanceParticleHeading(heading, intensity = 0.65, speed = 1) {
    if (!heading || heading.dataset.fxParticleReady === "true" || reducedMotion() || config.profile === "low") return;
    const text = heading.textContent || "";
    if (!text.trim() || text.length > 90) return;
    heading.dataset.fxParticleReady = "true";
    heading.classList.add("fx-particle-heading");
    heading.setAttribute("aria-label", text);
    const chars = [];
    const nodes = [];
    const tokens = Array.from(text).reduce((acc, ch) => {
      if (ch === " ") {
        acc.push({ space: true, ch });
      } else {
        const last = acc[acc.length - 1];
        if (last && !last.space) last.chars.push(ch);
        else acc.push({ space: false, chars: [ch] });
      }
      return acc;
    }, []);
    tokens.forEach((token) => {
      if (token.space) {
        const sp = document.createElement("span");
        sp.className = "fx-particle-char is-whitespace";
        sp.textContent = token.ch;
        sp.setAttribute("aria-hidden", "true");
        chars.push(sp);
        nodes.push(sp);
        return;
      }
      const wordWrap = document.createElement("span");
      wordWrap.className = "fx-particle-word";
      wordWrap.setAttribute("aria-hidden", "true");
      token.chars.forEach((ch) => {
        const span = document.createElement("span");
        span.className = "fx-particle-char";
        span.textContent = ch;
        span.style.setProperty("--particle-duration", `${Math.round(520 / Math.max(0.4, speed))}ms`);
        chars.push(span);
        wordWrap.append(span);
      });
      nodes.push(wordWrap);
    });
    heading.replaceChildren(...nodes);
    let charCenters = null;
    const measureCenters = () => {
      charCenters = chars.map((span) => {
        if (span.classList.contains("is-whitespace")) return null;
        const r = span.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    };
    const onEnter = () => measureCenters();
    const onMove = (ev) => {
      if (!charCenters) measureCenters();
      const radius = 90 + intensity * 60;
      const force = 10 + intensity * 26;
      for (let i = 0; i < chars.length; i += 1) {
        const c = charCenters[i];
        if (!c) continue;
        const dx = c.x - ev.clientX;
        const dy = c.y - ev.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 0) {
          const factor = (1 - dist / radius) * force;
          chars[i].style.transform = `translate(${((dx / dist) * factor).toFixed(1)}px, ${((dy / dist) * factor).toFixed(1)}px)`;
        } else {
          chars[i].style.transform = "";
        }
      }
    };
    const onLeave = () => {
      charCenters = null;
      for (const span of chars) span.style.transform = "";
    };
    heading.addEventListener("pointerenter", onEnter);
    heading.addEventListener("pointermove", onMove);
    heading.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      heading.removeEventListener("pointerenter", onEnter);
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

  function enhanceMagneticButton(btn, intensity = 0.55) {
    if (!btn || btn.dataset.fxMagnetic === "true" || reducedMotion() || config.profile === "low") return;
    if (window.matchMedia && !window.matchMedia("(pointer: fine)").matches) return;
    btn.dataset.fxMagnetic = "true";
    const onMove = (ev) => {
      if (btn.disabled || btn.classList.contains("fx-btn-progress-active")) return;
      const r = btn.getBoundingClientRect();
      const dx = (ev.clientX - (r.left + r.width / 2)) * (0.14 + intensity * 0.18);
      const dy = (ev.clientY - (r.top + r.height / 2)) * (0.14 + intensity * 0.18);
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };
    const onLeave = () => { btn.style.transform = ""; };
    btn.addEventListener("pointermove", onMove);
    btn.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      btn.removeEventListener("pointermove", onMove);
      btn.removeEventListener("pointerleave", onLeave);
      delete btn.dataset.fxMagnetic;
      onLeave();
    });
  }

  function clearElementEffects() {
    while (cleanups.length) cleanups.pop()?.();
    const attrs = [
      "data-fx-ink", "data-fx-portal", "data-fx-dot-matrix", "data-fx-liquid-distort",
      "data-fx-particle-morph", "data-fx-record-wall", "data-fx-floral-scramble",
      "data-fx-grid-collage", "data-fx-warped-grid", "data-fx-walkthrough",
      "data-fx-parallax", "data-fx-scroll-video", "data-fx-rising-lines",
      "data-fx-hero-zoom", "data-fx-circle-reveal", "data-fx-curved-text",
      "data-fx-sticky-title", "data-fx-skeleton", "data-fx-velocity-tilt",
    ];
    for (const attr of attrs) {
      document.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr));
    }
  }

  function observeReveal(el) {
    if (!revealObserver && typeof IntersectionObserver !== "undefined") {
      revealObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-ink-revealed", "is-revealed");
            revealObserver.unobserve(entry.target);
          }
        }
      }, { threshold: 0.04 });
    }
    const panel = el.closest?.(".tab-panel");
    const isPanelVisible = !panel || !panel.hidden;
    if (isPanelVisible && typeof el.getBoundingClientRect === "function") {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.top < (window.innerHeight || 900) && rect.bottom > 0) {
        el.classList.add("is-ink-revealed", "is-revealed");
        return;
      }
    }
    if (revealObserver) {
      revealObserver.observe(el);
      if (isPanelVisible) {
        window.setTimeout(() => {
          if (el.isConnected && (!panel || !panel.hidden)) {
            el.classList.add("is-ink-revealed", "is-revealed");
          }
        }, 420);
      }
    } else {
      el.classList.add("is-ink-revealed", "is-revealed");
    }
  }

  function applyPage(pageId, { transition = false } = {}) {
    clearElementEffects();
    const prevPage = activePage;
    activePage = pageId || "home";
    const fxMap = getEffectsMap(activePage);
    const use3d = config.dimensionMode === "3d" && config.profile !== "low" && !reducedMotion();

    document.body.classList.toggle("fx-3d-enabled", use3d);
    document.body.style.setProperty("--fx-perspective", `${config.perspectiveStrength}px`);
    document.body.style.setProperty("--fx-depth", String(use3d ? config.depthIntensity : 0));

    document.body.classList.toggle("fx-liquid-glass", fxMap.has("liquid-glass"));
    document.body.classList.toggle("fx-logo-menu", fxMap.has("logo-menu"));
    document.body.classList.toggle("fx-toggle-squash", fxMap.has("toggle-squash"));
    document.body.classList.toggle("fx-tab-pill-glide", fxMap.has("tab-pill-glide"));
    document.body.classList.toggle("fx-origin-menu", fxMap.has("origin-aware-menu"));

    const tabNav = document.querySelector(".tab-navigation");
    if (fxMap.has("tab-pill-glide") && tabNav && !reducedMotion() && config.profile !== "low") {
      if (!tabGlideController) tabGlideController = attachTabPillGlide(tabNav);
      else tabGlideController.update();
    } else if (tabGlideController) {
      tabGlideController.destroy();
      tabGlideController = null;
    }

    if (fxMap.has("film-grain") && config.profile !== "low" && !reducedMotion()) {
      ensureFilmGrain(fxMap.get("film-grain").intensity);
    } else if (filmGrainLayer) {
      filmGrainLayer.remove();
      filmGrainLayer = null;
    }

    const panel = document.getElementById(activePage);
    if (transition && prevPage !== activePage) {
      if (fxMap.has("glass-shatter")) triggerGlassShatter(fxMap.get("glass-shatter").speed);
      else if (fxMap.has("rift-transition")) triggerRiftTransition(fxMap.get("rift-transition").speed);
      else if (fxMap.has("paper-burn")) triggerPaperBurn(fxMap.get("paper-burn").speed);
      else if (fxMap.has("book-flip") && panel) panel.classList.add("fx-book-flip-enter");
    }

    if (fxMap.get("flashlight-mode")?.trigger === "load") {
      enableFlashlight(fxMap.get("flashlight-mode").intensity);
    } else if (!fxMap.has("flashlight-mode")) {
      disableFlashlight();
    }

    if (panel) {
      if (fxMap.has("particle-text")) {
        const pt = fxMap.get("particle-text");
        panel.querySelectorAll("h1, h2").forEach((h, i) => { if (i < 2) enhanceParticleHeading(h, pt.intensity, pt.speed); });
      }
      if (fxMap.has("silk-page")) {
        const sp = fxMap.get("silk-page");
        panel.querySelectorAll(".letter-card, .memory-card, .story-card, article").forEach((c) => enhanceSilkCard(c, sp.intensity));
      }
      if (fxMap.has("magnetic-button")) {
        const mb = fxMap.get("magnetic-button");
        panel.querySelectorAll(".entry-button, .primary-btn, button.cta").forEach((b) => enhanceMagneticButton(b, mb.intensity));
      }

      const mediaCards = panel.querySelectorAll("figure, .memory-card, .gallery-item, .photo-card");
      mediaCards.forEach((el) => {
        if (fxMap.has("ink-reveal")) { el.dataset.fxInk = "true"; observeReveal(el); }
        if (fxMap.has("dot-matrix-reveal")) { el.dataset.fxDotMatrix = "true"; observeReveal(el); }
        if (fxMap.has("circle-reveal")) { el.dataset.fxCircleReveal = "true"; observeReveal(el); }
        if (fxMap.has("portal-zoom")) el.dataset.fxPortal = "true";
        if (fxMap.has("liquid-distortion")) el.dataset.fxLiquidDistort = "true";
        if (fxMap.has("grid-collage")) el.dataset.fxGridCollage = "true";
        if (fxMap.has("velocity-tilt")) el.dataset.fxVelocityTilt = "true";
        if (fxMap.has("skeleton-handoff")) el.dataset.fxSkeleton = "true";
      });

      if (fxMap.has("parallax-layers")) {
        panel.querySelectorAll(".hero-visual, .eyebrow, .placeholder-copy").forEach((el) => { el.dataset.fxParallax = "true"; });
      }
      if (fxMap.has("hero-zoom")) {
        panel.querySelectorAll(".hero-visual, .hero-card").forEach((el) => { el.dataset.fxHeroZoom = "true"; });
      }
      if (fxMap.has("rising-lines")) {
        panel.querySelectorAll("p, blockquote").forEach((el, i) => { if (i < 8) el.dataset.fxRisingLines = "true"; });
      }
      if (fxMap.has("sticky-titles")) {
        panel.querySelectorAll("h2").forEach((el) => { el.dataset.fxStickyTitle = "true"; });
      }
      if (fxMap.has("record-wall")) {
        panel.querySelectorAll(".track-card, .playlist-item").forEach((el) => { el.dataset.fxRecordWall = "true"; });
      }
      if (fxMap.has("walkthrough-zoom")) {
        panel.querySelectorAll(".story-card, .timeline-item").forEach((el) => { el.dataset.fxWalkthrough = "true"; observeReveal(el); });
      }
      if (fxMap.has("particle-morph")) {
        panel.querySelectorAll("h1, .quote").forEach((el) => { el.dataset.fxParticleMorph = "true"; });
      }
      if (fxMap.has("curved-text")) {
        panel.querySelectorAll(".eyebrow").forEach((el) => { el.dataset.fxCurvedText = "true"; });
      }
    }

    updateScrollEffects();
  }

  function previewEffect(type, options = {}) {
    const intensity = Number(options.intensity ?? 0.7);
    const speed = Number(options.speed ?? 1);
    if (type === "paper-burn") triggerPaperBurn(speed);
    else if (type === "rift-transition") triggerRiftTransition(speed);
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
    } else if (type === "film-grain") {
      ensureFilmGrain(intensity);
    } else if (type === "ink-reveal" || type === "circle-reveal" || type === "dot-matrix-reveal") {
      document.querySelectorAll(".is-ink-revealed, .is-revealed").forEach((n) => n.classList.remove("is-ink-revealed", "is-revealed"));
      window.setTimeout(() => {
        document.querySelectorAll('[data-fx-ink="true"], [data-fx-circle-reveal="true"], [data-fx-dot-matrix="true"]')
          .forEach((n) => n.classList.add("is-ink-revealed", "is-revealed"));
      }, 120);
    } else if (type === "book-flip") {
      const p = document.getElementById(activePage);
      if (p) {
        p.classList.remove("fx-book-flip-enter");
        void p.offsetWidth;
        p.classList.add("fx-book-flip-enter");
      }
    } else if (type === "liquid-heart") {
      const el = document.createElement("div");
      el.className = "fx-liquid-heart-pulse";
      el.textContent = "❤";
      el.style.cssText = "position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);font-size:48px;z-index:920;pointer-events:none;color:#d64560;";
      document.body.appendChild(el);
      window.setTimeout(() => el.remove(), 700);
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
      if (velTiltTimer) window.clearTimeout(velTiltTimer);
      tabGlideController?.destroy();
      tabGlideController = null;
      revealObserver?.disconnect();
      disableFlashlight();
      sunsetLayer?.remove();
      filmGrainLayer?.remove();
      linkPreviewTip?.remove();
      while (ripplePool.length) ripplePool.pop()?.remove();
      clearElementEffects();
    },
  };
}
