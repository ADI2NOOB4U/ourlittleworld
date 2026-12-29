/**
 * Scroll-Controlled 180-Frame Cinematic Film for Our Little World.
 *
 * Asset source (verified):
 * - Optimized WebP frames ship in assets/images/scroll-film/{compact,mobile}/.
 * - The static poster uses frame 1 from the matching responsive tier.
 *
 * Mobile-first performance strategy:
 * - Shows optimized ezgif-frame-001.webp immediately as static poster.
 * - Never downloads all 180 frames (~50 MB) upfront.
 * - Waits for the first scroll before fetching keyframes.
 * - Progressively fetches only a small sliding window around scroll position.
 * - Keeps bounded decoded ImageBitmap LRU cache (14 mobile / 24 desktop),
 *   calling .close() on evicted bitmaps immediately.
 * - Automatically falls back to static framed stills on prefers-reduced-motion,
 *   Save-Data, 2G networks, or repeated fetch failures.
 */
import { onLanguageChange, t } from "./i18n.js";

const TOTAL_FRAMES = 180;
const KEYFRAME_STRIDE = 12;
const FRAME_DIR = "assets/images/scroll-film";

function getAnimationTier() {
  if (typeof navigator === "undefined") return "original";
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const effectiveType = conn?.effectiveType || "";
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return "mobile";
  if (conn?.saveData || /(^|-)2g$/.test(effectiveType) || effectiveType === "slow-2g") return "mobile";
  if (effectiveType === "2g" || effectiveType === "3g") return "mobile";
  if (window.matchMedia("(max-width: 47.999rem)").matches) return "mobile";
  if (window.matchMedia("(max-width: 60rem)").matches) return "compact";
  return "original";
}

const ANIMATION_TIER = getAnimationTier();

const STORY_CHAPTERS = [
  {
    time: "01 · Sealed",
    title: "Sealed for one person",
    copy: "A cream cotton envelope, a burgundy wax seal, and warm morning light.",
  },
  {
    time: "02 · Opening",
    title: "The seal gives way",
    copy: "Golden light escapes as the envelope unfolds into a private little world.",
  },
  {
    time: "03 · Unfolding",
    title: "Memories in bloom",
    copy: "Petals drift along the path through chapters, photographs, and shared songs.",
  },
  {
    time: "04 · Keepsake",
    title: "Made to be kept",
    copy: "A luminous rose at the centre — calm, personal, and unmistakably yours.",
  },
];
const MOBILE_STORY_CAPTIONS = [
  "landingPage.preview.filmCaptionSealed",
  "landingPage.preview.filmCaptionUnfolds",
  "landingPage.preview.filmCaptionKeepsake",
];

let activeCleanup = null;

export function frameUrl(index) {
  const clamped = Math.max(1, Math.min(TOTAL_FRAMES, Math.round(index)));
  const name = `ezgif-frame-${String(clamped).padStart(3, "0")}`;
  if (ANIMATION_TIER === "mobile") return `${FRAME_DIR}/mobile/${name}.webp`;
  return `${FRAME_DIR}/compact/${name}.webp`;
}

function shouldUseStillFallback() {
  if (typeof window === "undefined") return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn?.saveData) return true;
  if (conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)) return true;
  if (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 2) return true;
  return false;
}

function drawCover(ctx, source, cw, ch, focusX = 0.5, focusY = 0.5) {
  const sw = source.width || source.naturalWidth || 1280;
  const sh = source.height || source.naturalHeight || 720;
  if (!sw || !sh || !cw || !ch) return;
  const scale = Math.max(cw / sw, ch / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = (cw - dw) * focusX;
  const dy = (ch - dh) * focusY;
  ctx.drawImage(source, dx, dy, dw, dh);
}

function drawContain(ctx, source, cw, ch) {
  const sw = source.width || source.naturalWidth || 1280;
  const sh = source.height || source.naturalHeight || 720;
  if (!sw || !sh || !cw || !ch) return;
  const scale = Math.min(cw / sw, ch / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(source, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
}

export function destroyScrollFilm() {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

export function initScrollFilm(containerSelector = "#scroll-film-background") {
  destroyScrollFilm();
  const section = document.querySelector(containerSelector) || document.querySelector("#scroll-film-background");
  if (!section) return null;

  const stage = section.closest(".scroll-film-section") || section;
  stage.hidden = false;
  section.hidden = false;
  const canvas = section.querySelector("#scroll-film-canvas");
  const posterImg = section.querySelector("#scroll-film-poster");
  const fallback = null;
  const captionTag = section.querySelector("#scroll-film-caption-tag");
  const captionTitle = section.querySelector("#scroll-film-caption-title");
  const captionCopy = section.querySelector("#scroll-film-caption-copy");
  const progressFill = section.querySelector("#scroll-film-progress-fill");
  if (!canvas) return null;

  const isMobile = window.matchMedia("(max-width: 47.999rem)").matches;
  const maxDecoded = isMobile ? 14 : 24;
  const windowRadius = isMobile ? 4 : 8;
  const maxConcurrent = isMobile ? 2 : 4;

  let destroyed = false;
  let rafId = null;
  let loadStarted = false;
  let targetFrame = 1;
  let currentFrameFloat = 1;
  let lastDrawnFrame = -1;
  let loadFailures = 0;
  let activeFetches = 0;
  let queueTimer = null;
  let idleTimer = null;
  let idleCallbackId = null;

  const blobCache = new Map(); // frameIdx -> Blob
  const bitmapCache = new Map(); // frameIdx -> ImageBitmap
  const pending = new Set();
  const fetchQueue = [];
  const queuedSet = new Set();

  function disposeBitmaps() {
    for (const bmp of bitmapCache.values()) {
      try { bmp.close?.(); } catch {}
    }
    bitmapCache.clear();
  }

  function enableStillFallback() {
    if (destroyed) return;
    stage.classList.add("is-fallback");
    section.classList.remove("is-film-ready");
    stage.hidden = false;
    section.hidden = false;
    if (fallback) fallback.hidden = false;
    if (canvas) canvas.hidden = true;
    if (posterImg) posterImg.hidden = false;
    disposeBitmaps();
  }

  function evictBitmapsIfNeeded(centerFrame) {
    if (bitmapCache.size <= maxDecoded) return;
    const keys = [...bitmapCache.keys()]
      .filter((k) => k !== 1) // keep poster frame pinned
      .sort((a, b) => Math.abs(b - centerFrame) - Math.abs(a - centerFrame));
    while (bitmapCache.size > maxDecoded && keys.length) {
      const oldest = keys.shift();
      const bmp = bitmapCache.get(oldest);
      bitmapCache.delete(oldest);
      try { bmp?.close?.(); } catch {}
    }
  }

  async function ensureBitmap(frameIdx) {
    if (bitmapCache.has(frameIdx)) return bitmapCache.get(frameIdx);
    const blob = blobCache.get(frameIdx);
    if (!blob || typeof createImageBitmap !== "function") return null;
    try {
      const bmp = await createImageBitmap(blob);
      if (destroyed) {
        bmp.close?.();
        return null;
      }
      bitmapCache.set(frameIdx, bmp);
      evictBitmapsIfNeeded(targetFrame);
      return bmp;
    } catch {
      return null;
    }
  }

  function findNearestLoaded(desired) {
    if (bitmapCache.has(desired)) return desired;
    let best = -1;
    let bestDist = Infinity;
    for (const key of bitmapCache.keys()) {
      const d = Math.abs(key - desired);
      if (d < bestDist) {
        bestDist = d;
        best = key;
      }
    }
    return best;
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      lastDrawnFrame = -1;
    }
  }

  function drawFrame(frameIdx) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    resizeCanvas();
    const chosen = findNearestLoaded(frameIdx);
    if (chosen === -1) return;
    const bmp = bitmapCache.get(chosen);
    if (!bmp) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (isMobile) drawContain(ctx, bmp, canvas.width, canvas.height);
    else drawCover(ctx, bmp, canvas.width, canvas.height, 0.5, 0.5);
    lastDrawnFrame = chosen;
    if (posterImg && !posterImg.hidden) {
      posterImg.hidden = true;
    }
  }

  async function fetchFrame(frameIdx) {
    if (destroyed || blobCache.has(frameIdx) || pending.has(frameIdx)) return false;
    pending.add(frameIdx);
    activeFetches += 1;
    try {
      const res = await fetch(frameUrl(frameIdx), { cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (destroyed) return false;
      blobCache.set(frameIdx, blob);
      if (Math.abs(frameIdx - targetFrame) <= windowRadius + 4 || frameIdx === 1 || frameIdx % KEYFRAME_STRIDE === 1) {
        await ensureBitmap(frameIdx);
      }
      if (frameIdx === 1 || Math.abs(frameIdx - Math.round(currentFrameFloat)) <= 2) {
        drawFrame(Math.round(currentFrameFloat));
      }
      return true;
    } catch {
      loadFailures += 1;
      if (loadFailures >= 8 && bitmapCache.size === 0) {
        enableStillFallback();
      }
      return false;
    } finally {
      pending.delete(frameIdx);
      activeFetches -= 1;
      pumpQueue();
    }
  }

  function enqueue(frameIdx, priority = false) {
    if (frameIdx < 1 || frameIdx > TOTAL_FRAMES) return;
    if (blobCache.has(frameIdx) || pending.has(frameIdx) || queuedSet.has(frameIdx)) return;
    queuedSet.add(frameIdx);
    if (priority) fetchQueue.unshift(frameIdx);
    else fetchQueue.push(frameIdx);
  }

  function pumpQueue() {
    if (destroyed || section.classList.contains("is-fallback")) return;
    while (activeFetches < maxConcurrent && fetchQueue.length) {
      const next = fetchQueue.shift();
      queuedSet.delete(next);
      if (!blobCache.has(next) && !pending.has(next)) {
        fetchFrame(next);
      }
    }
  }

  function queueNearbyFrames(center) {
    for (let d = 0; d <= windowRadius; d += 1) {
      enqueue(center + d, true);
      if (d > 0) enqueue(center - d, true);
    }
    pumpQueue();
  }

  function startProgressiveLoad() {
    if (loadStarted || destroyed) return;
    loadStarted = true;
    section.classList.add("is-film-ready");

    // The poster is already painted before network frames begin.
    enqueue(1, true);
    const mobileStride = isMobile ? 36 : KEYFRAME_STRIDE;
    for (let i = 1 + mobileStride; i < TOTAL_FRAMES; i += mobileStride) {
      enqueue(i, false);
    }
    enqueue(TOTAL_FRAMES, false);
    pumpQueue();
  }

  function scheduleIdleStart() {
    if (loadStarted || destroyed || shouldUseStillFallback()) return;
    const begin = () => {
      idleCallbackId = null;
      idleTimer = null;
      startProgressiveLoad();
    };
    if (typeof window.requestIdleCallback === "function") {
      idleCallbackId = window.requestIdleCallback(begin, { timeout: 2500 });
    } else {
      idleTimer = window.setTimeout(begin, 1400);
    }
  }

  function updateCaption(progress) {
    const chapters = isMobile ? MOBILE_STORY_CAPTIONS : STORY_CHAPTERS;
    const idx = Math.min(chapters.length - 1, Math.floor(progress * chapters.length));
    const chapter = chapters[idx];
    const title = isMobile ? t(chapter) : chapter.title;
    if (captionTag && captionTag.textContent !== chapter.time) captionTag.textContent = chapter.time;
    if (captionTitle && captionTitle.textContent !== title) captionTitle.textContent = title;
    if (captionCopy && !isMobile && captionCopy.textContent !== chapter.copy) captionCopy.textContent = chapter.copy;
    if (progressFill) progressFill.style.transform = `scaleX(${progress.toFixed(3)})`;
  }

  function getProgress() {
    if (isMobile && stage !== section) {
      const rect = stage.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      return Math.min(1, Math.max(0, -rect.top / travel));
    }
    const root = document.documentElement;
    const scrollable = Math.max(1, root.scrollHeight - window.innerHeight);
    return Math.min(1, Math.max(0, window.scrollY / scrollable));
  }

  const removeLanguageListener = onLanguageChange(() => updateCaption(getProgress()));

  function tick() {
    if (destroyed) return;
    const progress = getProgress();
    targetFrame = 1 + Math.round(progress * (TOTAL_FRAMES - 1));
    currentFrameFloat += (targetFrame - currentFrameFloat) * (isMobile ? 0.24 : 0.18);
    const desired = Math.max(1, Math.min(TOTAL_FRAMES, Math.round(currentFrameFloat)));

    if (blobCache.has(desired) && !bitmapCache.has(desired)) {
      ensureBitmap(desired);
    }
    if (desired !== lastDrawnFrame) {
      drawFrame(desired);
    }
    updateCaption(progress);

    if (Math.abs(targetFrame - currentFrameFloat) > 0.08) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function isOverlayOpen() {
    const authEl = document.getElementById("auth-view");
    const editorEl = document.getElementById("editor-panel");
    return Boolean((authEl && !authEl.hidden) || (editorEl && !editorEl.hidden));
  }

  function onScroll() {
    if (destroyed || section.classList.contains("is-fallback") || isOverlayOpen()) return;
    if (!loadStarted) startProgressiveLoad();
    if (!rafId) rafId = requestAnimationFrame(tick);
    if (queueTimer) clearTimeout(queueTimer);
    queueTimer = window.setTimeout(() => queueNearbyFrames(targetFrame), 90);
  }

  function onResize() {
    if (destroyed || section.classList.contains("is-fallback")) return;
    resizeCanvas();
    drawFrame(Math.round(currentFrameFloat));
  }

  if (shouldUseStillFallback()) {
    enableStillFallback();
  } else {
    if (fallback) fallback.hidden = true;
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    updateCaption(getProgress());
    scheduleIdleStart();
    if (window.scrollY > 0) onScroll();
  }

  activeCleanup = () => {
    destroyed = true;
    stage.hidden = true;
    section.hidden = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (queueTimer) clearTimeout(queueTimer);
    if (idleTimer) clearTimeout(idleTimer);
    if (idleCallbackId && typeof window.cancelIdleCallback === "function") {
      window.cancelIdleCallback(idleCallbackId);
    }
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    removeLanguageListener();
    disposeBitmaps();
    blobCache.clear();
  };

  return {
    destroy: destroyScrollFilm,
    getStats: () => ({
      totalFrames: TOTAL_FRAMES,
      blobsLoaded: blobCache.size,
      bitmapsDecoded: bitmapCache.size,
      currentFrame: Math.round(currentFrameFloat),
    }),
  };
}
