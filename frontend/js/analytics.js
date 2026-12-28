/**
 * Privacy-safe, cookie-free funnel analytics for Our Little World.
 * - Zero fingerprinting, zero third-party trackers, zero private website content.
 * - Respects navigator.doNotTrack and explicit localStorage opt-out.
 * - Tracks aggregate milestone counts locally and emits `olw:analytics` events
 *   so a self-hosted backend collector can be attached later with consent.
 */

const STORE_KEY = "our-little-world:funnel-metrics";
const OPT_OUT_KEY = "our-little-world:analytics-opt-out";

const ALLOWED_EVENTS = new Set([
  "landing_view",
  "template_viewed",
  "signup_completed",
  "website_creation_started",
  "first_meaningful_edit",
  "preview_opened",
  "website_published",
  "share_link_copied",
  "creator_returned",
  "recipient_interaction",
]);

function isTrackingDisabled() {
  if (typeof navigator !== "undefined" && (navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true)) {
    return true;
  }
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(OPT_OUT_KEY) === "1";
  } catch {
    return true;
  }
}

export function setAnalyticsOptOut(optOut) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(OPT_OUT_KEY, optOut ? "1" : "0");
    }
  } catch {
    // Ignore storage failures
  }
}

export function trackEvent(eventName, meta = {}) {
  if (!ALLOWED_EVENTS.has(eventName) || isTrackingDisabled()) return false;
  const safeMeta = {};
  if (typeof meta.section === "string") safeMeta.section = meta.section.slice(0, 40);
  if (typeof meta.templateId === "string") safeMeta.templateId = meta.templateId.slice(0, 40);
  if (typeof meta.theme === "string") safeMeta.theme = meta.theme.slice(0, 32);

  try {
    const current = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    const counts = current.counts || {};
    counts[eventName] = (counts[eventName] || 0) + 1;
    localStorage.setItem(STORE_KEY, JSON.stringify({
      counts,
      lastEvent: eventName,
      updatedAt: new Date().toISOString(),
    }));
  } catch {
    // Ignore storage failures
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("olw:analytics", {
      detail: { event: eventName, meta: safeMeta, ts: Date.now() },
    }));
  }
  return true;
}

export function getFunnelSummary() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{"counts":{}}');
  } catch {
    return { counts: {} };
  }
}
