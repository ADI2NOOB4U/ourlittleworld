import { demoWebsite, themePresets, normalizeWebsiteConfig } from "../data/content.js";
import { buildNatureDemoWebsite } from "../data/nature-demo.js";
import { buildParentsDemoWebsite } from "../data/parents-demo.js";
import { initNavigation, showTab, refreshNavigationTabs } from "./navigation.js?v=2";
import {
  initMusic,
  setMusicTab,
  setPlaylistConfig,
  togglePlayPause,
  startMusic,
  preloadMusicForRoute,
  getPlaybackState,
  previewTrack,
  playNext,
  playPrev,
  setVolume,
  seekTo,
  duckMusic,
  restoreMusic,
  pauseMusicForEmbed,
} from "./music.js";
import { createCinematicEngine, normalizeCinematicConfig } from "./cinematic-effects.js";
import { initCreatorAuth } from "./auth.js";
import { initLanding } from "./landing.js?v=3";
import { initScrollFilm, destroyScrollFilm } from "./scroll-film.js?v=2";
import { initAppLoader, initNetworkStatus } from "./loader.js";
import { initPublicPages } from "./public-pages.js?v=3";
import { getApiBase } from "./api-base.js";
import { createTurnstileWidget } from "./turnstile.js";
import { getPreferredVariantId, sanitizeSafeImageUrl } from "./storage.js";
import { parseMediaEmbed, renderMediaEmbed } from "./embeds.js";

const appLoader = initAppLoader({ slowAfterMs: 550, verySlowAfterMs: 3000 });
initNetworkStatus();

const BRAND_ORBIT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" opacity="0.45"/><ellipse cx="12" cy="12" rx="8.5" ry="3.4" transform="rotate(-28 12 12)"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>';
import { initMotion, prepareEntryPassword, finishHeartUnlock } from "./motion.js";
import { initMemoryGame } from "./memory-game.js";
import { initLoveQuiz } from "./love-quiz.js";
import { initCatchHearts, cancelCatchHearts } from "./catch-hearts.js";
import { initUnscrambleGame } from "./unscramble-game.js";
import { initLetterExperience } from "./letter-experience.js?v=5";
import { initProposal, cancelProposal } from "./proposal.js";
import { initFlowerGarden, cancelFlowerGarden } from "./flower-garden.js?v=2";
import { initNatureFlora, cancelNatureFlora } from "./nature-flora.js?v=1";
import { initNatureFieldNotes, cancelNatureFieldNotes } from "./nature-field-notes.js?v=1";
import { mountRecipientFeedback, recordPublicInsightEvent } from "./recipient-feedback.js?v=1";
import { initHeartRose, initOptionalSurprises } from "./extras.js?v=3";
import { initJustUs } from "./just-us.js";
import { renderHandwrittenLetterReader, normalizeLoveLetterMode } from "./handwritten-letter.js";
import { initBonusCorner } from "./bonus-corner.js";
import {
  renderPublicPhotoShowcase,
  createOverlayRevealElement,
  renderCustomPhotoComposition,
  normalizePhotoModeConfig,
} from "./photo-mode.js";
import { renderVoiceNotesPlayer } from "./voice-notes.js";
import { getLanguage, initI18n, mountLanguageSelector, onLanguageChange, setSeoMeta, t } from "./i18n.js";
import { initGlassBreakIntro } from "./glass-intro.js";
import { initTouchHearts } from "./touch-hearts.js?v=2";
import { trackEvent } from "./analytics.js";
import { initPoseCamera, stopPoseCamera } from "./pose-camera.js";
import { getMediaUrl, pruneUnusedMediaUrls, decodePublishedWorld, saveDraftToStorage } from "./storage.js";
import {
  calculateRelationshipDuration,
  getEventCountdown,
  formatDisplayDate,
  sortEntriesByDate,
} from "./dates.js";

const creatorAuth = initCreatorAuth();

const params = new URLSearchParams(window.location.search);
const editorMode = params.get("mode") === "editor";
const viewParam = params.get("view");
const actionParam = params.get("action");
const sampleParam = params.get("sample");
const publishedToken = params.get("w");
const publishedFlag = params.get("published") === "1";
const publicSlug = params.get("public");
const websiteId = params.get("websiteId");
const decodedPublished = publishedToken ? decodePublishedWorld(publishedToken) : null;
const isPublishedView = Boolean(decodedPublished || publishedFlag || publicSlug);
initMotion({ cinematic: !editorMode || isPublishedView });
const creatorSession = creatorAuth.getSession();
const requestedDraftKey = params.get("draftKey");
const creatorId = params.get("creator") || creatorSession?.id;
const previewMode = params.get("mode") === "preview";
const isSampleDemo = !isPublishedView && !websiteId && !editorMode && !previewMode && !requestedDraftKey;
let sampleVariant = isSampleDemo && (sampleParam === "nature" || sampleParam === "parents") ? sampleParam : "blank";
let sampleParentRole = params.get("role") === "mother-to-father" ? "mother-to-father" : "father-to-mother";
let glassIntroShown = false;
const hasRomanticHash = /^#(our-story|memories|music|voice-notes|game-zone|memory-match|love-quiz|catch-hearts|unscramble-love|surprises|heart-rose|flower-garden|pose-camera|roblox-surprise|optional-surprises|just-us|bonus-corner|surprise|love-letter)$/.test(window.location.hash);
const hasPublicHash = /^#(feedback|contact|support)$/.test(window.location.hash);
let inLandingMode = !isPublishedView && !editorMode && !previewMode && !requestedDraftKey && !params.get("creator") && viewParam !== "world" && !(sampleParam === "nature" || sampleParam === "parents") && (!hasRomanticHash || hasPublicHash);
const draftKey = requestedDraftKey || (creatorId
  ? `our-little-world:draft:creator:${creatorId}:${websiteId || demoWebsite.publishing.slug}`
  : `our-little-world:draft:public-template:${websiteId || demoWebsite.publishing.slug}`);

let savedDraft = decodedPublished || null;
let serverDraftUpdatedAt = null;
let publicUnavailable = false;
if (previewMode && !websiteId && !requestedDraftKey && !publicSlug) {
  publicUnavailable = true;
}
let publicPasswordRequired = false;
let publicCaptchaRequired = false;
let publicGuestAccess = { enabled: false, code: "" };
const apiBase = getApiBase();
if (!savedDraft && publicSlug) {
  try {
    const response = await fetch(`${apiBase}/api/public/websites/${encodeURIComponent(publicSlug)}`);
    if (response.ok) {
      const result = await response.json();
      savedDraft = result.website?.config || null;
      publicPasswordRequired = Boolean(result.website?.passwordRequired);
      publicCaptchaRequired = Boolean(result.website?.captchaRequired);
      publicGuestAccess = result.website?.guestAccess?.enabled
        ? { enabled: true, code: String(result.website.guestAccess.code || "") }
        : { enabled: false, code: "" };
      if (!savedDraft) publicUnavailable = true;
    } else {
      publicUnavailable = true;
    }
  } catch {
    savedDraft = null;
    publicUnavailable = true;
  }
}
if (!savedDraft && websiteId) {
  try {
    const response = await fetch(`${apiBase}/api/websites/${encodeURIComponent(websiteId)}`, { credentials: "include" });
    if (response.ok) {
      const result = await response.json();
      savedDraft = result.website?.draft_config || null;
      serverDraftUpdatedAt = result.website?.updated_at || null;
      if (!savedDraft) publicUnavailable = true;
    } else {
      publicUnavailable = true;
    }
  } catch {
    savedDraft = null;
    publicUnavailable = true;
  }
}
if (!savedDraft && !publicUnavailable) {
  try {
    savedDraft = JSON.parse(localStorage.getItem(draftKey));
  } catch {
    savedDraft = null;
  }
}

let config = normalizeWebsiteConfig(savedDraft);
const cinematicEngine = createCinematicEngine({ getConfig: () => config.cinematic });
if (websiteId && !isPublishedView) {
  config.id = websiteId;
}
if (publicUnavailable) {
  if (websiteId && !isPublishedView) {
    const unavailable = document.querySelector("#public-unavailable");
    const heading = unavailable?.querySelector("h1");
    const message = unavailable?.querySelector("p:not(.eyebrow)");
    if (heading) heading.textContent = "Creator draft unavailable";
    if (message) message.textContent = "This draft could not be loaded for your account. It may have been removed or you may not have permission to access it.";
  }
  document.querySelector("#public-unavailable")?.removeAttribute("hidden");
  document.querySelector("#entry-flow")?.setAttribute("hidden", "");
}
const SESSION_KEY = `our-little-world-entered:${creatorId || "public"}:${config.id || config.publishing.slug}`;

const appShell = document.querySelector(".app-shell");
const entryFlow = document.querySelector("#entry-flow");
const welcome = document.querySelector("#entry-welcome");
const passwordForm = document.querySelector("#entry-password");
const beginButton = document.querySelector("#entry-begin");
const passwordInput = document.querySelector("#entry-answer");
const errorMessage = document.querySelector("#entry-error");
const musicControl = document.querySelector(".music-control");
const makeCopyButton = document.querySelector("#make-copy");

const NAV_ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>',
  "our-story": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
  "game-zone": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 12h4M8 10v4"/><circle cx="15.5" cy="11" r="1"/><circle cx="18" cy="13.5" r="1"/></svg>',
  surprises: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><rect x="2" y="7" width="20" height="5" rx="1"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7Z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z"/></svg>',
  "love-letter": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
};

/* =========================================================
   THEME & APPEARANCE
   ========================================================= */
function clearInlineThemeOverrides(root = document.documentElement) {
  root.style.removeProperty("--accent-soft");
  root.style.removeProperty("--accent-primary");
  root.style.removeProperty("--bg-primary");
  root.style.removeProperty("--accent-secondary");
}

function getHexLuminance(hex) {
  const clean = String(hex || "").trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function applyTheme(theme, appearance = config.appearance) {
  const root = document.documentElement;
  const presetId = themePresets[appearance?.preset]
    ? appearance.preset
    : themePresets[theme?.preset]
      ? theme.preset
      : "deep-wine";
  const preset = themePresets[presetId];
  root.dataset.theme = presetId;
  root.dataset.font = appearance?.fontPairing || "editorial";
  root.dataset.atmosphere = appearance?.atmosphere || "ambient";
  root.dataset.decorations = appearance?.showDecorations === false ? "off" : "on";

  const useCustom = (key, fallback) => (theme?.[key] && theme[key].toLowerCase() !== fallback.toLowerCase());
  if (useCustom("blush", preset.blush)) root.style.setProperty("--accent-soft", theme.blush);
  else root.style.removeProperty("--accent-soft");

  if (useCustom("burgundy", preset.burgundy)) root.style.setProperty("--accent-primary", theme.burgundy);
  else root.style.removeProperty("--accent-primary");

  // Guard against a mismatched legacy cream/dark background override breaking text contrast.
  const isLightPreset = presetId === "warm-cream";
  const customBgLum = getHexLuminance(theme?.cream);
  const bgMatchesPresetMode = customBgLum == null
    || (isLightPreset ? customBgLum >= 0.55 : customBgLum < 0.35);
  if (useCustom("cream", preset.cream) && bgMatchesPresetMode) {
    root.style.setProperty("--bg-primary", theme.cream);
  } else {
    root.style.removeProperty("--bg-primary");
  }

  if (useCustom("gold", preset.gold)) root.style.setProperty("--accent-secondary", theme.gold);
  else root.style.removeProperty("--accent-secondary");

  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bgMatchesPresetMode ? (theme?.cream || preset.cream) : preset.cream);
}

/* =========================================================
   LIGHTBOX FOR MEMORIES
   ========================================================= */
let lightboxItems = [];
let lightboxIndex = 0;
let lastLightboxFocus = null;
let touchStartX = null;

const lightboxModal = document.querySelector("#lightbox-modal");
const lightboxImg = document.querySelector("#lightbox-img");
const lightboxTitle = document.querySelector("#lightbox-title");
const lightboxCaption = document.querySelector("#lightbox-caption");
const lightboxDate = document.querySelector("#lightbox-date");
const lightboxClose = document.querySelector("#lightbox-close");
const lightboxPrev = document.querySelector("#lightbox-prev");
const lightboxNext = document.querySelector("#lightbox-next");

async function showLightboxItem(index) {
  if (!lightboxItems.length) return;
  lightboxIndex = (index + lightboxItems.length) % lightboxItems.length;
  const item = lightboxItems[lightboxIndex];
  const preferredId = getPreferredVariantId(item, "lightbox");
  const src = item.url || (preferredId ? await getMediaUrl(preferredId) : "");
  if (lightboxImg) {
    lightboxImg.src = src || "";
    lightboxImg.alt = item.title || item.caption || "Memory photo";
  }
  if (lightboxTitle) lightboxTitle.textContent = item.title || "";
  if (lightboxCaption) lightboxCaption.textContent = item.caption || "";
  if (lightboxDate) lightboxDate.textContent = formatDisplayDate(item.date);
  const multi = lightboxItems.length > 1;
  if (lightboxPrev) lightboxPrev.hidden = !multi;
  if (lightboxNext) lightboxNext.hidden = !multi;
}

function openLightbox(items, startIndex = 0) {
  if (!lightboxModal || !items.length) return;
  lightboxItems = items;
  lastLightboxFocus = document.activeElement;
  lightboxModal.hidden = false;
  showLightboxItem(startIndex);
  lightboxClose?.focus();
}

function closeLightbox() {
  if (!lightboxModal || lightboxModal.hidden) return;
  lightboxModal.hidden = true;
  if (lastLightboxFocus?.focus) lastLightboxFocus.focus();
  lastLightboxFocus = null;
}

lightboxClose?.addEventListener("click", closeLightbox);
lightboxPrev?.addEventListener("click", () => showLightboxItem(lightboxIndex - 1));
lightboxNext?.addEventListener("click", () => showLightboxItem(lightboxIndex + 1));
lightboxModal?.addEventListener("click", (event) => {
  if (event.target === lightboxModal) closeLightbox();
});
lightboxModal?.addEventListener("touchstart", (event) => {
  touchStartX = event.touches[0]?.clientX ?? null;
}, { passive: true });
lightboxModal?.addEventListener("touchend", (event) => {
  if (touchStartX == null) return;
  const endX = event.changedTouches[0]?.clientX ?? touchStartX;
  const diff = endX - touchStartX;
  touchStartX = null;
  if (Math.abs(diff) > 48) {
    showLightboxItem(lightboxIndex + (diff < 0 ? 1 : -1));
  }
}, { passive: true });

document.addEventListener("keydown", (event) => {
  if (!lightboxModal || lightboxModal.hidden) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeLightbox();
  } else if (event.key === "ArrowLeft") {
    showLightboxItem(lightboxIndex - 1);
  } else if (event.key === "ArrowRight") {
    showLightboxItem(lightboxIndex + 1);
  }
});

/* =========================================================
   DYNAMIC SECTION RENDERERS
   ========================================================= */
let counterIntervalId = null;
let counterRefs = null;

function stopRelationshipCounter() {
  if (counterIntervalId !== null) {
    window.clearInterval(counterIntervalId);
    counterIntervalId = null;
  }
}

const SAMPLE_BLANK_START_DATE = "2026-07-08";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function timerUnitLabel(unitKey, count) {
  if (unitKey === "totalDays") return t("recipient.timerUnits.totalDays");
  if (unitKey === "futureDays") {
    return t(count === 1 ? "recipient.timerUnits.dayUntil" : "recipient.timerUnits.daysUntil");
  }
  const singularMap = {
    years: "year",
    months: "month",
    days: "day",
    hours: "hour",
    minutes: "minute",
    seconds: "second",
  };
  const singularKey = singularMap[unitKey];
  if (count === 1 && singularKey) return t(`recipient.timerUnits.${singularKey}`);
  return t(`recipient.timerUnits.${unitKey}`);
}

function updateCounterValues() {
  if (!counterRefs?.targets?.length) return;
  const now = new Date();
  const duration = calculateRelationshipDuration(config.dates?.started, now);
  if (!duration) return;

  const setIfChanged = (node, text) => {
    if (node && node.textContent !== text) node.textContent = text;
  };

  const unitData = duration.isFuture
    ? {
        futureDays: { value: duration.totalDays.toLocaleString(), label: timerUnitLabel("futureDays", duration.totalDays) },
        bannerTotalDays: { value: duration.totalDays.toLocaleString(), label: timerUnitLabel("futureDays", duration.totalDays) },
        hours: { value: pad2(duration.hours), label: timerUnitLabel("hours", duration.hours) },
        minutes: { value: pad2(duration.minutes), label: timerUnitLabel("minutes", duration.minutes) },
        seconds: { value: pad2(duration.seconds), label: timerUnitLabel("seconds", duration.seconds) },
      }
    : {
        years: { value: String(duration.years), label: timerUnitLabel("years", duration.years) },
        months: { value: String(duration.months), label: timerUnitLabel("months", duration.months) },
        days: { value: String(duration.days), label: timerUnitLabel("days", duration.days) },
        totalDays: { value: duration.totalDays.toLocaleString(), label: timerUnitLabel("totalDays", duration.totalDays) },
        bannerTotalDays: { value: duration.totalDays.toLocaleString(), label: timerUnitLabel("days", duration.totalDays) },
        hours: { value: pad2(duration.hours), label: timerUnitLabel("hours", duration.hours) },
        minutes: { value: pad2(duration.minutes), label: timerUnitLabel("minutes", duration.minutes) },
        seconds: { value: pad2(duration.seconds), label: timerUnitLabel("seconds", duration.seconds) },
      };

  for (const target of counterRefs.targets) {
    const entry = unitData[target.unitKey];
    if (!entry) continue;
    setIfChanged(target.valueEl, entry.value);
    setIfChanged(target.labelEl, entry.label);
  }
}

function renderRelationshipCounter() {
  const el = document.querySelector("#relationship-counter");
  const banner = document.querySelector("#world-live-timer");
  stopRelationshipCounter();
  counterRefs = null;

  if (inLandingMode || publicUnavailable || !config.home?.showCounter) {
    if (el) el.hidden = true;
    if (banner) banner.hidden = true;
    return;
  }
  const duration = calculateRelationshipDuration(config.dates?.started, new Date());
  if (!duration) {
    if (el) el.hidden = true;
    if (banner) banner.hidden = true;
    return;
  }

  const units = config.home.counterUnits || {};
  const targets = [];
  let needsSecondTicks = false;

  // 1. All-Tabs Live Timer Banner (#world-live-timer)
  const showBanner = banner && config.home.showTimerAllTabs !== false;
  if (showBanner) {
    const bannerSpecs = [];
    if (duration.isFuture) {
      bannerSpecs.push("bannerTotalDays");
      if (units.hours !== false) bannerSpecs.push("hours");
      if (units.minutes !== false) bannerSpecs.push("minutes");
      if (units.seconds !== false) bannerSpecs.push("seconds");
    } else {
      if (units.totalDays !== false) {
        bannerSpecs.push("bannerTotalDays");
      } else {
        if (units.years !== false) bannerSpecs.push("years");
        if (units.months !== false) bannerSpecs.push("months");
        if (units.days !== false) bannerSpecs.push("days");
      }
      if (units.hours !== false) bannerSpecs.push("hours");
      if (units.minutes !== false) bannerSpecs.push("minutes");
      if (units.seconds !== false) bannerSpecs.push("seconds");
    }

    if (bannerSpecs.length) {
      const eyebrowEl = document.querySelector("#world-timer-eyebrow");
      const prefixEl = document.querySelector("#world-timer-prefix");
      const readoutEl = document.querySelector("#world-timer-readout");
      if (eyebrowEl) {
        eyebrowEl.textContent = localizedDefault(
          config.home.timerEyebrow,
          demoWebsite.home.timerEyebrow,
          "recipient.timerEyebrowDefault",
        );
      }
      if (prefixEl) {
        if (duration.isFuture && (!config.home.timerPrefix || config.home.timerPrefix === demoWebsite.home.timerPrefix)) {
          prefixEl.textContent = t("recipient.timerUntilPrefixDefault");
        } else {
          prefixEl.textContent = localizedDefault(
            config.home.timerPrefix,
            demoWebsite.home.timerPrefix,
            "recipient.timerPrefixDefault",
          );
        }
      }
      if (readoutEl) {
        const frag = document.createDocumentFragment();
        bannerSpecs.forEach((unitKey, idx) => {
          if (idx > 0) {
            const sep = document.createElement("span");
            sep.className = "timer-sep";
            sep.setAttribute("aria-hidden", "true");
            sep.textContent = ":";
            frag.append(sep);
          }
          const seg = document.createElement("span");
          seg.className = "timer-segment";
          const num = document.createElement("strong");
          const lbl = document.createElement("span");
          seg.append(num, lbl);
          frag.append(seg);
          targets.push({ unitKey, valueEl: num, labelEl: lbl });
        });
        readoutEl.replaceChildren(frag);
      }
      banner.hidden = false;
      if (bannerSpecs.includes("seconds") || bannerSpecs.includes("minutes")) {
        needsSecondTicks = true;
      }
    } else {
      banner.hidden = true;
    }
  } else if (banner) {
    banner.hidden = true;
  }

  // 2. Home Breakdown Cards (#relationship-counter)
  if (el) {
    const cardSpecs = [];
    if (duration.isFuture) {
      cardSpecs.push("futureDays");
      if (units.hours !== false) cardSpecs.push("hours");
      if (units.minutes !== false) cardSpecs.push("minutes");
      if (units.seconds !== false) cardSpecs.push("seconds");
    } else {
      if (units.years !== false) cardSpecs.push("years");
      if (units.months !== false) cardSpecs.push("months");
      if (units.days !== false) cardSpecs.push("days");
      if (units.totalDays !== false) cardSpecs.push("totalDays");
    }

    const clockSpecs = !duration.isFuture && !showBanner
      ? [
          units.hours !== false ? "hours" : null,
          units.minutes !== false ? "minutes" : null,
          units.seconds !== false ? "seconds" : null,
        ].filter(Boolean)
      : [];

    if (!cardSpecs.length && !clockSpecs.length) {
      el.hidden = true;
      el.replaceChildren();
    } else {
      const nodes = [];
      if (cardSpecs.length) {
        const grid = document.createElement("div");
        grid.className = "counter-grid counter-grid-compact";
        cardSpecs.forEach((unitKey) => {
          const box = document.createElement("div");
          box.className = unitKey === "totalDays" ? "counter-unit is-total" : "counter-unit";
          const num = document.createElement("strong");
          num.className = "counter-num";
          const lbl = document.createElement("span");
          targets.push({ unitKey, valueEl: num, labelEl: lbl });
          box.append(num, lbl);
          grid.append(box);
        });
        nodes.push(grid);
      }

      if (clockSpecs.length) {
        const clockRow = document.createElement("div");
        clockRow.className = "counter-live-clock-row";
        clockSpecs.forEach((unitKey, idx) => {
          if (idx > 0) {
            const sep = document.createElement("span");
            sep.className = "counter-clock-sep";
            sep.setAttribute("aria-hidden", "true");
            sep.textContent = ":";
            clockRow.append(sep);
          }
          const seg = document.createElement("span");
          seg.className = "counter-clock-segment";
          const num = document.createElement("strong");
          const lbl = document.createElement("span");
          seg.append(num, lbl);
          clockRow.append(seg);
          targets.push({ unitKey, valueEl: num, labelEl: lbl });
        });
        nodes.push(clockRow);
      }

      if (
        cardSpecs.includes("seconds") || cardSpecs.includes("minutes")
        || clockSpecs.includes("seconds") || clockSpecs.includes("minutes")
      ) {
        needsSecondTicks = true;
      }

      el.hidden = false;
      el.replaceChildren(...nodes);
    }
  }

  if (!targets.length) return;
  counterRefs = { targets };
  updateCounterValues();

  counterIntervalId = window.setInterval(() => {
    if (!document.hidden) updateCounterValues();
  }, needsSecondTicks ? 1000 : 60_000);
}

window.addEventListener("pagehide", stopRelationshipCounter);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && counterRefs) updateCounterValues();
});

function renderSpecialDatesInto(containerId) {
  const container = document.querySelector(containerId);
  if (!container) return;
  const visible = (config.specialDates || []).filter((e) => e && e.display !== false && e.name && e.date);
  if (!visible.length) {
    container.hidden = true;
    container.replaceChildren();
    return;
  }
  const heading = document.createElement("p");
  heading.className = "eyebrow";
  heading.textContent = "Special dates";

  const grid = document.createElement("div");
  grid.className = "special-dates-grid";

  visible.forEach((ev) => {
    const countdown = getEventCountdown(ev.date);
    const card = document.createElement("article");
    card.className = "special-date-card";

    const top = document.createElement("div");
    top.className = "special-date-top";
    const name = document.createElement("strong");
    name.textContent = ev.name;
    const formatted = document.createElement("span");
    formatted.className = "special-date-label";
    formatted.textContent = formatDisplayDate(ev.date);
    top.append(name, formatted);

    card.append(top);
    if (ev.description) {
      const desc = document.createElement("p");
      desc.textContent = ev.description;
      card.append(desc);
    }
    if (countdown) {
      const pill = document.createElement("span");
      pill.className = "date-countdown-pill";
      pill.textContent = countdown.isToday
        ? "Today"
        : `${countdown.daysUntil} ${countdown.daysUntil === 1 ? "day" : "days"} away`;
      card.append(pill);
    }
    grid.append(card);
  });

  container.hidden = false;
  container.replaceChildren(heading, grid);
}

function renderStoryTimeline() {
  const wrap = document.querySelector("#story-timeline-wrap");
  if (!wrap) return;
  if (config.story?.enabled === false) {
    wrap.hidden = true;
    wrap.replaceChildren();
    return;
  }
  wrap.hidden = false;
  const rawEntries = config.story?.entries || [];
  if (!rawEntries.length) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    const message = document.createElement("p");
    message.textContent = t("recipient.emptyStory");
    empty.append(message);
    wrap.replaceChildren(empty);
    return;
  }

  const ordered = config.story.chronological !== false ? sortEntriesByDate(rawEntries) : rawEntries;
  const storyLayout = ["storybook", "starlit-cards"].includes(config.story?.layout) ? config.story.layout : "timeline";
  wrap.dataset.layout = storyLayout;

  if (storyLayout === "starlit-cards") {
    const deck = document.createElement("div");
    deck.className = "story-starlit-cards";

    ordered.forEach((entry, idx) => {
      const card = document.createElement("article");
      card.className = `starlit-story-card style-${entry.style || "classic"}${idx === 0 ? " is-expanded" : ""}`;
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-expanded", String(idx === 0));

      const sky = document.createElement("div");
      sky.className = "starlit-card-sky";
      sky.setAttribute("aria-hidden", "true");
      sky.innerHTML = '<svg viewBox="0 0 400 120" preserveAspectRatio="none"><circle cx="230" cy="24" r="1.1" fill="currentColor" opacity="0.45"/><circle cx="285" cy="18" r="1.4" fill="currentColor" opacity="0.7"/><circle cx="322" cy="52" r="1" fill="currentColor" opacity="0.45"/><circle cx="372" cy="28" r="1.3" fill="currentColor" opacity="0.65"/><path d="M388 18 l-24 14" stroke="rgba(232,196,104,0.35)" stroke-width="1" stroke-linecap="round"/><path d="M342 22 A14 14 0 1 0 356 38 A11 11 0 1 1 342 22z" fill="rgba(232,196,104,0.82)"/></svg>';

      const inner = document.createElement("div");
      inner.className = "starlit-card-inner";

      const chHeader = document.createElement("div");
      chHeader.className = "starlit-chapter-head";
      const chEyebrow = document.createElement("p");
      chEyebrow.className = "starlit-chapter-eyebrow";
      chEyebrow.textContent = `${t("recipient.chapterPrefix")} ${String(idx + 1).padStart(2, "0")}`;
      const chToggle = document.createElement("span");
      chToggle.className = "starlit-chapter-toggle";
      chToggle.setAttribute("aria-hidden", "true");
      chToggle.textContent = idx === 0 ? "−" : "+";
      chHeader.append(chEyebrow, chToggle);
      inner.append(chHeader);

      if (entry.title) {
        const title = document.createElement("h3");
        title.className = "starlit-card-title";
        title.textContent = entry.title;
        inner.append(title);
      }

      if (entry.description) {
        const desc = document.createElement("p");
        desc.className = "starlit-card-copy";
        desc.textContent = entry.description;
        inner.append(desc);
      }

      const tags = [];
      if (entry.date) tags.push(formatDisplayDate(entry.date));
      if (entry.place) {
        String(entry.place).split(/[·,]/).map((s) => s.trim()).filter(Boolean).forEach((s) => tags.push(s));
      }
      if (tags.length) {
        const pillRow = document.createElement("div");
        pillRow.className = "starlit-pill-row";
        tags.forEach((labelText) => {
          const pill = document.createElement("span");
          pill.className = "starlit-pill";
          const dot = document.createElement("i");
          dot.setAttribute("aria-hidden", "true");
          const txt = document.createElement("span");
          txt.textContent = labelText;
          pill.append(dot, txt);
          pillRow.append(pill);
        });
        inner.append(pillRow);
      }

      if (entry.photoUrl || entry.photoId) {
        const fig = document.createElement("figure");
        fig.className = "starlit-card-photo";
        const img = document.createElement("img");
        img.className = "timeline-photo";
        img.alt = entry.title || "Story chapter photo";
        img.loading = "eager";
        const safePhotoUrl = entry.photoUrl ? sanitizeSafeImageUrl(entry.photoUrl) : "";
        if (safePhotoUrl) img.src = safePhotoUrl;
        else if (entry.photoId) getMediaUrl(entry.photoId).then((url) => {
          if (url) img.src = url;
          else fig.remove();
        });
        else fig.remove();
        img.addEventListener("error", () => fig.remove());
        fig.append(img);
        inner.append(fig);
      }

      const arc = document.createElement("div");
      arc.className = "starlit-arc-ornament";
      arc.setAttribute("aria-hidden", "true");
      inner.append(arc);

      const toggleCard = () => {
        const next = !card.classList.contains("is-expanded");
        card.classList.toggle("is-expanded", next);
        card.setAttribute("aria-expanded", String(next));
        chToggle.textContent = next ? "−" : "+";
      };
      card.addEventListener("click", (ev) => {
        if (ev.target.closest("a, button")) return;
        toggleCard();
      });
      card.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          toggleCard();
        }
      });

      card.append(sky, inner);
      deck.append(card);
    });

    wrap.replaceChildren(deck);
    return;
  }

  if (storyLayout === "storybook") {
    const book = document.createElement("div");
    book.className = "story-storybook";

    ordered.forEach((entry, idx) => {
      const chapter = document.createElement("article");
      chapter.className = `storybook-chapter style-${entry.style || "classic"}`;

      const header = document.createElement("header");
      header.className = "storybook-chapter-head";

      const badge = document.createElement("span");
      badge.className = "storybook-chapter-num";
      badge.textContent = `${t("recipient.chapterPrefix")} ${String(idx + 1).padStart(2, "0")}`;
      header.append(badge);

      if (entry.date || entry.place) {
        const meta = document.createElement("div");
        meta.className = "storybook-meta";
        if (entry.date) {
          const dateEl = document.createElement("time");
          dateEl.className = "timeline-date";
          dateEl.dateTime = entry.date;
          dateEl.textContent = formatDisplayDate(entry.date);
          meta.append(dateEl);
        }
        if (entry.place) {
          const placeEl = document.createElement("span");
          placeEl.className = "storybook-place";
          placeEl.textContent = entry.place;
          meta.append(placeEl);
        }
        header.append(meta);
      }

      chapter.append(header);

      if (entry.title) {
        const title = document.createElement("h3");
        title.className = "storybook-chapter-title";
        title.textContent = entry.title;
        chapter.append(title);
      }

      if (entry.description) {
        const desc = document.createElement("p");
        desc.className = "storybook-prose";
        desc.textContent = entry.description;
        chapter.append(desc);
      }

      if (entry.photoUrl || entry.photoId) {
        const fig = document.createElement("figure");
        fig.className = "storybook-photo-frame";
        const img = document.createElement("img");
        img.className = "timeline-photo";
        img.alt = entry.title || "Story chapter photo";
        img.loading = "eager";
        const safePhotoUrl = entry.photoUrl ? sanitizeSafeImageUrl(entry.photoUrl) : "";
        if (safePhotoUrl) img.src = safePhotoUrl;
        else if (entry.photoId) getMediaUrl(entry.photoId).then((url) => {
          if (url) img.src = url;
          else fig.remove();
        });
        else fig.remove();
        img.addEventListener("error", () => fig.remove());
        fig.append(img);
        chapter.append(fig);
      }

      book.append(chapter);
      if (idx < ordered.length - 1) {
        const divider = document.createElement("div");
        divider.className = "storybook-divider";
        divider.setAttribute("aria-hidden", "true");
        divider.textContent = "✦";
        book.append(divider);
      }
    });

    wrap.replaceChildren(book);
    return;
  }

  const list = document.createElement("ol");
  list.className = "story-timeline";

  ordered.forEach((entry) => {
    const item = document.createElement("li");
    item.className = `timeline-item style-${entry.style || "classic"}`;

    const dot = document.createElement("span");
    dot.className = "timeline-dot";
    dot.setAttribute("aria-hidden", "true");

    const card = document.createElement("article");
    card.className = "timeline-card";

    if (entry.date) {
      const dateEl = document.createElement("time");
      dateEl.className = "timeline-date";
      dateEl.dateTime = entry.date;
      dateEl.textContent = formatDisplayDate(entry.date);
      card.append(dateEl);
    }

    if (entry.place) {
      const placeEl = document.createElement("span");
      placeEl.className = "storybook-place";
      placeEl.textContent = entry.place;
      card.append(placeEl);
    }

    if (entry.title) {
      const title = document.createElement("h3");
      title.textContent = entry.title;
      card.append(title);
    }

    if (entry.description) {
      const desc = document.createElement("p");
      desc.textContent = entry.description;
      card.append(desc);
    }

    if (entry.photoUrl || entry.photoId) {
      const img = document.createElement("img");
      img.className = "timeline-photo";
      img.alt = entry.title || "Story chapter photo";
      img.loading = "eager";
      const safePhotoUrl = entry.photoUrl ? sanitizeSafeImageUrl(entry.photoUrl) : "";
      if (safePhotoUrl) img.src = safePhotoUrl;
      else if (entry.photoId) getMediaUrl(entry.photoId).then((url) => {
        if (url) img.src = url;
        else img.remove();
      });
      else img.remove();
      img.addEventListener("error", () => img.remove());
      card.append(img);
    }

    item.append(dot, card);
    list.append(item);
  });

  wrap.replaceChildren(list);
}

function renderMemoriesGallery() {
  const gallery = document.querySelector("#memories-gallery");
  if (!gallery) return;
  const pm = normalizePhotoModeConfig(config.memories?.photoMode);
  const layout = config.memories?.layout || "grid";
  const isScrapbook = layout === "scrapbook";
  const isStringLights = layout === "string-lights";
  const isHanging = isScrapbook || isStringLights;
  const showDiwaliLights = isHanging && config.memories?.diwaliLights !== false;
  gallery.dataset.layout = layout;
  gallery.dataset.diwaliLights = String(showDiwaliLights);
  gallery.dataset.photoTemplate = pm.selectedTemplate || "";

  const memSigEl = document.querySelector("#memories-signature");
  if (memSigEl) {
    const memSig = (config.memories?.signature || "").trim();
    memSigEl.textContent = memSig;
    memSigEl.hidden = !memSig;
  }

  const overlayMount = document.querySelector("#photo-mode-overlay-mount");
  if (overlayMount) {
    const hasOverlay = pm.selectedTemplate === "two-picture-overlay" || pm.selectedTemplate === "secret-reveal";
    if (hasOverlay) {
      overlayMount.hidden = false;
      overlayMount.replaceChildren();
      const loadAndMount = async () => {
        const mainSrc = pm.overlay.mainUrl || (pm.overlay.mainMediaId ? await getMediaUrl(pm.overlay.mainMediaId).catch(() => "") : "");
        const overlaySrc = pm.overlay.overlayUrl || (pm.overlay.overlayMediaId ? await getMediaUrl(pm.overlay.overlayMediaId).catch(() => "") : "");
        overlayMount.replaceChildren(createOverlayRevealElement({
          overlayConfig: pm.overlay,
          mainSrc: mainSrc ? sanitizeSafeImageUrl(mainSrc) || mainSrc : "",
          overlaySrc: overlaySrc ? sanitizeSafeImageUrl(overlaySrc) || overlaySrc : "",
          isDemo: !mainSrc && !overlaySrc,
        }));
      };
      void loadAndMount();
    } else {
      overlayMount.replaceChildren();
      overlayMount.hidden = true;
    }
  }

  const customMount = document.querySelector("#photo-mode-custom-mount");
  if (customMount) {
    if (pm.selectedTemplate === "custom-creation" && pm.customLayers.length) {
      renderCustomPhotoComposition({
        mount: customMount,
        layers: pm.customLayers,
        background: pm.customBackground,
        getMediaUrl,
      });
    } else {
      customMount.replaceChildren();
      customMount.hidden = true;
    }
  }

  const items = config.memories?.items || [];
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    const message = document.createElement("p");
    message.textContent = t("recipient.memoriesEmpty");
    empty.append(message);
    gallery.replaceChildren(empty);
    return;
  }

  gallery.replaceChildren(...items.map((item, idx) => {
    const rawUrl = String(item.url || "").trim();
    const isVideoItem = item.mediaType === "video"
      || String(item.mimeType || "").startsWith("video/")
      || /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(rawUrl);

    const fig = document.createElement("figure");
    fig.className = isVideoItem ? "photo-frame is-video-frame" : "photo-frame is-clickable";
    if (!isVideoItem) {
      fig.tabIndex = 0;
      fig.setAttribute("role", "button");
      fig.setAttribute("aria-label", `View ${item.title || `Memory ${idx + 1}`}`);
    }

    const imgWrap = document.createElement("div");
    imgWrap.className = "photo-media-wrap is-loading";
    const clearLoading = () => imgWrap.classList.remove("is-loading");

    if (isVideoItem) {
      const video = document.createElement("video");
      video.className = "memory-video-player";
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", item.title || item.caption || `Memory video ${idx + 1}`);
      if (item.posterUrl) {
        const safePoster = sanitizeSafeImageUrl(item.posterUrl);
        if (safePoster) video.poster = safePoster;
      }
      video.addEventListener("loadedmetadata", clearLoading);
      video.addEventListener("loadeddata", clearLoading);
      video.addEventListener("play", () => fig.classList.add("is-video-playing"));
      video.addEventListener("pause", () => fig.classList.remove("is-video-playing"));
      video.addEventListener("ended", () => fig.classList.remove("is-video-playing"));
      video.addEventListener("error", () => {
        imgWrap.classList.remove("is-loading");
        imgWrap.classList.add("is-missing");
        video.remove();
        imgWrap.textContent = "Video unavailable";
      });
      const safeVideoUrl = /^https:\/\//i.test(rawUrl) || rawUrl.startsWith("/") ? rawUrl : "";
      if (safeVideoUrl) {
        video.src = safeVideoUrl;
      } else if (item.mediaId || item.originalMediaId) {
        getMediaUrl(item.mediaId || item.originalMediaId).then((url) => {
          if (url) {
            video.src = url;
          } else {
            imgWrap.classList.remove("is-loading");
            imgWrap.classList.add("is-missing");
            video.remove();
            imgWrap.textContent = "Video unavailable on this device";
          }
        }).catch(() => {
          imgWrap.classList.remove("is-loading");
          imgWrap.classList.add("is-missing");
          video.remove();
          imgWrap.textContent = "Video unavailable";
        });
      } else {
        clearLoading();
      }
      imgWrap.append(video);
    } else {
      const img = document.createElement("img");
      img.className = "memory-gallery-img";
      img.alt = item.title || item.caption || "Memory photograph";
      img.loading = idx < 6 ? "eager" : "lazy";
      img.decoding = "async";
      img.addEventListener("load", clearLoading);
      const preferredId = getPreferredVariantId(item, "gallery");
      const safeItemUrl = item.url ? sanitizeSafeImageUrl(item.url) : "";
      if (safeItemUrl) {
        img.src = safeItemUrl;
        if (img.complete && img.naturalWidth > 0) clearLoading();
      } else if (preferredId) {
        getMediaUrl(preferredId).then(async (url) => {
          let resolved = url;
          if (!resolved && item.originalMediaId && item.originalMediaId !== preferredId) {
            resolved = await getMediaUrl(item.originalMediaId);
          }
          if (resolved) {
            img.src = resolved;
            if (img.complete && img.naturalWidth > 0) clearLoading();
          } else {
            imgWrap.classList.remove("is-loading");
            imgWrap.classList.add("is-missing");
            img.remove();
            imgWrap.textContent = "Photo unavailable on this device";
          }
        });
      } else {
        clearLoading();
      }
      let triedOriginal = false;
      img.addEventListener("error", async () => {
        if (!triedOriginal && item.originalMediaId && item.originalMediaId !== preferredId) {
          triedOriginal = true;
          const fallback = await getMediaUrl(item.originalMediaId).catch(() => "");
          if (fallback) {
            img.src = fallback;
            return;
          }
        }
        imgWrap.classList.remove("is-loading");
        imgWrap.classList.add("is-missing");
        img.remove();
        imgWrap.textContent = "Photo unavailable";
      });
      imgWrap.append(img);
    }

    const cap = document.createElement("figcaption");
    if (item.title) {
      const strong = document.createElement("strong");
      strong.textContent = item.title;
      cap.append(strong);
    }
    if (item.caption) {
      const span = document.createElement("span");
      span.textContent = item.caption;
      cap.append(span);
    }
    if (item.date) {
      const dt = document.createElement("small");
      dt.className = "photo-date";
      dt.textContent = formatDisplayDate(item.date);
      cap.append(dt);
    }

    if (!isVideoItem) {
      const open = () => openLightbox(items, idx);
      fig.addEventListener("click", open);
      fig.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    }

    if (isHanging) {
      if (isStringLights) {
        const stringBadge = document.createElement("span");
        stringBadge.className = "string-lights-eyebrow";
        stringBadge.textContent = `${t("recipient.stringPrefix")} ${String(idx + 1).padStart(2, "0")}`;
        fig.append(stringBadge);
      }

      const wire = document.createElement("span");
      wire.className = "scrapbook-wire";
      wire.setAttribute("aria-hidden", "true");

      const clip = document.createElement("span");
      clip.className = "scrapbook-clip";
      clip.setAttribute("aria-hidden", "true");
      clip.innerHTML = '<svg viewBox="0 0 24 36" fill="none" aria-hidden="true"><rect x="7" y="2" width="10" height="28" rx="3" fill="currentColor"/><rect x="5" y="13" width="14" height="4" rx="1.5" fill="rgba(40,20,10,0.45)"/><circle cx="12" cy="7" r="1.4" fill="rgba(255,240,210,0.55)"/></svg>';

      fig.append(wire, clip);

      if (showDiwaliLights) {
        const lights = document.createElement("div");
        lights.className = "scrapbook-lights";
        lights.setAttribute("aria-hidden", "true");
        for (let b = 0; b < 5; b += 1) {
          const bulb = document.createElement("span");
          bulb.className = "scrapbook-bulb";
          bulb.style.setProperty("--bulb-i", String(b));
          lights.append(bulb);
        }
        fig.append(lights);
      }
    }

    fig.append(imgWrap, cap);
    return fig;
  }));
}

function renderPlaylistView() {
  const wrap = document.querySelector("#playlist-view");
  if (!wrap) return;
  const list = config.playlist?.tracks || [];
  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    const message = document.createElement("p");
    message.textContent = t("recipient.emptyPlaylist");
    empty.append(message);
    wrap.replaceChildren(empty);
    return;
  }

  const ul = document.createElement("div");
  ul.className = "playlist-list";
  list.forEach((track) => {
    const row = document.createElement("div");
    row.className = "playlist-row";
    row.dataset.trackId = track.id || "";

    const coverWrap = document.createElement("div");
    coverWrap.className = "playlist-cover-wrap";
    if (track.coverUrl || track.coverMediaId) {
      const img = document.createElement("img");
      img.className = "playlist-cover-img";
      img.alt = track.title ? `${track.title} ${t("recipient.coverArtwork")}` : t("recipient.trackCover");
      img.loading = "lazy";
      const safeCoverUrl = track.coverUrl ? sanitizeSafeImageUrl(track.coverUrl) : "";
      if (safeCoverUrl) img.src = safeCoverUrl;
      else if (track.coverMediaId) {
        getMediaUrl(track.coverMediaId).then((url) => {
          if (url) img.src = url;
        });
      }
      coverWrap.append(img);
    } else {
      coverWrap.classList.add("is-disc");
      coverWrap.setAttribute("aria-hidden", "true");
    }

    const info = document.createElement("div");
    info.className = "playlist-info";
    const trackTitle = document.createElement("strong");
    trackTitle.textContent = track.title || t("recipient.untitledTrack");
    const a = document.createElement("small");
    a.textContent = track.artist || (track.mediaId ? t("recipient.uploadedAudio") : t("recipient.externalUrl"));
    info.append(trackTitle, a);

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "editor-reset playlist-play-btn";
    playBtn.textContent = t("recipient.play");
    playBtn.addEventListener("click", () => previewTrack(track));
    const embedInfo = track.src ? parseMediaEmbed(track.src) : null;
    if (embedInfo) {
      const embedBox = document.createElement("div");
      embedBox.className = "playlist-embed-box";
      embedBox.style.cssText = "grid-column: 1 / -1; width: 100%; margin-top: 0.65rem;";
      renderMediaEmbed(embedBox, track.src, { title: track.title || "", onInteract: pauseMusicForEmbed });
      row.append(coverWrap, info, embedBox);
      ul.append(row);
      return;
    }

    row.append(coverWrap, info, playBtn);
    ul.append(row);
  });

  wrap.replaceChildren(ul);

  // Sync Jukebox / Turntable metadata when no track has been activated yet
  const playback = getPlaybackState();
  if (!playback.trackId && list.length) {
    const first = list[0];
    const jukeboxTitle = document.querySelector("#jukebox-track-title");
    const jukeboxArtist = document.querySelector("#jukebox-track-artist");
    if (jukeboxTitle && first.title) {
      jukeboxTitle.removeAttribute("data-i18n");
      jukeboxTitle.textContent = first.title;
    }
    if (jukeboxArtist) {
      jukeboxArtist.textContent = first.artist || "";
      jukeboxArtist.hidden = !first.artist;
    }
  }
}

window.addEventListener("our-world:musicstate", (event) => {
  const statusEl = document.querySelector("#music-page-status");
  const jukeboxTitle = document.querySelector("#jukebox-track-title");
  const jukeboxArtist = document.querySelector("#jukebox-track-artist");
  const jukeboxCover = document.querySelector("#jukebox-cover");
  const jukeboxDisc = document.querySelector(".jukebox-card .soundtrack-disc");
  const turntableStage = document.querySelector("#vinyl-turntable-stage");
  const musicPanel = document.querySelector("#music");
  const vinylPlayBtn = document.querySelector("#vinyl-play-btn");
  const vinylMuteBtn = document.querySelector("#vinyl-mute-btn");
  const jukeboxPlay = document.querySelector("#jukebox-play");
  const seekEl = document.querySelector("#jukebox-seek");
  const curEl = document.querySelector("#jukebox-cur");
  const durEl = document.querySelector("#jukebox-dur");
  const { message, state, trackId, currentTime, duration, muted, isEmbedOnly, capabilities } = event.detail || {};
  const canControl = capabilities ? Boolean(capabilities.canPlayPause) : !isEmbedOnly;
  const isPlaying = state === "playing" && (!capabilities || capabilities.canSpinVinyl);
  document.documentElement.dataset.musicPlaying = String(isPlaying);
  musicControl?.classList.toggle("is-loading", state === "loading");
  jukeboxDisc?.classList.toggle("is-spinning", isPlaying);
  turntableStage?.classList.toggle("is-playing", isPlaying);
  musicPanel?.classList.toggle("is-playing", isPlaying);
  musicPanel?.classList.toggle("is-embed-only", Boolean(isEmbedOnly));
  if (vinylPlayBtn) {
    vinylPlayBtn.hidden = !canControl && Boolean(isEmbedOnly);
    vinylPlayBtn.querySelector(".vinyl-icon-play")?.toggleAttribute("hidden", isPlaying);
    vinylPlayBtn.querySelector(".vinyl-icon-pause")?.toggleAttribute("hidden", !isPlaying);
    vinylPlayBtn.setAttribute("aria-label", t(isPlaying ? "recipient.pause" : "recipient.play"));
  }
  if (vinylMuteBtn) {
    vinylMuteBtn.hidden = Boolean(isEmbedOnly || (capabilities && !capabilities.canMute));
    const isMuted = Boolean(muted);
    vinylMuteBtn.setAttribute("aria-pressed", String(isMuted));
    vinylMuteBtn.setAttribute("aria-label", t(isMuted ? "recipient.unmute" : "recipient.mute"));
    vinylMuteBtn.querySelector(".vinyl-icon-sound")?.toggleAttribute("hidden", isMuted);
    vinylMuteBtn.querySelector(".vinyl-icon-muted")?.toggleAttribute("hidden", !isMuted);
  }
  if (seekEl) {
    seekEl.hidden = Boolean(isEmbedOnly || (capabilities && !capabilities.canSeek));
  }
  if (jukeboxPlay) {
    jukeboxPlay.hidden = Boolean(isEmbedOnly);
    jukeboxPlay.textContent = t(isPlaying ? "recipient.pause" : "recipient.play");
  }
  if (trackId) {
    const found = (config.playlist?.tracks || []).find((t) => t.id === trackId);
    if (jukeboxTitle && found?.title) {
      jukeboxTitle.removeAttribute("data-i18n");
      jukeboxTitle.textContent = found.title;
    }
    const vinylCenterEl = document.querySelector("#vinyl-center-text");
    if (vinylCenterEl && !config.playlist?.vinylCenterText?.trim() && found?.title && !config.identity?.coupleName && !config.names?.first) {
      vinylCenterEl.textContent = found.title;
    }
    if (jukeboxArtist) {
      jukeboxArtist.textContent = found?.artist || "";
      jukeboxArtist.hidden = !found?.artist;
    }
    if (jukeboxCover) {
      if (found?.coverUrl) {
        const safeJukeboxCover = sanitizeSafeImageUrl(found.coverUrl);
        if (safeJukeboxCover) {
          jukeboxCover.src = safeJukeboxCover;
          jukeboxCover.hidden = false;
        } else {
          jukeboxCover.removeAttribute("src");
          jukeboxCover.hidden = true;
        }
      } else if (found?.coverMediaId) {
        getMediaUrl(found.coverMediaId).then((url) => {
          if (url) {
            jukeboxCover.src = url;
            jukeboxCover.hidden = false;
          } else {
            jukeboxCover.removeAttribute("src");
            jukeboxCover.hidden = true;
          }
        });
      } else {
        jukeboxCover.removeAttribute("src");
        jukeboxCover.hidden = true;
      }
    }
  }
  document.querySelectorAll(".playlist-row").forEach((row) => {
    const isCurrent = Boolean(trackId && row.dataset.trackId === trackId);
    row.classList.toggle("is-active", isCurrent);
    const btn = row.querySelector(".playlist-play-btn");
    if (btn) btn.textContent = t(isCurrent && state === "playing" ? "recipient.pause" : "recipient.play");
  });
  const fmt = (sec) => {
    const s = Math.floor(Number(sec) || 0);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  if (Number.isFinite(duration) && duration > 0 && seekEl) {
    seekEl.max = String(Math.floor(duration));
    seekEl.value = String(Math.floor(currentTime || 0));
    if (curEl) curEl.textContent = fmt(currentTime);
    if (durEl) durEl.textContent = fmt(duration);
  }
  if (!statusEl) return;
  statusEl.textContent = message || (state === "playing" ? t("recipient.playing") : state === "loading" ? t("recipient.loading") : t("recipient.readyToPlay"));
});

// Wire Jukebox & Vinyl Turntable controls to singleton music controller
document.querySelector("#jukebox-play")?.addEventListener("click", () => {
  togglePlayPause({ allowDefaultFallback: isSampleDemo });
});
document.querySelector("#vinyl-play-btn")?.addEventListener("click", () => {
  togglePlayPause({ allowDefaultFallback: isSampleDemo });
});
document.querySelector("#vinyl-platter-trigger")?.addEventListener("click", () => {
  togglePlayPause({ allowDefaultFallback: isSampleDemo });
});
document.querySelector("#vinyl-mute-btn")?.addEventListener("click", () => {
  document.querySelector("#music-mute")?.click();
});
document.querySelector("#jukebox-prev")?.addEventListener("click", () => playPrev());
document.querySelector("#jukebox-next")?.addEventListener("click", () => playNext());
document.querySelector("#jukebox-volume")?.addEventListener("input", (event) => setVolume(event.target.value));
document.querySelector("#jukebox-seek")?.addEventListener("input", (event) => seekTo(event.target.value));

/* =========================================================
   LOVE LETTER — 6-SCENE PHYSICAL OPENING EXPERIENCE
   ========================================================= */
const letterExperience = initLetterExperience({ skipStage: editorMode });

/* =========================================================
   LOVE LETTER COPY BUTTON
   ========================================================= */
document.querySelector("#letter-copy-btn")?.addEventListener("click", async () => {
  const parts = [
    config.loveLetter?.title,
    config.loveLetter?.greeting,
    config.loveLetter?.copy,
    [config.loveLetter?.closing, config.loveLetter?.signature].filter(Boolean).join(" "),
    config.loveLetter?.handwrittenNote,
  ].filter(Boolean);
  const text = parts.join("\n\n");
  const btn = document.querySelector("#letter-copy-btn");
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      btn.textContent = "Copied!";
      window.setTimeout(() => { btn.textContent = "Copy letter"; }, 1800);
    }
  } catch {
    if (btn) btn.textContent = "Copy unavailable";
  }
});

/* =========================================================
   ROUTING PERMISSIONS
   ========================================================= */
function renderMuseum() {
  const wrap = document.querySelector("#museum-section");
  if (!wrap) return;
  if (config.museum?.enabled === false) {
    wrap.hidden = true;
    wrap.replaceChildren();
    return;
  }
  const rooms = (config.museum?.rooms || []).filter((r) => r && r.title && r.content && r.content.trim());
  if (!rooms.length) {
    wrap.hidden = true;
    wrap.replaceChildren();
    return;
  }
  wrap.hidden = false;
  const heading = document.createElement("p");
  heading.className = "eyebrow";
  heading.textContent = "Relationship Museum";

  const tabs = document.createElement("div");
  tabs.className = "museum-tabs";
  const body = document.createElement("article");
  body.className = "museum-room-card";

  let activeIdx = 0;
  function showRoom(idx) {
    activeIdx = idx;
    const room = rooms[idx];
    tabs.querySelectorAll("button").forEach((b, i) => b.classList.toggle("is-active", i === idx));
    const h = document.createElement("h3");
    h.textContent = room.title;
    const p = document.createElement("p");
    p.textContent = room.content;
    body.replaceChildren(h, p);
  }

  rooms.forEach((room, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-toggle";
    btn.textContent = room.title;
    btn.addEventListener("click", () => showRoom(i));
    tabs.append(btn);
  });

  showRoom(0);
  wrap.replaceChildren(heading, tabs, body);
}

function renderRobloxVideo() {
  const shell = document.querySelector("#roblox-video-shell");
  const capEl = document.querySelector("#roblox-caption");
  if (!shell) return;
  if (capEl) capEl.textContent = config.robloxVideo?.caption || "A little 30-second surprise just for you.";

  const src = (config.robloxVideo?.src || "").trim();
  if (!src) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    const message = document.createElement("p");
    message.textContent = t("recipient.robloxVideoEmpty");
    empty.append(message);
    shell.replaceChildren(empty);
    return;
  }

  const video = document.createElement("video");
  video.className = "roblox-video";
  video.controls = true;
  video.playsInline = true;
  video.preload = "none";
  video.src = src;

  const vidStatus = document.createElement("p");
  vidStatus.className = "video-status-note";
  vidStatus.textContent = "Tap play to load video.";

  video.addEventListener("loadstart", () => { vidStatus.textContent = "Loading video…"; });
  video.addEventListener("canplay", () => { vidStatus.textContent = ""; });
  video.addEventListener("play", () => duckMusic());
  video.addEventListener("pause", () => restoreMusic());
  video.addEventListener("ended", () => restoreMusic());
  video.addEventListener("error", () => {
    const err = document.createElement("div");
    err.className = "gallery-empty";
    err.innerHTML = "<p>Video could not be loaded. Check that the URL points to a playable MP4 file.</p>";
    shell.replaceChildren(err);
  });

  const replay = document.createElement("button");
  replay.type = "button";
  replay.className = "editor-reset";
  replay.textContent = "Replay video";
  replay.addEventListener("click", () => {
    video.currentTime = 0;
    video.play().catch(() => {});
  });

  shell.replaceChildren(video, vidStatus, replay);
}

function isActivityEnabled(route) {
  switch (route) {
    case "memories":
      return Boolean(config.features.memories);
    case "music":
      return Boolean(config.features.music);
    case "memory-match":
      return Boolean(config.features.memoryGame && config.memoryGame?.enabled);
    case "love-quiz":
      return Boolean(config.features.loveQuiz && config.loveQuiz?.enabled !== false);
    case "catch-hearts":
      return Boolean(config.features.catchHearts && config.catchHearts?.enabled !== false);
    case "unscramble-love":
      return Boolean(config.features.unscrambleGame && config.unscrambleGame?.enabled !== false);
    case "flower-garden":
      return Boolean(config.features.flowerGarden && config.flowerGarden?.enabled);
    case "heart-rose":
      return Boolean(config.features.heartRose && config.heartRose?.enabled !== false);
    case "pose-camera":
      return Boolean(config.features.poseCamera && config.poseCamera?.enabled !== false);
    case "roblox-surprise":
      return Boolean(config.features.robloxSurprise && config.robloxVideo?.enabled !== false);
    case "optional-surprises":
      return Boolean(config.features.optionalSurprises && config.optionalSurprises?.enabled !== false);
    case "just-us":
      return Boolean(config.features.justUs && config.justUs?.enabled === true);
    case "bonus-corner":
      return Boolean(config.features.bonusCorner && config.bonusCorner?.enabled === true);
    case "voice-notes":
      return Boolean(config.features.voiceNotes && config.voiceNotes?.enabled === true && config.voiceNotes?.items?.length);
    case "surprise":
      return Boolean(config.features.surprise && config.features.proposal && config.proposal?.enabled);
    default:
      return true;
  }
}

function activeTabIds() {
  const disabled = {
    memories: !config.features.memories,
    "memory-match": !config.features.memoryGame || !config.memoryGame.enabled,
    "flower-garden": !config.features.flowerGarden || !config.flowerGarden.enabled,
    surprise: !config.features.surprise,
    "love-letter": !config.features.loveLetter,
  };

  disabled["game-zone"] = !(
    isActivityEnabled("memory-match")
    || isActivityEnabled("love-quiz")
    || isActivityEnabled("catch-hearts")
    || isActivityEnabled("unscramble-love")
  );
  disabled.surprises = !(
    isActivityEnabled("flower-garden")
    || isActivityEnabled("surprise")
    || isActivityEnabled("heart-rose")
    || isActivityEnabled("pose-camera")
    || isActivityEnabled("roblox-surprise")
    || isActivityEnabled("optional-surprises")
    || isActivityEnabled("just-us")
    || isActivityEnabled("bonus-corner")
    || isActivityEnabled("voice-notes")
  );

  return config.tabs
    .filter((tab) => !disabled[tab.id])
    .map((tab) => tab.id);
}

function localizedDefault(value, defaultValue, key) {
  return value === defaultValue ? t(key) : value;
}

function getWebsiteTitle() {
  const isDefaultTitle = config.identity?.browserTitle === demoWebsite.identity.browserTitle
    && config.title === demoWebsite.title;
  return isDefaultTitle
    ? t("seo.homeTitle")
    : config.identity?.browserTitle || config.title || "Our Little World";
}

function syncSampleVariantBar() {
  const bar = document.querySelector("#sample-variant-bar");
  if (!bar) return;
  const visible = isSampleDemo && !inLandingMode && !publicUnavailable;
  bar.hidden = !visible;
  if (!visible) return;
  bar.querySelectorAll("[data-sample-variant]").forEach((btn) => {
    const active = btn.dataset.sampleVariant === sampleVariant;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  const roleRow = document.querySelector("#sample-parent-role-pills");
  if (roleRow) {
    roleRow.hidden = sampleVariant !== "parents";
    roleRow.querySelectorAll("[data-parent-role]").forEach((btn) => {
      const active = btn.dataset.parentRole === sampleParentRole;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }
  const hint = document.querySelector("#sample-variant-hint");
  if (hint) {
    const hintKey = sampleVariant === "nature"
      ? "sampleMode.hintNature"
      : sampleVariant === "parents"
        ? (sampleParentRole === "mother-to-father" ? "sampleMode.hintParentsMomToDad" : "sampleMode.hintParentsDadToMom")
        : "sampleMode.hintBlank";
    hint.textContent = t(hintKey);
  }
}

/* =========================================================
   MAIN RENDER
   ========================================================= */
function renderWebsite() {
  pruneUnusedMediaUrls(config);
  document.title = getWebsiteTitle();
  applyTheme(config.theme, config.appearance);
  setPlaylistConfig(config.playlist, config.tracks);
  syncSampleVariantBar();

  const musicSection = document.querySelector("#music");
  if (musicSection) {
    musicSection.dataset.playerStyle = config.playlist?.playerStyle === "classic" ? "classic" : "turntable";
  }
  const vinylTopEl = document.querySelector("#vinyl-top-text");
  if (vinylTopEl) {
    vinylTopEl.textContent = (config.playlist?.vinylTopText ?? "our 2026 recap").trim() || " ";
  }
  const vinylCenterEl = document.querySelector("#vinyl-center-text");
  if (vinylCenterEl) {
    const namesJoined = [config.names?.first, config.names?.second].filter(Boolean).join(" & ");
    vinylCenterEl.textContent = (config.playlist?.vinylCenterText || "").trim()
      || config.identity?.coupleName
      || namesJoined
      || config.title
      || "Our Little World";
  }
  const vinylBottomEl = document.querySelector("#vinyl-bottom-text");
  if (vinylBottomEl) {
    vinylBottomEl.textContent = (config.playlist?.vinylBottomText ?? "these memories make me smile").trim() || " ";
  }
  const recapStrip = document.querySelector("#vinyl-recap-highlights");
  if (recapStrip) {
    const stats = [];
    const memCount = Array.isArray(config.memories?.items) ? config.memories.items.length : 0;
    const chCount = Array.isArray(config.story?.entries) ? config.story.entries.length : 0;
    const vnCount = Array.isArray(config.voiceNotes?.items) ? config.voiceNotes.items.length : 0;
    if (memCount > 0) stats.push({ num: memCount, label: t("recipient.recapMemories") });
    if (chCount > 0) stats.push({ num: chCount, label: t("recipient.recapChapters") });
    if (vnCount > 0) stats.push({ num: vnCount, label: t("recipient.recapVoiceNotes") });
    if (stats.length) {
      recapStrip.replaceChildren(...stats.map((s) => {
        const card = document.createElement("div");
        card.className = "recap-highlight-pill";
        const strong = document.createElement("strong");
        strong.textContent = String(s.num);
        const span = document.createElement("span");
        span.textContent = s.label;
        card.append(strong, span);
        return card;
      }));
      recapStrip.hidden = false;
    } else {
      recapStrip.replaceChildren();
      recapStrip.hidden = true;
    }
  }

  const isNatureMode = config.relationship?.group === "nature";
  const isParentsMode = ["father-to-mother", "mother-to-father", "parents"].includes(config.relationship?.group);

  const brandTitle = document.querySelector("#brand-title");
  const brandMark = document.querySelector(".brand-mark");
  brandTitle.textContent = config.identity?.coupleName || config.title || "Our Little World";
  document.querySelector(".brand").setAttribute("aria-label", `${brandTitle.textContent}, ${t("nav.home")}`);

  const initials = [config.names.first, config.names.second]
    .filter(Boolean)
    .map((name) => name.trim().charAt(0).toUpperCase())
    .join("");
  if (initials) brandMark.textContent = initials;
  else brandMark.innerHTML = BRAND_ORBIT_SVG;
  letterExperience?.setMonogram(initials || "♥");

  // Entry screen copy
  document.querySelector("#entry-flow .eyebrow").textContent = localizedDefault(
    config.entry.eyebrow,
    demoWebsite.entry.eyebrow,
    "recipient.defaultEntryEyebrow",
  );
  document.querySelector("#entry-title").textContent = config.entry.title || config.title || "Our Little World";
  document.querySelector("#entry-welcome .placeholder-copy").textContent = config.identity?.welcomeSubtitle
    || localizedDefault(config.entry.copy, demoWebsite.entry.copy, "recipient.defaultEntryCopy");
  beginButton.textContent = localizedDefault(config.entry.button, demoWebsite.entry.button, "recipient.defaultEntryButton");
  document.querySelector("#entry-password label").textContent = localizedDefault(
    config.password.label,
    demoWebsite.password.label,
    "recipient.defaultSecretWord",
  );
  const hintEl = document.querySelector("#entry-hint-text");
  if (hintEl) {
    hintEl.textContent = config.entry.hint ? t("recipient.hintLine", { hint: config.entry.hint }) : "";
    hintEl.hidden = !config.entry.hint;
  }

  // Render distinct Guest Access Passcode card when enabled by creator
  const guestCard = document.querySelector("#entry-guest-card");
  const guestCodeEl = document.querySelector("#entry-guest-code");
  const guestCopyBtn = document.querySelector("#entry-guest-copy");
  const guestCopyStatus = document.querySelector("#entry-guest-copy-status");
  const activeGuest = publicSlug ? publicGuestAccess : { enabled: false, code: "" };
  if (guestCard && guestCodeEl) {
    if (activeGuest?.enabled && activeGuest.code) {
      guestCodeEl.textContent = activeGuest.code;
      guestCard.hidden = false;
      if (guestCopyBtn && !guestCopyBtn.dataset.bound) {
        guestCopyBtn.dataset.bound = "1";
        guestCopyBtn.addEventListener("click", async () => {
          const code = guestCodeEl.textContent.trim();
          if (!code) return;
          startEntryDefaultMusic();
          try {
            if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
            await navigator.clipboard.writeText(code);
            guestCopyBtn.textContent = "Copied!";
            if (guestCopyStatus) guestCopyStatus.textContent = "Passcode copied. You can also type it manually.";
          } catch {
            guestCopyBtn.textContent = "Copy unavailable";
            if (guestCopyStatus) guestCopyStatus.textContent = "Clipboard unavailable. Read the passcode above and type it into the field.";
          }
          window.setTimeout(() => { guestCopyBtn.textContent = "Copy guest passcode"; }, 1800);
        });
      }
    } else {
      guestCodeEl.textContent = "";
      guestCard.hidden = true;
    }
  }

  musicControl.hidden = !config.features.music;

  const memoryCard = document.querySelector("#memory-match-card");
  const quizCard = document.querySelector("#love-quiz-card");
  const catchCard = document.querySelector("#catch-hearts-card");
  const unscrambleCard = document.querySelector("#unscramble-card");
  const flowerCard = document.querySelector("#flower-garden-card");
  const proposalCard = document.querySelector("#proposal-card");
  const heartRoseCard = document.querySelector("#heart-rose-card");
  const poseCard = document.querySelector("#pose-camera-card");
  const robloxCard = document.querySelector("#roblox-card");
  const optionalCard = document.querySelector("#optional-surprises-card");
  const justUsCard = document.querySelector("#just-us-card");
  const bonusCornerCard = document.querySelector("#bonus-corner-card");
  if (bonusCornerCard) bonusCornerCard.hidden = !isActivityEnabled("bonus-corner");
  const voiceNotesCard = document.querySelector("#voice-notes-card");
  if (voiceNotesCard) voiceNotesCard.hidden = !isActivityEnabled("voice-notes");
  if (memoryCard) memoryCard.hidden = !config.features.memoryGame;
  if (quizCard) quizCard.hidden = !config.features.loveQuiz;
  if (catchCard) catchCard.hidden = !config.features.catchHearts;
  if (unscrambleCard) unscrambleCard.hidden = !config.features.unscrambleGame;
  if (flowerCard) flowerCard.hidden = !config.features.flowerGarden;
  if (proposalCard) proposalCard.hidden = !config.features.proposal;
  if (heartRoseCard) heartRoseCard.hidden = !config.features.heartRose;
  if (poseCard) poseCard.hidden = !config.features.poseCamera;
  if (robloxCard) robloxCard.hidden = !config.features.robloxSurprise;
  if (optionalCard) optionalCard.hidden = !config.features.optionalSurprises;
  if (justUsCard) justUsCard.hidden = !isActivityEnabled("just-us");
  makeCopyButton.hidden = isPublishedView || !config.privacy.publicExample;

  const tabIds = activeTabIds();
  const nav = document.querySelector(".tab-navigation");
  nav.replaceChildren(...config.tabs
    .filter((tab) => tabIds.includes(tab.id))
    .map((tab) => {
      const link = document.createElement("a");
      link.className = "tab-link";
      link.id = `tab-${tab.id}`;
      link.href = `#${tab.id}`;
      link.dataset.tab = tab.id;
      if (tab.id === "home") link.setAttribute("aria-current", "page");

      if (NAV_ICONS[tab.id]) {
        link.insertAdjacentHTML("beforeend", NAV_ICONS[tab.id]);
      }

      const label = document.createElement("span");
      label.className = "tab-label";
      const defaultTabKey = {
        home: "nav.home",
        "our-story": "nav.story",
        "game-zone": "recipient.defaultTabs.gameZone.title",
        surprises: "nav.surprises",
        "love-letter": "nav.letter",
      }[tab.id];
      const defaultTab = demoWebsite.tabs.find((item) => item.id === tab.id);
      label.textContent = defaultTab && defaultTabKey
        ? localizedDefault(tab.label, defaultTab.label, defaultTabKey)
        : tab.label;
      link.append(label);
      link.addEventListener("click", () => {
        cinematicEngine.applyPage(tab.id, { transition: true });
      });
      return link;
    }));

  // Adapt quick home cards and flower study copy for nature/landscape or parents sites
  const storyTabCfg = config.tabs.find((item) => item.id === "our-story");
  const surprisesTabCfg = config.tabs.find((item) => item.id === "surprises");
  const letterTabCfg = config.tabs.find((item) => item.id === "love-letter");
  const tileStory = document.querySelector('.home-quick-grid a[href="#our-story"]');
  if (tileStory) {
    const titleEl = tileStory.querySelector(".tile-body strong");
    const copyEl = tileStory.querySelector(".tile-body small");
    const defaultStoryTab = demoWebsite.tabs.find((item) => item.id === "our-story");
    if (titleEl) titleEl.textContent = localizedDefault(storyTabCfg?.label, defaultStoryTab?.label, "landingPage.home.story");
    if (copyEl) {
      copyEl.textContent = isNatureMode
        ? t("sampleMode.tileStorySummary")
        : isParentsMode
          ? t("sampleMode.tileParentStorySummary")
          : t("landingPage.home.storySummary");
    }
  }
  const tileSurprises = document.querySelector('.home-quick-grid a[href="#surprises"]');
  if (tileSurprises) {
    tileSurprises.hidden = !tabIds.includes("surprises");
    const titleEl = tileSurprises.querySelector(".tile-body strong");
    const copyEl = tileSurprises.querySelector(".tile-body small");
    const defaultSurprisesTab = demoWebsite.tabs.find((item) => item.id === "surprises");
    if (titleEl) {
      titleEl.textContent = isNatureMode
        ? (surprisesTabCfg?.label || t("sampleMode.tileFloraTitle"))
        : localizedDefault(surprisesTabCfg?.label, defaultSurprisesTab?.label, "landingPage.home.surprises");
    }
    if (copyEl) {
      copyEl.textContent = isNatureMode
        ? t("sampleMode.tileFloraSummary")
        : isParentsMode
          ? t("sampleMode.tileParentSurprisesSummary")
          : t("landingPage.home.surprisesSummary");
    }
  }
  const tileLetter = document.querySelector('.home-quick-grid a[href="#love-letter"]');
  if (tileLetter) {
    tileLetter.hidden = !tabIds.includes("love-letter");
    const titleEl = tileLetter.querySelector(".tile-body strong");
    const copyEl = tileLetter.querySelector(".tile-body small");
    const defaultLetterTab = demoWebsite.tabs.find((item) => item.id === "love-letter");
    if (titleEl) {
      titleEl.textContent = localizedDefault(letterTabCfg?.label, defaultLetterTab?.label, "landingPage.home.letter");
    }
    if (copyEl) {
      copyEl.textContent = isNatureMode
        ? t("sampleMode.tileNotesSummary")
        : isParentsMode
          ? t("sampleMode.tileParentLetterSummary")
          : t("landingPage.home.letterSummary");
    }
  }

  const proposalCardTitle = document.querySelector("#proposal-card strong");
  const proposalCardCopy = document.querySelector("#proposal-card small");
  if (proposalCardTitle) proposalCardTitle.textContent = t(isParentsMode ? "sampleMode.parentQuestionCardTitle" : "recipient.cardQuestionTitle");
  if (proposalCardCopy) proposalCardCopy.textContent = t(isParentsMode ? "sampleMode.parentQuestionCardCopy" : "recipient.cardQuestionCopy");

  const fgCardTitle = document.querySelector("#flower-garden-card strong");
  const fgCardCopy = document.querySelector("#flower-garden-card small");
  if (fgCardTitle) fgCardTitle.textContent = t(isNatureMode ? "sampleMode.flowerCardTitle" : "recipient.cardFlowerTitle");
  if (fgCardCopy) fgCardCopy.textContent = t(isNatureMode ? "sampleMode.flowerCardCopy" : "recipient.cardFlowerCopy");
  const fgPanel = document.querySelector("#flower-garden");
  if (fgPanel) {
    const fgEye = fgPanel.querySelector(".section-header .eyebrow");
    const fgHead = fgPanel.querySelector(".section-header h1");
    const fgCopy = fgPanel.querySelector(".section-header .placeholder-copy");
    if (fgEye) fgEye.textContent = t(isNatureMode ? "sampleMode.flowerEyebrow" : "recipient.flowerEyebrow");
    if (fgHead) fgHead.textContent = t(isNatureMode ? "sampleMode.flowerTitle" : "recipient.cardFlowerTitle");
    if (fgCopy) fgCopy.textContent = t(isNatureMode ? "sampleMode.flowerCopy" : "recipient.flowerCopy");
  }

  // Render tab headings & copy
  config.tabs.forEach((tab) => {
    const panel = document.querySelector(`#${tab.id}`);
    if (!panel) return;

    const disabled = !tabIds.includes(tab.id);
    if (disabled) panel.hidden = true;

    const eyebrow = panel.querySelector(".eyebrow");
    const heading = panel.querySelector("h1");
    const copy = panel.querySelector(".placeholder-copy");

    if (tab.id === "home") {
      if (eyebrow) eyebrow.textContent = localizedDefault(
        config.home.eyebrow || tab.eyebrow,
        demoWebsite.home.eyebrow,
        "recipient.defaultHomeEyebrow",
      );
      if (heading) {
        delete heading.dataset.fxParticleReady;
        heading.classList.remove("fx-particle-heading");
        heading.textContent = config.home.heading || config.title || tab.title;
      }
      const subEl = document.querySelector("#home-subtitle");
      if (subEl) {
        subEl.textContent = config.home.subtitle || "";
        subEl.hidden = !config.home.subtitle;
      }
      if (copy) copy.textContent = localizedDefault(
        config.home.intro || tab.copy,
        demoWebsite.home.intro,
        "recipient.defaultHomeCopy",
      );
      const sigEl = document.querySelector("#home-signature");
      if (sigEl) {
        sigEl.textContent = localizedDefault(
          config.home.handwrittenNote,
          demoWebsite.home.handwrittenNote,
          "recipient.defaultHomeSignature",
        );
        sigEl.hidden = !config.home.handwrittenNote;
      }
      const ctaWrap = document.querySelector("#home-cta-wrap");
      const ctaBtn = document.querySelector("#home-cta-btn");
      if (ctaWrap && ctaBtn) {
        ctaWrap.hidden = !config.home.ctaLabel;
        ctaBtn.textContent = config.home.ctaLabel || "";
        ctaBtn.href = `#${config.home.ctaTarget || "our-story"}`;
        ctaBtn.dataset.tabJump = config.home.ctaTarget || "our-story";
      }
    } else if (tab.id === "love-letter") {
      const defaultTab = demoWebsite.tabs.find((item) => item.id === tab.id);
      if (eyebrow) eyebrow.textContent = defaultTab
        ? localizedDefault(tab.eyebrow, defaultTab.eyebrow, "recipient.defaultTabs.loveLetter.eyebrow")
        : tab.eyebrow;
      if (heading) heading.textContent = localizedDefault(
        config.loveLetter.title || tab.title,
        demoWebsite.loveLetter.title,
        "recipient.defaultTabs.loveLetter.title",
      );
      const greet = document.querySelector("#letter-greeting");
      const body = document.querySelector("#letter-text");
      const closing = document.querySelector("#letter-closing");
      const sig = document.querySelector("#letter-signature");
      let sigImg = document.querySelector("#letter-signature-img");
      const note = document.querySelector("#letter-handwritten-note");
      if (greet) {
        greet.textContent = config.loveLetter.greeting || "";
        greet.hidden = !config.loveLetter.greeting;
      }
      if (body) {
        body.textContent = localizedDefault(
          config.loveLetter.copy || tab.copy,
          defaultTab?.copy,
          "recipient.defaultTabs.loveLetter.copy",
        );
      }
      if (closing) {
        closing.textContent = localizedDefault(
          config.loveLetter.closing || demoWebsite.loveLetter.closing,
          demoWebsite.loveLetter.closing,
          "recipient.defaultTabs.loveLetter.closing",
        );
      }
      const safeSigImg = sanitizeSafeImageUrl(config.loveLetter.signatureImage);
      if (safeSigImg && sig?.parentElement) {
        if (!sigImg) {
          sigImg = document.createElement("img");
          sigImg.id = "letter-signature-img";
          sigImg.className = "letter-signature-img";
          sigImg.width = 216;
          sigImg.height = 72;
          sigImg.alt = "Handwritten signature";
          sig.parentElement.insertBefore(sigImg, sig);
        }
        sigImg.src = safeSigImg;
        sigImg.hidden = false;
      } else if (sigImg) {
        sigImg.remove();
      }
      if (sig) {
        sig.textContent = config.loveLetter.signature || "";
        sig.hidden = !config.loveLetter.signature;
      }
      if (note) {
        note.textContent = config.loveLetter.handwrittenNote || "";
        note.hidden = !config.loveLetter.handwrittenNote;
      }
      const mode = normalizeLoveLetterMode(config.loveLetter.displayMode);
      const letterSheet = document.querySelector("#letter-sheet");
      const letterStage = document.querySelector("#letter-envelope-stage");
      const hwMount = document.querySelector("#handwritten-letter-mount");
      const hasHwPages = Boolean(config.loveLetter.handwritten?.pages?.length);
      const showTyped = mode === "typed" || mode === "both" || (mode === "handwritten" && !hasHwPages);
      const showHw = (mode === "handwritten" || mode === "both") && hasHwPages;
      if (!showTyped && showHw) {
        if (letterSheet) letterSheet.hidden = true;
        if (letterStage) letterStage.hidden = true;
      } else if (editorMode) {
        if (letterSheet) letterSheet.hidden = false;
        if (letterStage) letterStage.hidden = true;
      } else if (letterStage && letterSheet && letterSheet.hidden) {
        letterStage.hidden = false;
      }
      if (hwMount) {
        if (showHw) {
          renderHandwrittenLetterReader({
            mount: hwMount,
            config: config.loveLetter.handwritten,
            getMediaUrl,
          });
        } else {
          hwMount.replaceChildren();
          hwMount.hidden = true;
        }
      }
    } else {
      const defaultTab = demoWebsite.tabs.find((item) => item.id === tab.id);
      const key = tab.id === "our-story" ? "ourStory" : tab.id === "game-zone" ? "gameZone" : "surprises";
      if (eyebrow) eyebrow.textContent = defaultTab
        ? localizedDefault(tab.eyebrow, defaultTab.eyebrow, `recipient.defaultTabs.${key}.eyebrow`)
        : tab.eyebrow;
      if (heading) heading.textContent = defaultTab
        ? localizedDefault(tab.title, defaultTab.title, `recipient.defaultTabs.${key}.title`)
        : tab.title;
      if (copy) copy.textContent = defaultTab
        ? localizedDefault(tab.copy, defaultTab.copy, `recipient.defaultTabs.${key}.copy`)
        : tab.copy;
    }
  });

  // Render dynamic content sections
  const surprisePanel = document.querySelector("#surprise");
  if (surprisePanel) {
    const sEyebrow = surprisePanel.querySelector(".eyebrow");
    const sHeading = surprisePanel.querySelector("h1");
    const sCopy = surprisePanel.querySelector(".placeholder-copy");
    if (sEyebrow) sEyebrow.textContent = localizedDefault(
      config.proposal?.eyebrow,
      demoWebsite.proposal.eyebrow,
      "games.proposal.defaultEyebrow",
    ) || t("recipient.questionEyebrow");
    if (sHeading) sHeading.textContent = t(isParentsMode ? "sampleMode.parentQuestionHeading" : "recipient.cardQuestionTitle");
    if (sCopy) sCopy.textContent = localizedDefault(
      config.proposal?.copy,
      demoWebsite.proposal.copy,
      "recipient.questionCopy",
    ) || t("recipient.questionCopy");
  }

  renderRelationshipCounter();
  renderSpecialDatesInto("#story-special-dates");
  renderStoryTimeline();
  renderMuseum();
  renderMemoriesGallery();
  renderPlaylistView();
  renderRobloxVideo();

  initHeartRose({
    mount: document.querySelector("#heart-rose-mount"),
    config: config.heartRose,
  });

  initOptionalSurprises({
    mount: document.querySelector("#optional-surprises-mount"),
    config: config.optionalSurprises,
  });

  initJustUs({
    mount: document.querySelector("#just-us-mount"),
    config: {
      ...(config.justUs || {}),
      enabled: Boolean(config.features.justUs && config.justUs?.enabled === true),
    },
    websiteKey: draftKey,
    onSkip: () => {
      window.location.hash = "#surprises";
    },
  });

  initBonusCorner({
    mount: document.querySelector("#bonus-corner-mount"),
    config: {
      ...(config.bonusCorner || {}),
      enabled: Boolean(config.features.bonusCorner && config.bonusCorner?.enabled === true),
    },
    websiteKey: draftKey,
  });

  renderVoiceNotesPlayer({
    mount: document.querySelector("#voice-notes-mount"),
    config: {
      ...(config.voiceNotes || {}),
      enabled: Boolean(config.features.voiceNotes && config.voiceNotes?.enabled === true),
    },
    getMediaUrl,
  });

  const publicPhotoShowcaseMount = document.querySelector("#lp-photo-templates-mount");
  if (publicPhotoShowcaseMount && !publicPhotoShowcaseMount.dataset.mounted) {
    publicPhotoShowcaseMount.dataset.mounted = "1";
    renderPublicPhotoShowcase({
      mount: publicPhotoShowcaseMount,
      onUseTemplate: () => {
        const signupBtn = document.querySelector('[data-action="create-world"]');
        if (signupBtn) signupBtn.click();
      },
    });
  }

  // Proposal
  const proposalMount = document.querySelector("#proposal-mount");
  if (proposalMount) {
    proposalMount.dataset.websiteKey = draftKey;
    if (config.features.surprise && config.features.proposal && config.proposal.enabled) {
      initProposal({
        websiteKey: draftKey,
        config: config.proposal,
        names: config.names,
        mount: proposalMount,
      });
    } else {
      proposalMount.replaceChildren();
    }
  }

  // Recipient Reactions & Private Reply (published hosted websites only)
  const rfMount = document.querySelector("#recipient-feedback-mount");
  if (rfMount) {
    if (!inLandingMode && !publicUnavailable && !editorMode && publicSlug && config.insights?.enabled !== false) {
      mountRecipientFeedback({ mount: rfMount, slug: publicSlug, insightsConfig: config.insights || {} });
      if (!rfMount.dataset.visitTracked) {
        rfMount.dataset.visitTracked = "1";
        void recordPublicInsightEvent({ slug: publicSlug, eventType: "page_opened", pageId: "home" });
      }
    } else {
      rfMount.hidden = true;
      rfMount.replaceChildren();
    }
  }

  // Nature Field Notes (replaces wax-seal envelope & love letter when in Nature theme)
  const natureNotesMount = document.querySelector("#nature-field-notes-mount");
  const envStageEl = document.querySelector("#letter-envelope-stage");
  const sheetEl = document.querySelector("#letter-sheet");
  const handMountEl = document.querySelector("#handwritten-letter-mount");
  if (natureNotesMount) {
    if (isNatureMode) {
      if (envStageEl) envStageEl.hidden = true;
      if (sheetEl) sheetEl.hidden = true;
      if (handMountEl) handMountEl.hidden = true;
      letterExperience?.onLeave();
      natureNotesMount.hidden = false;
      initNatureFieldNotes({ websiteKey: draftKey, mount: natureNotesMount, natureConfig: config.nature });
    } else {
      cancelNatureFieldNotes(draftKey);
      natureNotesMount.hidden = true;
      natureNotesMount.replaceChildren();
      if (envStageEl && sheetEl?.hidden !== false) envStageEl.hidden = false;
    }
  }

  // Flower Garden / Nature Flora Bloom
  const flowerMount = document.querySelector("#flower-garden-stage") || document.querySelector("#flower-garden");
  if (flowerMount) {
    flowerMount.dataset.websiteKey = draftKey;
    if (config.features.flowerGarden && config.flowerGarden.enabled) {
      if (isNatureMode) {
        cancelFlowerGarden(draftKey);
        initNatureFlora({ websiteKey: draftKey, mount: flowerMount, natureConfig: config.nature });
      } else {
        cancelNatureFlora(draftKey);
        initFlowerGarden({
          websiteKey: draftKey,
          config: config.flowerGarden,
          mount: flowerMount,
        });
      }
    } else {
      cancelFlowerGarden(draftKey);
      cancelNatureFlora(draftKey);
    }
  }

  // Memory Match
  const memoryMount = document.querySelector("#memory-game");
  if (memoryMount) {
    memoryMount.dataset.websiteKey = draftKey;
    if (config.features.memoryGame && config.memoryGame.enabled) {
      initMemoryGame({
        websiteKey: draftKey,
        config: config.memoryGame,
        mount: memoryMount,
      });
    } else {
      memoryMount.replaceChildren();
    }
  }

  // The Love Quiz
  const quizMount = document.querySelector("#love-quiz-mount");
  if (quizMount) {
    if (config.features.loveQuiz && config.loveQuiz?.enabled !== false) {
      initLoveQuiz({ websiteKey: draftKey, config: config.loveQuiz, mount: quizMount });
    } else {
      quizMount.replaceChildren();
    }
  }

  // Catch My Heart
  const catchMount = document.querySelector("#catch-hearts-mount");
  if (catchMount) {
    if (config.features.catchHearts && config.catchHearts?.enabled !== false) {
      initCatchHearts({ websiteKey: draftKey, config: config.catchHearts, mount: catchMount });
    } else {
      cancelCatchHearts(draftKey);
      catchMount.replaceChildren();
    }
  }

  // Unscramble Our Love
  const unscrambleMount = document.querySelector("#unscramble-mount");
  if (unscrambleMount) {
    if (config.features.unscrambleGame && config.unscrambleGame?.enabled !== false) {
      initUnscrambleGame({ websiteKey: draftKey, config: config.unscrambleGame, mount: unscrambleMount });
    } else {
      unscrambleMount.replaceChildren();
    }
  }

  refreshEntryState();
  refreshNavigationTabs(tabIds, () => entered, isActivityEnabled);
  return tabIds;
}

/* =========================================================
   ENTRY LOCK
   ========================================================= */
let entered = false;
try {
  entered = sessionStorage.getItem(SESSION_KEY) === "true";
} catch {
  entered = false;
}

function startEntryDefaultMusic() {
  if (entered || !entryFlow || entryFlow.hidden) return;
  if (config.features?.music === false || config.playlist?.enabled === false) return;
  const playback = getPlaybackState();
  if (playback.manuallyPaused || playback.isPlaying || playback.state === "loading") return;
  startMusic("entry", "home");
}

function lockEntry() {
  entered = false;
  appShell.classList.add("entry-locked");
  entryFlow.hidden = false;
  welcome.hidden = false;
  passwordForm.hidden = true;
  errorMessage.textContent = "";
  passwordInput.value = "";
  if (config.features?.music !== false && config.playlist?.enabled !== false) {
    preloadMusicForRoute("entry", "home");
  }
  window.history.replaceState({ tab: "home" }, "", "#home");
  beginButton?.focus();
}

entryFlow.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || entryFlow.hidden) return;
  const focusable = [...entryFlow.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter((el) => !el.hidden && el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

function unlockEntry() {
  finishHeartUnlock();
  entered = true;
  try { sessionStorage.setItem(SESSION_KEY, "true"); } catch {}
  appShell.classList.remove("entry-locked");
  entryFlow.classList.add("is-leaving");
  setMusicTab("home");

  window.setTimeout(() => {
    entryFlow.hidden = true;
    entryFlow.classList.remove("is-leaving");
    showTab("home", { updateHistory: true });
  }, 360);
}

function refreshEntryState({ showPlatformClose = false } = {}) {
  const platformView = document.querySelector("#platform-view");
  const returnPill = document.querySelector("#return-platform");
  const platformClose = document.querySelector("#platform-close");

  if (publicUnavailable) {
    entryFlow.hidden = true;
    appShell.classList.remove("entry-locked");
    if (platformView) platformView.hidden = true;
    destroyScrollFilm();
    renderRelationshipCounter();
    return;
  }

  appShell.classList.toggle("is-landing-active", inLandingMode);
  appShell.classList.toggle("is-published-view", isPublishedView);

  if (inLandingMode) {
    syncSampleVariantBar();
    clearInlineThemeOverrides(document.documentElement);
    document.documentElement.dataset.theme = "deep-wine";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#0e080c");
    if (platformView) platformView.hidden = false;
    if (platformClose) platformClose.hidden = !showPlatformClose;
    if (returnPill) returnPill.hidden = true;
    entryFlow.hidden = true;
    appShell.classList.remove("entry-locked");
    document.title = t("seo.homeTitle");
    initScrollFilm("#scroll-film-background");
    renderRelationshipCounter();
    return;
  }

  destroyScrollFilm();
  applyTheme(config.theme, config.appearance);
  renderRelationshipCounter();

  if (platformView) platformView.hidden = true;
  if (platformClose) platformClose.hidden = false;
  if (returnPill) returnPill.hidden = isPublishedView || editorMode || Boolean(requestedDraftKey);

  if (editorMode && !isPublishedView) {
    entered = true;
    appShell.classList.remove("entry-locked");
    entryFlow.hidden = true;
    return;
  }

  if (!glassIntroShown && config.glassIntro?.enabled !== false) {
    glassIntroShown = true;
    initGlassBreakIntro({ config: config.glassIntro || {} });
  }

  const requiresEntry = !isSampleDemo && config.features.entryLock && config.password.enabled;
  if (!requiresEntry) {
    entered = true;
    appShell.classList.remove("entry-locked");
    entryFlow.hidden = true;
  } else if (!entered) {
    lockEntry();
  }
}

initMusic(config.tracks, config.playlist);
if (!publicUnavailable && !inLandingMode && config.features?.music !== false && config.playlist?.enabled !== false) {
  preloadMusicForRoute("entry", "home");
}
const i18nScope = isPublishedView && (config.id || draftKey) ? (config.id || draftKey) : "global";
initI18n({ scope: i18nScope, defaultLanguage: config.defaultLanguage || "en" });
if (isSampleDemo && sampleVariant === "nature") {
  config = normalizeWebsiteConfig(buildNatureDemoWebsite(getLanguage()));
} else if (isSampleDemo && sampleVariant === "parents") {
  config = normalizeWebsiteConfig(buildParentsDemoWebsite(sampleParentRole, getLanguage()));
} else if (isSampleDemo && sampleVariant === "blank" && !savedDraft?.dates?.started) {
  config.dates.started = SAMPLE_BLANK_START_DATE;
}
if (!isPublishedView) {
  setSeoMeta({ titleKey: "seo.homeTitle", descriptionKey: "seo.homeDescription" });
}
mountLanguageSelector(document.querySelector("#olw-lang-switcher"), { scope: i18nScope });
mountLanguageSelector(document.querySelector("#landing-lang-switcher"), { scope: i18nScope });
mountLanguageSelector(document.querySelector("#entry-lang-switcher"), { scope: i18nScope });
const tabIds = renderWebsite();

function applySampleVariant(nextVariant, { presetId = null, parentRole = null } = {}) {
  if (!isSampleDemo) return;
  glassIntroShown = true;
  const activePanelId = document.querySelector(".tab-panel:not([hidden])")?.id || "home";
  sampleVariant = ["nature", "parents"].includes(nextVariant) ? nextVariant : "blank";
  if (parentRole === "mother-to-father" || parentRole === "father-to-mother") {
    sampleParentRole = parentRole;
  }
  const baseConfig = sampleVariant === "nature"
    ? buildNatureDemoWebsite(getLanguage())
    : sampleVariant === "parents"
      ? buildParentsDemoWebsite(sampleParentRole, getLanguage())
      : (savedDraft || { dates: { started: SAMPLE_BLANK_START_DATE } });
  config = normalizeWebsiteConfig(baseConfig);
  if (presetId && themePresets[presetId]) {
    const p = themePresets[presetId];
    config.appearance.preset = p.id;
    config.theme.preset = p.id;
    config.theme.blush = p.blush;
    config.theme.burgundy = p.burgundy;
    config.theme.cream = p.cream;
    config.theme.gold = p.gold;
  }
  if (config.glassIntro?.enabled === false) {
    document.querySelector("#glass-break-intro")?.remove();
  }
  refreshEntryState();
  const nextTabs = renderWebsite();
  const targetTab = nextTabs.includes(activePanelId) ? activePanelId : (nextTabs[0] || "home");
  showTab(targetTab, { updateHistory: false });
  cinematicEngine.applyPage(targetTab, { transition: false });
  refreshLocalizedControls();
}

document.querySelectorAll("#sample-variant-bar [data-sample-variant]").forEach((btn) => {
  btn.addEventListener("click", () => {
    applySampleVariant(btn.dataset.sampleVariant || "blank");
  });
});

document.querySelectorAll("#sample-variant-bar [data-parent-role]").forEach((btn) => {
  btn.addEventListener("click", () => {
    applySampleVariant("parents", { parentRole: btn.dataset.parentRole || "father-to-mother" });
  });
});

function refreshLocalizedControls() {
  const entryToggle = document.querySelector("#entry-answer-toggle");
  const entryAnswer = document.querySelector("#entry-answer");
  if (entryToggle && entryAnswer) {
    const key = entryAnswer.type === "text" ? "recipient.hideSecret" : "recipient.revealSecret";
    entryToggle.textContent = t(key);
    entryToggle.setAttribute("aria-label", t(key));
  }
  const isPlaying = document.documentElement.dataset.musicPlaying === "true";
  const jukeboxPlay = document.querySelector("#jukebox-play");
  if (jukeboxPlay) jukeboxPlay.textContent = t(isPlaying ? "recipient.pause" : "recipient.play");
  document.querySelectorAll(".playlist-row").forEach((row) => {
    const button = row.querySelector(".playlist-play-btn");
    if (button) button.textContent = t(row.classList.contains("is-active") && isPlaying ? "recipient.pause" : "recipient.play");
  });
}
onLanguageChange(() => {
  // Re-render system UI labels without touching saved config, drafts, or user text
  if (!inLandingMode) {
    if (isSampleDemo && sampleVariant === "nature") {
      config = normalizeWebsiteConfig(buildNatureDemoWebsite(getLanguage()));
    } else if (isSampleDemo && sampleVariant === "parents") {
      config = normalizeWebsiteConfig(buildParentsDemoWebsite(sampleParentRole, getLanguage()));
    }
    renderWebsite();
    refreshLocalizedControls();
    return;
  }
  const showcaseMount = document.querySelector("#lp-photo-templates-mount");
  if (showcaseMount) {
    renderPublicPhotoShowcase({
      mount: showcaseMount,
      onUseTemplate: () => document.querySelector('[data-action="create-world"]')?.click(),
    });
  }
  refreshLocalizedControls();
});
cinematicEngine.applyPage(tabIds[0] || "home", { transition: false });
window.addEventListener("our-world:tabchange", (event) => {
  const targetPage = event.detail?.route || event.detail?.tab;
  if (targetPage && !inLandingMode) {
    cinematicEngine.applyPage(targetPage, { transition: false });
  }
});
if (isSampleDemo && !inLandingMode && (!window.location.hash || window.location.hash === "#home")) {
  window.scrollTo({ top: 0, behavior: "instant" });
}

initLanding({
  onExploreSample: (options = null) => {
    const opts = typeof options === "string" ? { themePreset: options, sampleVariant: "blank" } : (options || {});
    const targetVariant = ["nature", "parents"].includes(opts.sampleVariant) ? opts.sampleVariant : "blank";
    const presetId = opts.themePreset || null;
    inLandingMode = false;
    if (isSampleDemo) {
      applySampleVariant(targetVariant, { presetId, parentRole: opts.sampleParentRole || null });
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    if (presetId && themePresets[presetId]) {
      const p = themePresets[presetId];
      config.appearance.preset = p.id;
      config.theme.preset = p.id;
      config.theme.blush = p.blush;
      config.theme.burgundy = p.burgundy;
      config.theme.cream = p.cream;
      config.theme.gold = p.gold;
      renderWebsite();
    } else {
      document.title = getWebsiteTitle();
      refreshEntryState();
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  },
  onCreateWorld: (templateId, themePreset = null) => {
    creatorAuth.requireAuth({ intent: "create", templateId: templateId || "our-little-world", themePreset });
  },
  onOpenAccount: () => {
    creatorAuth.openDashboard();
  },
});

document.querySelector("#return-platform")?.addEventListener("click", () => {
  inLandingMode = true;
  refreshEntryState({ showPlatformClose: true });
  window.scrollTo({ top: 0, behavior: "instant" });
});

window.addEventListener("our-world:platform-open", (event) => {
  inLandingMode = true;
  refreshEntryState({ showPlatformClose: Boolean(event.detail?.showClose) });
  window.scrollTo({ top: 0, behavior: "instant" });
});

window.addEventListener("our-world:platform-close", () => {
  inLandingMode = false;
  document.title = getWebsiteTitle();
  refreshEntryState();
  window.scrollTo({ top: 0, behavior: "instant" });
});

if (actionParam === "create") {
  creatorAuth.requireAuth({ intent: "create", templateId: "our-little-world" });
}

beginButton.addEventListener("click", () => {
  prepareEntryPassword(beginButton);
  welcome.hidden = true;
  passwordForm.hidden = false;
  startEntryDefaultMusic();
  passwordInput.focus();
});

const handlePasscodeEntryStart = (event) => {
  if (event?.type === "keydown") {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (["Tab", "Shift", "Control", "Alt", "Meta", "Escape", "CapsLock"].includes(event.key)) return;
  }
  startEntryDefaultMusic();
};
passwordInput?.addEventListener("pointerdown", handlePasscodeEntryStart);
passwordInput?.addEventListener("keydown", handlePasscodeEntryStart);
passwordInput?.addEventListener("input", handlePasscodeEntryStart);

const entryTurnstile = createTurnstileWidget(document.querySelector("#entry-turnstile"));
if (publicCaptchaRequired) {
  entryTurnstile.mount();
}

passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (publicSlug && publicPasswordRequired) {
    errorMessage.textContent = "";
    try {
      const response = await fetch(`${apiBase}/api/public/websites/${encodeURIComponent(publicSlug)}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: passwordInput.value.trim(),
          turnstileToken: entryTurnstile.getToken(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (data?.captchaRequired) {
          publicCaptchaRequired = true;
          await entryTurnstile.mount();
        }
        entryTurnstile.reset();
        const message = data?.message || config.password.wrongMessage || t("recipient.wrongSecretFallback");
        errorMessage.textContent = localizedDefault(
          message,
          demoWebsite.password.wrongMessage,
          "recipient.defaultWrongMessage",
        );
        return;
      }
      if (data?.config) {
        config = normalizeWebsiteConfig(data.config);
        renderWebsite();
      }
      publicPasswordRequired = false;
      unlockEntry();
    } catch (error) {
      console.error("Public passcode verification failed", error);
      errorMessage.textContent = t("recipient.verifySecretError");
    }
    return;
  }

  const submittedCode = passwordInput.value.trim();
  const isDefaultDemoCode = submittedCode.toLowerCase().replace(/\s+/g, "") === "ourlittleworld";
  const isRealUserDraft = Boolean(websiteId || requestedDraftKey || decodedPublished);
  if (!config.password.enabled || (websiteId && !isPublishedView)) {
    unlockEntry();
  } else if (
    config.password.placeholder
    && !(isRealUserDraft && isDefaultDemoCode)
    && submittedCode.toLowerCase() === config.password.placeholder.toLowerCase()
  ) {
    unlockEntry();
  } else {
    errorMessage.textContent = localizedDefault(
      config.password.wrongMessage,
      demoWebsite.password.wrongMessage,
      "recipient.defaultWrongMessage",
    ) || t("recipient.wrongSecretFallback");
  }
});

window.addEventListener("our-world:tabchange", (event) => {
  const route = event.detail?.route;
  if (route !== "surprise") cancelProposal(draftKey);
  if (route !== "catch-hearts") cancelCatchHearts(draftKey);
  else if (config.features.catchHearts && config.catchHearts?.enabled !== false) {
    initCatchHearts({ websiteKey: draftKey, config: config.catchHearts, mount: document.querySelector("#catch-hearts-mount") });
  }
  const isNatureRoute = config.relationship?.group === "nature";
  if (route === "love-letter") {
    if (isNatureRoute) {
      letterExperience?.onLeave();
      const nnMount = document.querySelector("#nature-field-notes-mount");
      const envStageEl = document.querySelector("#letter-envelope-stage");
      const sheetEl = document.querySelector("#letter-sheet");
      const handMountEl = document.querySelector("#handwritten-letter-mount");
      if (envStageEl) envStageEl.hidden = true;
      if (sheetEl) sheetEl.hidden = true;
      if (handMountEl) handMountEl.hidden = true;
      if (nnMount) {
        nnMount.hidden = false;
        initNatureFieldNotes({ websiteKey: draftKey, mount: nnMount, natureConfig: config.nature });
      }
    } else {
      cancelNatureFieldNotes(draftKey);
      letterExperience?.onEnter();
    }
  } else {
    letterExperience?.onLeave();
    cancelNatureFieldNotes(draftKey);
  }
  if (route !== "pose-camera") stopPoseCamera();
  else initPoseCamera({ mount: document.querySelector("#pose-camera-mount"), config: config.poseCamera });
  if (route !== "roblox-surprise") {
    const rbxVideo = document.querySelector("#roblox-video-shell video");
    if (rbxVideo && !rbxVideo.paused) {
      rbxVideo.pause();
      restoreMusic();
    }
  }
  if (route !== "flower-garden") {
    cancelFlowerGarden(draftKey);
    cancelNatureFlora(draftKey);
  } else if (config.features.flowerGarden && config.flowerGarden.enabled) {
    const fgMount = document.querySelector("#flower-garden-stage") || document.querySelector("#flower-garden");
    if (isNatureRoute) {
      cancelFlowerGarden(draftKey);
      initNatureFlora({ websiteKey: draftKey, mount: fgMount, natureConfig: config.nature });
    } else {
      cancelNatureFlora(draftKey);
      initFlowerGarden({
        websiteKey: draftKey,
        config: config.flowerGarden,
        mount: fgMount,
      });
    }
  }
});

const isPublicRoute = /^#(feedback|contact|support)$/.test(window.location.hash);
if (!isPublicRoute) {
  initNavigation({
    canNavigate: () => entered,
    canAccessActivity: isActivityEnabled,
    tabs: tabIds,
  });
}

initPublicPages();

if (editorMode && !creatorAuth.isAuthenticated()) {
  creatorAuth.requireAuth(websiteId
    ? { intent: "resume-editor" }
    : { intent: "create", templateId: demoWebsite.publishing.slug });
} else if (editorMode && !websiteId) {
  creatorAuth.openDashboard();
}

let cachedWebsiteCsrf = null;

async function fetchWebsiteCsrf({ force = false } = {}) {
  if (!force && cachedWebsiteCsrf) return cachedWebsiteCsrf;
  const csrfResponse = await fetch(`${apiBase}/api/auth/csrf`, { credentials: "include" });
  if (!csrfResponse.ok) {
    const err = new Error(`Security session unavailable (HTTP ${csrfResponse.status}).`);
    err.status = csrfResponse.status;
    err.code = "CSRF_FETCH_FAILED";
    throw err;
  }
  const { csrfToken } = await csrfResponse.json();
  cachedWebsiteCsrf = csrfToken;
  return csrfToken;
}

async function websiteApi(path, options = {}, _retried = false) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  const needsCsrf = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  if (needsCsrf) {
    const csrfToken = await fetchWebsiteCsrf();
    headers.set("X-CSRF-Token", csrfToken);
  }
  if (options.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    credentials: "include",
    body: options.body,
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (needsCsrf && !_retried && response.status === 403 && data?.error === "CSRF_INVALID") {
    cachedWebsiteCsrf = null;
    await fetchWebsiteCsrf({ force: true });
    return websiteApi(path, options, true);
  }
  if (!response.ok) {
    const err = new Error(data?.message || `The website could not be updated (HTTP ${response.status}).`);
    err.status = response.status;
    err.code = data?.error || null;
    err.payload = data;
    throw err;
  }
  return data;
}

const saveWebsiteDraft = async (draftConfig, options = {}) => {
  if (!websiteId) return { localOnly: true };
  const title = draftConfig.title || draftConfig.identity?.browserTitle || "Untitled website";
  const body = { title, draftConfig };
  if (options.expectedUpdatedAt && !options.force) {
    body.expectedUpdatedAt = options.expectedUpdatedAt;
  }
  const result = await websiteApi(`/api/websites/${encodeURIComponent(websiteId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  if (result?.website?.updated_at) {
    serverDraftUpdatedAt = result.website.updated_at;
  }
  return result?.website || null;
};

// Preview mode: clearly visible Back to Editor pill
const backToEditorBtn = document.querySelector("#back-to-editor-btn");
if (backToEditorBtn && params.get("mode") === "preview" && websiteId) {
  backToEditorBtn.hidden = false;
  backToEditorBtn.addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "editor");
    url.searchParams.set("websiteId", websiteId);
    window.location.href = url.toString();
  });
}

const editorInitOptions = {
  config,
  freshTemplate: demoWebsite,
  draftKey,
  serverUpdatedAt: serverDraftUpdatedAt,
  canEdit: !publicUnavailable && !isPublishedView && creatorAuth.isAuthenticated()
    && Boolean(websiteId || requestedDraftKey) && (editorMode || Boolean(requestedDraftKey)),
  onEditRequest: () => {
    creatorAuth.requireAuth({ intent: "create", templateId: demoWebsite.publishing.slug });
  },
  onImportAsNew: (importedConfig) => creatorAuth.createDraftFromConfig(
    importedConfig.publishing?.templateId || "our-little-world",
    importedConfig,
  ),
  onChange: () => {
    config.cinematic = normalizeCinematicConfig(config.cinematic);
    cinematicEngine.updateConfig(config.cinematic);
    renderWebsite();
  },
  onPreviewEffect: (type, opts) => {
    if (opts?.pageId) cinematicEngine.applyPage(opts.pageId, { transition: false });
    cinematicEngine.previewEffect(type, opts);
  },
  onSave: saveWebsiteDraft,
  onPublish: async () => {
    if (!websiteId) {
      throw new Error("This is a browser-local draft. Create a saved website from your creator dashboard before publishing online.");
    }
    const result = await websiteApi(`/api/websites/${encodeURIComponent(websiteId)}/publish`, {
      method: "POST",
      body: "{}",
    });
    const publicUrl = new URL(window.location.origin + window.location.pathname);
    publicUrl.searchParams.set("public", result.website.slug);
    return { slug: result.website.slug, publicUrl: publicUrl.toString() };
  },
  onBeforeShare: async () => {
    if (!websiteId) return true;
    const result = await websiteApi(`/api/websites/${encodeURIComponent(websiteId)}`);
    const rawExpiry = result.website?.earliest_image_expiry;
    if (!rawExpiry) return true;
    const expiry = new Date(rawExpiry);
    if (Number.isNaN(expiry.getTime())) {
      throw new Error("Could not verify the uploaded-image expiry date. Please try again before sharing.");
    }
    const locale = document.documentElement.lang === "hi" ? "hi-IN" : "en-IN";
    const date = new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric" }).format(expiry);
    return window.confirm(t("dashboard.shareImageExpiryConfirm", { date }));
  },
  onUnpublish: async () => {
    if (!websiteId) {
      throw new Error("This browser-local draft is not published online.");
    }
    await websiteApi(`/api/websites/${encodeURIComponent(websiteId)}/unpublish`, {
      method: "POST",
      body: "{}",
    });
  },
  onPreview: async (draftConfig) => {
    const localSave = saveDraftToStorage(draftKey, draftConfig);
    if (!localSave.ok) throw new Error(localSave.error || "Could not save the local draft.");
    await saveWebsiteDraft(draftConfig);
    const url = new URL(window.location.href);
    url.searchParams.delete("public");
    url.searchParams.set("mode", "preview");
    if (websiteId) url.searchParams.set("websiteId", websiteId);
    url.hash = "#home";
    window.location.href = url.toString();
  },
};

let editorModulePromise = null;
let editorInitialized = false;
function loadEditorModule() {
  if (!editorModulePromise) {
    editorModulePromise = import("./editor.js?v=5").then((mod) => {
      if (!editorInitialized) {
        editorInitialized = true;
        mod.initEditor(editorInitOptions);
      }
      return mod;
    }).catch((err) => {
      editorModulePromise = null;
      throw err;
    });
  }
  return editorModulePromise;
}

const lazyEditorToggleBtn = document.querySelector("#editor-toggle");
if (lazyEditorToggleBtn) {
  const onLazyEditorClick = async (event) => {
    event.preventDefault();
    if (!editorInitOptions.canEdit) {
      editorInitOptions.onEditRequest();
      return;
    }
    lazyEditorToggleBtn.setAttribute("aria-busy", "true");
    lazyEditorToggleBtn.disabled = true;
    try {
      await loadEditorModule();
      lazyEditorToggleBtn.removeEventListener("click", onLazyEditorClick);
      lazyEditorToggleBtn.disabled = false;
      lazyEditorToggleBtn.removeAttribute("aria-busy");
      lazyEditorToggleBtn.click();
    } catch {
      lazyEditorToggleBtn.disabled = false;
      lazyEditorToggleBtn.removeAttribute("aria-busy");
    }
  };
  lazyEditorToggleBtn.addEventListener("click", onLazyEditorClick);
}

if (editorMode && editorInitOptions.canEdit) {
  void loadEditorModule();
}

const isSampleDemoBoot = !isPublishedView && !websiteId && !editorMode && !previewMode && !requestedDraftKey;
const requiresEntry = !isSampleDemoBoot && config.features.entryLock && config.password.enabled;
// Enforce noindex on Creator Studio, private previews, and password-protected or unpublished views
if (editorMode || params.get("mode") === "preview" || publicPasswordRequired || (!isPublishedView && !inLandingMode)) {
  let robotsMeta = document.querySelector('meta[name="robots"]');
  if (!robotsMeta) {
    robotsMeta = document.createElement("meta");
    robotsMeta.setAttribute("name", "robots");
    document.head.append(robotsMeta);
  }
  robotsMeta.setAttribute("content", "noindex, nofollow");
}
if (inLandingMode) trackEvent("landing_view");
if (params.get("mode") === "preview") trackEvent("preview_opened");
if (editorMode) trackEvent("creator_returned");
const entryAnswerToggle = document.querySelector("#entry-answer-toggle");
if (entryAnswerToggle && passwordInput) {
  entryAnswerToggle.addEventListener("click", () => {
    startEntryDefaultMusic();
    const showing = passwordInput.type === "text";
    passwordInput.type = showing ? "password" : "text";
    entryAnswerToggle.textContent = t(showing ? "recipient.revealSecret" : "recipient.hideSecret");
    entryAnswerToggle.setAttribute("aria-pressed", String(!showing));
    entryAnswerToggle.setAttribute("aria-label", t(showing ? "recipient.revealSecret" : "recipient.hideSecret"));
  });
}
if (!editorMode) initTouchHearts();
if (!publicUnavailable && !inLandingMode && (!editorMode || isPublishedView) && requiresEntry && !entered) lockEntry();
appLoader.complete();
