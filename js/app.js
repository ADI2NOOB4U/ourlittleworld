import { demoWebsite, themePresets, normalizeWebsiteConfig } from "../data/content.js";
import { initNavigation, showTab, refreshNavigationTabs } from "./navigation.js";
import {
  initMusic,
  setMusicTab,
  setPlaylistConfig,
  startMusic,
  previewTrack,
  playNext,
  playPrev,
  setVolume,
  seekTo,
  duckMusic,
  restoreMusic,
} from "./music.js";
import { initEditor } from "./editor.js";
import { initCreatorAuth } from "./auth.js";
import { initLanding } from "./landing.js";
import { initScrollFilm, destroyScrollFilm } from "./scroll-film.js";
import { initAppLoader, initNetworkStatus } from "./loader.js";

const appLoader = initAppLoader({ slowAfterMs: 550, verySlowAfterMs: 3000 });
initNetworkStatus();

const BRAND_ORBIT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" opacity="0.45"/><ellipse cx="12" cy="12" rx="8.5" ry="3.4" transform="rotate(-28 12 12)"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>';
import { initMotion, prepareEntryPassword, finishHeartUnlock } from "./motion.js";
import { initMemoryGame } from "./memory-game.js";
import { initLoveQuiz } from "./love-quiz.js";
import { initCatchHearts, cancelCatchHearts } from "./catch-hearts.js";
import { initUnscrambleGame } from "./unscramble-game.js";
import { initLetterExperience } from "./letter-experience.js";
import { initProposal, cancelProposal } from "./proposal.js";
import { initFlowerGarden, cancelFlowerGarden } from "./flower-garden.js";
import { initHeartRose, initOptionalSurprises } from "./extras.js";
import { initPoseCamera, stopPoseCamera } from "./pose-camera.js";
import { getMediaUrl, pruneUnusedMediaUrls, decodePublishedWorld } from "./storage.js";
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
const publishedToken = params.get("w");
const publishedFlag = params.get("published") === "1";
const decodedPublished = publishedToken ? decodePublishedWorld(publishedToken) : null;
const isPublishedView = Boolean(decodedPublished || publishedFlag);
initMotion({ cinematic: !editorMode || isPublishedView });
const creatorSession = creatorAuth.getSession();
const requestedDraftKey = params.get("draftKey");
const creatorId = params.get("creator") || creatorSession?.id;
const hasRomanticHash = /^#(our-story|memories|music|game-zone|memory-match|love-quiz|catch-hearts|unscramble-love|surprises|heart-rose|flower-garden|pose-camera|roblox-surprise|optional-surprises|surprise|love-letter)$/.test(window.location.hash);
let inLandingMode = !isPublishedView && !editorMode && !requestedDraftKey && !params.get("creator") && viewParam !== "world" && !hasRomanticHash;
const draftKey = requestedDraftKey || (creatorId
  ? `our-little-world:draft:creator:${creatorId}:${demoWebsite.publishing.slug}`
  : `our-little-world:draft:public-template:${demoWebsite.publishing.slug}`);

let savedDraft = decodedPublished || null;
if (!savedDraft) {
  try {
    savedDraft = JSON.parse(localStorage.getItem(draftKey));
  } catch {
    savedDraft = null;
  }
}

const config = normalizeWebsiteConfig(savedDraft);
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
  const src = item.url || (item.mediaId ? await getMediaUrl(item.mediaId) : "");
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
function renderRelationshipCounter() {
  const el = document.querySelector("#relationship-counter");
  if (!el) return;
  if (!config.home?.showCounter) {
    el.hidden = true;
    return;
  }
  const duration = calculateRelationshipDuration(config.dates?.started);
  if (!duration) {
    el.hidden = true;
    return;
  }
  const units = config.home.counterUnits || {};
  const stats = [];
  if (duration.isFuture) {
    stats.push({ value: duration.totalDays, label: duration.totalDays === 1 ? "day until" : "days until" });
  } else {
    if (units.years) stats.push({ value: duration.years, label: duration.years === 1 ? "year" : "years" });
    if (units.months) stats.push({ value: duration.months, label: duration.months === 1 ? "month" : "months" });
    if (units.days) stats.push({ value: duration.days, label: duration.days === 1 ? "day" : "days" });
    if (units.totalDays) stats.push({ value: duration.totalDays.toLocaleString(), label: "total days" });
  }
  if (!stats.length) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.replaceChildren(...stats.map((s) => {
    const box = document.createElement("div");
    box.className = "counter-unit";
    const num = document.createElement("strong");
    num.textContent = String(s.value);
    const lbl = document.createElement("span");
    lbl.textContent = s.label;
    box.append(num, lbl);
    return box;
  }));
}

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
    empty.innerHTML = "<p>Your story timeline starts here. Add chapters in the Creator Studio.</p>";
    wrap.replaceChildren(empty);
    return;
  }

  const ordered = config.story.chronological !== false ? sortEntriesByDate(rawEntries) : rawEntries;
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
      img.loading = "lazy";
      if (entry.photoUrl) img.src = entry.photoUrl;
      else getMediaUrl(entry.photoId).then((url) => {
        if (url) img.src = url;
        else img.remove();
      });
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
  const layout = config.memories?.layout || "grid";
  gallery.dataset.layout = layout;

  const items = config.memories?.items || [];
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    empty.innerHTML = "<p>No memories added yet. Open the Creator Studio to upload photos, captions, and dates.</p>";
    gallery.replaceChildren(empty);
    return;
  }

  gallery.replaceChildren(...items.map((item, idx) => {
    const fig = document.createElement("figure");
    fig.className = "photo-frame is-clickable";
    fig.tabIndex = 0;
    fig.setAttribute("role", "button");
    fig.setAttribute("aria-label", `View ${item.title || `Memory ${idx + 1}`}`);

    const imgWrap = document.createElement("div");
    imgWrap.className = "photo-media-wrap is-loading";
    const img = document.createElement("img");
    img.className = "memory-gallery-img";
    img.alt = item.title || item.caption || "Memory photograph";
    img.loading = "lazy";
    img.addEventListener("load", () => imgWrap.classList.remove("is-loading"));
    if (item.url) img.src = item.url;
    else if (item.mediaId) {
      getMediaUrl(item.mediaId).then((url) => {
        if (url) {
          img.src = url;
        } else {
          imgWrap.classList.remove("is-loading");
          imgWrap.classList.add("is-missing");
          img.remove();
          imgWrap.textContent = "Photo unavailable on this device";
        }
      });
    } else {
      imgWrap.classList.remove("is-loading");
    }
    img.addEventListener("error", () => {
      imgWrap.classList.remove("is-loading");
      imgWrap.classList.add("is-missing");
      img.remove();
      imgWrap.textContent = "Photo unavailable";
    });
    imgWrap.append(img);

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

    const open = () => openLightbox(items, idx);
    fig.addEventListener("click", open);
    fig.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });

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
    empty.innerHTML = "<p>No songs added yet. Open the Music tab in Creator Studio to add track URLs or audio files.</p>";
    wrap.replaceChildren(empty);
    return;
  }

  const ul = document.createElement("div");
  ul.className = "playlist-list";
  list.forEach((track) => {
    const row = document.createElement("div");
    row.className = "playlist-row";

    const info = document.createElement("div");
    info.className = "playlist-info";
    const t = document.createElement("strong");
    t.textContent = track.title || "Untitled track";
    const a = document.createElement("small");
    a.textContent = track.artist || (track.mediaId ? "Uploaded audio" : "External URL");
    info.append(t, a);

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "editor-reset";
    playBtn.textContent = "Play";
    playBtn.addEventListener("click", () => previewTrack(track));

    row.append(info, playBtn);
    ul.append(row);
  });

  wrap.replaceChildren(ul);
}

window.addEventListener("our-world:musicstate", (event) => {
  const statusEl = document.querySelector("#music-page-status");
  const jukeboxTitle = document.querySelector("#jukebox-track-title");
  const jukeboxPlay = document.querySelector("#jukebox-play");
  const seekEl = document.querySelector("#jukebox-seek");
  const curEl = document.querySelector("#jukebox-cur");
  const durEl = document.querySelector("#jukebox-dur");
  const { message, state, trackId, currentTime, duration } = event.detail || {};
  document.documentElement.dataset.musicPlaying = String(state === "playing");
  musicControl?.classList.toggle("is-loading", state === "loading");
  if (jukeboxPlay) jukeboxPlay.textContent = state === "playing" ? "Pause" : "Play";
  if (jukeboxTitle && trackId) {
    const found = (config.playlist?.tracks || []).find((t) => t.id === trackId);
    if (found?.title) jukeboxTitle.textContent = found.title;
  }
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
  statusEl.textContent = message || (state === "playing" ? "Playing" : state === "loading" ? "Loading…" : "Ready to play.");
});

// Wire Jukebox controls to singleton music controller
document.querySelector("#jukebox-play")?.addEventListener("click", () => {
  document.querySelector("#music-play")?.click();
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
    empty.innerHTML = "<p>No video URL configured yet. Add your compressed vertical MP4 URL in Creator Studio → Surprises.</p>";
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
  );

  return config.tabs
    .filter((tab) => !disabled[tab.id])
    .map((tab) => tab.id);
}

/* =========================================================
   MAIN RENDER
   ========================================================= */
function renderWebsite() {
  pruneUnusedMediaUrls(config);
  const displayTitle = config.identity?.browserTitle || config.title || "Our Little World";
  document.title = displayTitle;
  applyTheme(config.theme, config.appearance);
  setPlaylistConfig(config.playlist, config.tracks);

  const brandTitle = document.querySelector("#brand-title");
  const brandMark = document.querySelector(".brand-mark");
  brandTitle.textContent = config.identity?.coupleName || config.title || "Our Little World";
  document.querySelector(".brand").setAttribute("aria-label", `${brandTitle.textContent}, Home`);

  const initials = [config.names.first, config.names.second]
    .filter(Boolean)
    .map((name) => name.trim().charAt(0).toUpperCase())
    .join("");
  if (initials) brandMark.textContent = initials;
  else brandMark.innerHTML = BRAND_ORBIT_SVG;
  letterExperience?.setMonogram(initials || "♥");

  // Entry screen copy
  document.querySelector("#entry-flow .eyebrow").textContent = config.entry.eyebrow || "For us";
  document.querySelector("#entry-title").textContent = config.entry.title || config.title || "Our Little World";
  document.querySelector("#entry-welcome .placeholder-copy").textContent = config.identity?.welcomeSubtitle || config.entry.copy || "";
  beginButton.textContent = config.entry.button || "Tap to begin";
  document.querySelector("#entry-password label").textContent = config.password.label || "Our secret word";
  const hintEl = document.querySelector("#entry-hint-text");
  if (hintEl) {
    hintEl.textContent = config.entry.hint ? `Hint: ${config.entry.hint}` : "";
    hintEl.hidden = !config.entry.hint;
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
      label.textContent = tab.label;
      link.append(label);
      return link;
    }));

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
      if (eyebrow) eyebrow.textContent = config.home.eyebrow || tab.eyebrow;
      if (heading) heading.textContent = config.home.heading || config.title || tab.title;
      const subEl = document.querySelector("#home-subtitle");
      if (subEl) {
        subEl.textContent = config.home.subtitle || "";
        subEl.hidden = !config.home.subtitle;
      }
      if (copy) copy.textContent = config.home.intro || tab.copy;
      const sigEl = document.querySelector("#home-signature");
      if (sigEl) {
        sigEl.textContent = config.home.handwrittenNote || "";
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
      if (eyebrow) eyebrow.textContent = tab.eyebrow;
      if (heading) heading.textContent = config.loveLetter.title || tab.title;
      const greet = document.querySelector("#letter-greeting");
      const body = document.querySelector("#letter-text");
      const closing = document.querySelector("#letter-closing");
      const sig = document.querySelector("#letter-signature");
      const note = document.querySelector("#letter-handwritten-note");
      if (greet) {
        greet.textContent = config.loveLetter.greeting || "";
        greet.hidden = !config.loveLetter.greeting;
      }
      if (body) {
        body.textContent = config.loveLetter.copy || tab.copy;
      }
      if (closing) {
        closing.textContent = config.loveLetter.closing || "Always yours,";
      }
      if (sig) {
        sig.textContent = config.loveLetter.signature || "";
        sig.hidden = !config.loveLetter.signature;
      }
      if (note) {
        note.textContent = config.loveLetter.handwrittenNote || "";
        note.hidden = !config.loveLetter.handwrittenNote;
      }
    } else {
      if (eyebrow) eyebrow.textContent = tab.eyebrow;
      if (heading) heading.textContent = tab.title;
      if (copy) copy.textContent = tab.copy;
    }
  });

  // Render dynamic content sections
  const surprisePanel = document.querySelector("#surprise");
  if (surprisePanel) {
    const sEyebrow = surprisePanel.querySelector(".eyebrow");
    const sHeading = surprisePanel.querySelector("h1");
    const sCopy = surprisePanel.querySelector(".placeholder-copy");
    if (sEyebrow) sEyebrow.textContent = config.proposal?.eyebrow || "A keepsake moment";
    if (sHeading) sHeading.textContent = "The Big Question";
    if (sCopy) sCopy.textContent = "Take your time—every choice here is met with honesty and care.";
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

  // Flower Garden
  const flowerMount = document.querySelector("#flower-garden-stage") || document.querySelector("#flower-garden");
  if (flowerMount) {
    flowerMount.dataset.websiteKey = draftKey;
    if (config.features.flowerGarden && config.flowerGarden.enabled) {
      initFlowerGarden({
        websiteKey: draftKey,
        config: config.flowerGarden,
        mount: flowerMount,
      });
    } else {
      cancelFlowerGarden(draftKey);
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
let entered = sessionStorage.getItem(SESSION_KEY) === "true";

function lockEntry() {
  entered = false;
  appShell.classList.add("entry-locked");
  entryFlow.hidden = false;
  welcome.hidden = false;
  passwordForm.hidden = true;
  errorMessage.textContent = "";
  passwordInput.value = "";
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
  sessionStorage.setItem(SESSION_KEY, "true");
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

  appShell.classList.toggle("is-landing-active", inLandingMode);
  appShell.classList.toggle("is-published-view", isPublishedView);

  if (inLandingMode) {
    clearInlineThemeOverrides(document.documentElement);
    document.documentElement.dataset.theme = "deep-wine";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#0e080c");
    if (platformView) platformView.hidden = false;
    if (platformClose) platformClose.hidden = !showPlatformClose;
    if (returnPill) returnPill.hidden = true;
    entryFlow.hidden = true;
    appShell.classList.remove("entry-locked");
    document.title = "Some feelings deserve more than a message. | Our Little World";
    initScrollFilm("#scroll-film-background");
    return;
  }

  destroyScrollFilm();
  applyTheme(config.theme, config.appearance);

  if (platformView) platformView.hidden = true;
  if (platformClose) platformClose.hidden = false;
  if (returnPill) returnPill.hidden = isPublishedView || editorMode || Boolean(requestedDraftKey);

  if (editorMode && !isPublishedView) {
    entered = true;
    appShell.classList.remove("entry-locked");
    entryFlow.hidden = true;
    return;
  }

  const requiresEntry = config.features.entryLock && config.password.enabled;
  if (!requiresEntry) {
    entered = true;
    appShell.classList.remove("entry-locked");
    entryFlow.hidden = true;
  } else if (!entered) {
    lockEntry();
  }
}

initMusic(config.tracks, config.playlist);
const tabIds = renderWebsite();

initLanding({
  onExploreSample: (presetId) => {
    inLandingMode = false;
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
      document.title = config.identity?.browserTitle || config.title || "Our Little World";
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
  document.title = config.identity?.browserTitle || config.title || "Our Little World";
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
  setMusicTab("entry", "home");
  startMusic();
  passwordInput.focus();
});

passwordForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!config.password.enabled) {
    unlockEntry();
  } else if (passwordInput.value.trim().toLowerCase() === (config.password.placeholder || "").toLowerCase()) {
    unlockEntry();
  } else {
    errorMessage.textContent = config.password.wrongMessage || "Try again.";
  }
});

window.addEventListener("our-world:tabchange", (event) => {
  const route = event.detail?.route;
  if (route !== "surprise") cancelProposal(draftKey);
  if (route !== "catch-hearts") cancelCatchHearts(draftKey);
  else if (config.features.catchHearts && config.catchHearts?.enabled !== false) {
    initCatchHearts({ websiteKey: draftKey, config: config.catchHearts, mount: document.querySelector("#catch-hearts-mount") });
  }
  if (route === "love-letter") letterExperience?.onEnter();
  else letterExperience?.onLeave();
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
  } else if (config.features.flowerGarden && config.flowerGarden.enabled) {
    initFlowerGarden({
      websiteKey: draftKey,
      config: config.flowerGarden,
      mount: document.querySelector("#flower-garden-stage") || document.querySelector("#flower-garden"),
    });
  }
});

initNavigation({
  canNavigate: () => entered,
  canAccessActivity: isActivityEnabled,
  tabs: tabIds,
});

if (editorMode && !creatorAuth.isAuthenticated()) {
  creatorAuth.requireAuth({ intent: "create", templateId: demoWebsite.publishing.slug });
}

initEditor({
  config,
  freshTemplate: demoWebsite,
  draftKey,
  canEdit: !isPublishedView && creatorAuth.isAuthenticated() && (editorMode || Boolean(requestedDraftKey)),
  onEditRequest: () => {
    creatorAuth.requireAuth({ intent: "create", templateId: demoWebsite.publishing.slug });
  },
  onImportAsNew: (importedConfig) => creatorAuth.createDraftFromConfig(
    importedConfig.publishing?.templateId || "our-little-world",
    importedConfig,
  ),
  onChange: () => {
    renderWebsite();
  },
});

const requiresEntry = config.features.entryLock && config.password.enabled;
if (!inLandingMode && (!editorMode || isPublishedView) && requiresEntry && !entered) lockEntry();
appLoader.complete();
