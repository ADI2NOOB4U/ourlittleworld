/**
 * Lightweight tactile haptic vibration helper (Android Chrome / supported mobile browsers).
 * - Safely no-ops on desktop and iOS Safari where navigator.vibrate is unavailable.
 * - Respects prefers-reduced-motion and optional user toggle persisted in localStorage.
 */

const HAPTICS_KEY = "olw_haptics";
let lastPulseAt = 0;

function readEnabled() {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(HAPTICS_KEY);
    if (raw === "0" || raw === "false") return false;
  } catch {
    // Ignore private-mode storage restrictions
  }
  return true;
}

let enabled = readEnabled();

export function isHapticsSupported() {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function isHapticsEnabled() {
  return enabled;
}

export function setHapticsEnabled(next) {
  enabled = Boolean(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HAPTICS_KEY, enabled ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  }
  return enabled;
}

export function triggerHaptic(pattern, { minGapMs = 60 } = {}) {
  if (!enabled || !isHapticsSupported()) return false;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    return false;
  }
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastPulseAt < minGapMs) return false;
  lastPulseAt = now;
  try {
    return Boolean(navigator.vibrate(pattern));
  } catch {
    return false;
  }
}

export const hapticTap = () => triggerHaptic(10, { minGapMs: 85 });
export const hapticHeart = () => triggerHaptic([12, 24, 16], { minGapMs: 110 });
export const hapticBurst = () => triggerHaptic([16, 26, 28], { minGapMs: 100 });
export const hapticCelebration = () => triggerHaptic([22, 42, 34, 48, 52], { minGapMs: 250 });
export const hapticWaxCrack = () => triggerHaptic([14, 22, 34], { minGapMs: 150 });
