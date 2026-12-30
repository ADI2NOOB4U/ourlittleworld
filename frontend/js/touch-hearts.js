/**
 * Floating touch hearts on pointer interaction.
 * - Uses Pointer Events (mouse + touch + pen)
 * - Caps concurrent DOM nodes to stay smooth on mid-range mobile devices
 * - Ignores typing/form controls and canvas dragging
 * - Respects prefers-reduced-motion
 */

import { hapticTap } from "./haptics.js";

const MAX_ACTIVE_HEARTS = 14;
const HEART_COLORS = ["#d64560", "#e8c4a2", "#d99aa8", "#c8526e"];
const IGNORE_SELECTOR = "input, textarea, select, option, canvas, video, [contenteditable='true']";

let activeCount = 0;
let initialized = false;
let cleanupFn = null;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function initTouchHearts() {
  if (initialized || typeof document === "undefined") return cleanupFn;
  initialized = true;

  const layer = document.createElement("div");
  layer.className = "touch-hearts-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);

  let lastSpawnAt = 0;

  const onPointerDown = (event) => {
    if (prefersReducedMotion()) return;
    if (event.button != null && event.button !== 0 && event.pointerType === "mouse") return;
    const target = event.target;
    if (target instanceof Element && target.closest(IGNORE_SELECTOR)) return;

    const now = performance.now();
    if (now - lastSpawnAt < 75) return;
    if (activeCount >= MAX_ACTIVE_HEARTS) return;
    lastSpawnAt = now;
    hapticTap();

    const count = event.pointerType === "touch" ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      if (activeCount >= MAX_ACTIVE_HEARTS) break;
      activeCount += 1;
      const heart = document.createElement("span");
      heart.className = "touch-heart-particle";
      const jitterX = (Math.random() - 0.5) * 26;
      const driftX = (Math.random() - 0.5) * 34;
      const rise = 48 + Math.random() * 44;
      const scale = 0.72 + Math.random() * 0.48;
      heart.style.left = `${event.clientX + jitterX}px`;
      heart.style.top = `${event.clientY}px`;
      heart.style.color = HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)];
      heart.style.setProperty("--th-dx", `${driftX}px`);
      heart.style.setProperty("--th-dy", `-${rise}px`);
      heart.style.setProperty("--th-scale", `${scale}`);
      heart.textContent = "♥";
      layer.append(heart);
      window.setTimeout(() => {
        heart.remove();
        activeCount = Math.max(0, activeCount - 1);
      }, 920);
    }
  };

  document.addEventListener("pointerdown", onPointerDown, { passive: true });

  cleanupFn = () => {
    document.removeEventListener("pointerdown", onPointerDown);
    layer.remove();
    activeCount = 0;
    initialized = false;
  };
  return cleanupFn;
}
