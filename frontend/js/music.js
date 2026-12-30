import { tracks as defaultTracks } from "../data/tracks.js";
import { getMediaUrl } from "./storage.js";
import { parseMediaEmbed } from "./embeds.js";
import { t } from "./i18n.js";

function isEmbedTrack(track) {
  return Boolean(track?.src && !track?.mediaId && parseMediaEmbed(track.src));
}

function embedLabel(track) {
  const info = parseMediaEmbed(track?.src || "");
  if (track?.title?.trim()) return track.title.trim();
  if (info?.provider === "spotify") return "Spotify";
  if (info?.provider === "youtube") return "YouTube";
  return t("recipient.soundtrack");
}

const CROSSFADE_MS = 180;
let audio;
let playButton;
let muteButton;
let statusLabel;
let currentSrc = "";
let activeTrackId = "";
let currentTrackTitle = "";
let activeEmbedInfo = null;
let userVolume = 1;
let musicInitialized = false;
let activeTab = "home";
let shouldPlay = false;
let firstInteractionHandled = false;
let transitionId = 0;
let tracks = defaultTracks;
let playlistConfig = { enabled: true, autoplay: false, defaultTrackId: "", tracks: [] };
let playbackState = "idle"; // idle | loading | playing | paused | error

function emitState(extra = {}) {
  window.dispatchEvent(new CustomEvent("our-world:musicstate", {
    detail: {
      state: playbackState,
      trackId: activeTrackId,
      src: currentSrc,
      muted: Boolean(audio?.muted),
      ...extra,
    },
  }));
}

function setStatus(message, nextState = playbackState) {
  playbackState = nextState;
  if (statusLabel) statusLabel.textContent = message;
  emitState({ message });
}

function updateControls() {
  if (!playButton || !audio) return;

  const isEmbedOnly = Boolean(activeEmbedInfo && !currentSrc);
  playButton.hidden = isEmbedOnly;
  if (muteButton) muteButton.hidden = isEmbedOnly;

  if (statusLabel) {
    if (isEmbedOnly) {
      statusLabel.setAttribute("role", "button");
      statusLabel.setAttribute("tabindex", "0");
      statusLabel.title = `Open ${activeEmbedInfo.provider === "spotify" ? "Spotify" : "YouTube"} player`;
      statusLabel.style.cursor = "pointer";
    } else {
      statusLabel.removeAttribute("role");
      statusLabel.removeAttribute("tabindex");
      statusLabel.removeAttribute("title");
      statusLabel.style.cursor = "";
    }
  }

  const isPlaying = !audio.paused && !audio.ended;
  playButton.textContent = isPlaying ? t("recipient.pause") : t("recipient.play");
  playButton.setAttribute("aria-label", isPlaying ? t("recipient.pause") : t("recipient.play"));

  if (muteButton) {
    muteButton.textContent = audio.muted ? t("recipient.unmute") : t("recipient.mute");
    muteButton.setAttribute("aria-label", audio.muted ? t("recipient.unmute") : t("recipient.mute"));
    muteButton.setAttribute("aria-pressed", String(audio.muted));
  }
  emitState();
}

function fadeVolume(from, to, duration, onComplete) {
  const startedAt = performance.now();
  const localTransition = ++transitionId;

  function step(now) {
    if (localTransition !== transitionId) return;

    const progress = Math.min((now - startedAt) / duration, 1);
    audio.volume = Math.min(1, Math.max(0, from + (to - from) * progress));

    if (progress < 1) {
      requestAnimationFrame(step);
    } else if (onComplete) {
      onComplete();
    }
  }

  requestAnimationFrame(step);
}

async function resolveTrackSource(track) {
  if (!track) return "";
  if (track.mediaId) {
    const blobUrl = await getMediaUrl(track.mediaId);
    if (blobUrl) return blobUrl;
  }
  const src = (track.src || "").trim();
  if (src && parseMediaEmbed(src)) return "";
  return src;
}

function findTrackForRoute(route, fallbackTabId = null) {
  if (playlistConfig?.enabled === false) return null;

  const list = Array.isArray(playlistConfig?.tracks) ? playlistConfig.tracks : [];
  if (list.length) {
    const isDirect = (item) => Boolean(item && (item.mediaId || (item.src && !parseMediaEmbed(item.src))));
    const hasAny = (item) => Boolean(item && (item.src || item.mediaId));

    // Prefer directly playable audio tracks for the header <audio> bar
    const byRouteDirect = list.find((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(route) && isDirect(t));
    if (byRouteDirect) return byRouteDirect;

    if (fallbackTabId) {
      const byParentDirect = list.find((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(fallbackTabId) && isDirect(t));
      if (byParentDirect) return byParentDirect;
    }

    if (playlistConfig.defaultTrackId) {
      const def = list.find((t) => t.id === playlistConfig.defaultTrackId);
      if (def && isDirect(def)) return def;
    }

    const firstDirect = list.find(isDirect);
    if (firstDirect) return firstDirect;

    // Fall back to embed track so header shows its title instead of "Track unavailable"
    const byRoute = list.find((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(route) && hasAny(t));
    if (byRoute) return byRoute;
    if (fallbackTabId) {
      const byParent = list.find((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(fallbackTabId) && hasAny(t));
      if (byParent) return byParent;
    }
    if (playlistConfig.defaultTrackId) {
      const def = list.find((t) => t.id === playlistConfig.defaultTrackId);
      if (def && hasAny(def)) return def;
    }
    const firstValid = list.find(hasAny);
    if (firstValid) return firstValid;
  }

  // Fallback to legacy per-tab track map
  if (tracks[route]?.src) return { id: route, ...tracks[route] };
  if (fallbackTabId && tracks[fallbackTabId]?.src) return { id: fallbackTabId, ...tracks[fallbackTabId] };
  return tracks[route] || (fallbackTabId ? tracks[fallbackTabId] : null);
}

async function startPlayback(trackTitle = "") {
  if (!audio?.src || !currentSrc) return;

  ++transitionId;
  shouldPlay = true;
  if (trackTitle && trackTitle !== t("recipient.music")) {
    currentTrackTitle = trackTitle;
  }
  audio.volume = userVolume;
  try {
    setStatus(t("recipient.loading"), "loading");
    await audio.play();
    setStatus(currentTrackTitle || t("recipient.music"), "playing");
  } catch {
    shouldPlay = false;
    setStatus(t("recipient.selectPlay"), "paused");
  }
  updateControls();
}

function stopForMissingTrack(message = t("recipient.soundtrack"), embedInfo = null) {
  ++transitionId;
  shouldPlay = false;
  currentSrc = "";
  activeTrackId = embedInfo?.trackId || "";
  activeEmbedInfo = embedInfo;
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    audio.volume = 1;
  }
  setStatus(message, "idle");
  updateControls();
}

async function loadAndCrossfade(track, { forcePlay = false } = {}) {
  if (!audio) return;
  if (isEmbedTrack(track)) {
    const info = parseMediaEmbed(track.src);
    stopForMissingTrack(embedLabel(track), { provider: info?.provider || "spotify", trackId: track.id || "" });
    return;
  }
  activeEmbedInfo = null;
  const destinationSrc = await resolveTrackSource(track);
  if (!destinationSrc) {
    stopForMissingTrack();
    return;
  }

  if (currentSrc === destinationSrc) {
    activeTrackId = track.id || activeTrackId;
    if (track.title) currentTrackTitle = track.title;
    if (forcePlay || shouldPlay) await startPlayback(currentTrackTitle || t("recipient.music"));
    else updateControls();
    return;
  }

  const wasPlaying = forcePlay || shouldPlay || !audio.paused;
  activeTrackId = track.id || "";
  currentTrackTitle = track.title || "";

  fadeVolume(audio.volume, 0, CROSSFADE_MS, () => {
    audio.pause();
    audio.src = destinationSrc;
    audio.preload = "none";
    currentSrc = destinationSrc;

    const beginDestination = () => {
      audio.volume = 0;
      if (wasPlaying) {
        shouldPlay = true;
        audio.play().then(() => {
          fadeVolume(0, userVolume, CROSSFADE_MS);
          setStatus(currentTrackTitle || t("recipient.music"), "playing");
          updateControls();
        }).catch(() => {
          shouldPlay = false;
          audio.volume = userVolume;
          setStatus(t("recipient.selectPlay"), "paused");
          updateControls();
        });
      } else {
        audio.volume = userVolume;
        setStatus(currentTrackTitle || t("recipient.music"), "paused");
        updateControls();
      }
    };

    if (wasPlaying) {
      setStatus(t("recipient.loading"), "loading");
      audio.addEventListener("canplay", beginDestination, { once: true });
      audio.load();
    } else {
      beginDestination();
    }
  });
}

export function setMusicTab(tabId, fallbackTabId = null) {
  if (playlistConfig?.enabled === false) {
    stopForMissingTrack(t("recipient.musicPaused"));
    return;
  }
  const list = Array.isArray(playlistConfig?.tracks) ? playlistConfig.tracks : [];
  const hasExplicitAssignment = list.some(
    (t) => (t.src || t.mediaId) && Array.isArray(t.sectionAssignments)
      && (t.sectionAssignments.includes(tabId) || (fallbackTabId && t.sectionAssignments.includes(fallbackTabId)))
  );
  // If user is already playing/paused on a valid playlist track and the destination has no explicit override, keep playing seamlessly.
  if (!hasExplicitAssignment && currentSrc && activeTrackId && list.some((t) => t.id === activeTrackId && (t.src || t.mediaId))) {
    activeTab = tabId || fallbackTabId || activeTab;
    return;
  }
  const candidate = findTrackForRoute(tabId, fallbackTabId);
  if (!candidate) return;
  activeTab = tabId || fallbackTabId || activeTab;
  loadAndCrossfade(candidate);
}

export function setPlaylistConfig(nextPlaylist, nextTracks = tracks) {
  playlistConfig = nextPlaylist || playlistConfig;
  tracks = nextTracks || tracks;
  if (playlistConfig?.enabled === false) {
    stopForMissingTrack(t("recipient.musicDisabled"));
    return;
  }
  const current = findTrackForRoute(activeTab);
  if (current && isEmbedTrack(current)) {
    const info = parseMediaEmbed(current.src);
    stopForMissingTrack(embedLabel(current), { provider: info?.provider || "spotify", trackId: current.id || "" });
  } else if (activeEmbedInfo) {
    activeEmbedInfo = null;
    updateControls();
  }
}

export async function previewTrack(track) {
  if (!audio || !track) return;
  if (isEmbedTrack(track)) {
    const info = parseMediaEmbed(track.src);
    stopForMissingTrack(embedLabel(track), { provider: info?.provider || "spotify", trackId: track.id || "" });
    return;
  }
  activeEmbedInfo = null;
  const resolved = await resolveTrackSource(track);
  if (!resolved) {
    setStatus(t("recipient.noAudioSource"), "error");
    return;
  }
  if (currentSrc === resolved && !audio.paused) {
    ++transitionId;
    shouldPlay = false;
    audio.pause();
    audio.volume = userVolume;
    setStatus(t("recipient.paused"), "paused");
    updateControls();
    return;
  }
  await loadAndCrossfade(track, { forcePlay: true });
}

export function stopPreview() {
  if (!audio) return;
  shouldPlay = false;
  audio.pause();
  audio.volume = 1;
  setStatus(t("recipient.paused"), "paused");
  updateControls();
}

export function pauseMusicForEmbed() {
  if (!audio) return;
  ++transitionId;
  shouldPlay = false;
  audio.pause();
  audio.volume = userVolume;
  setStatus(t("recipient.paused"), "paused");
  updateControls();
}

export function getPlaybackState() {
  return {
    state: playbackState,
    trackId: activeTrackId,
    isPlaying: Boolean(audio && !audio.paused && !audio.ended),
    muted: Boolean(audio?.muted),
    volume: audio ? audio.volume : 1,
    currentTime: audio ? audio.currentTime : 0,
    duration: audio && Number.isFinite(audio.duration) ? audio.duration : 0,
  };
}

let preDuckPaused = false;
let preDuckVolume = 1;

export function duckMusic() {
  if (!audio) return;
  preDuckPaused = audio.paused;
  preDuckVolume = audio.volume;
  if (!audio.paused) {
    fadeVolume(audio.volume, 0, 180, () => {
      audio.pause();
    });
  }
}

export function restoreMusic() {
  if (!audio) return;
  if (!preDuckPaused) {
    audio.play().then(() => {
      fadeVolume(audio.volume, preDuckVolume || 1, 220);
    }).catch(() => {});
  }
}

export function setVolume(value) {
  if (!audio) return;
  const clamped = Math.min(1, Math.max(0, Number(value)));
  userVolume = Number.isFinite(clamped) ? clamped : 1;
  audio.volume = userVolume;
  emitState({ volume: audio.volume });
}

export function seekTo(seconds) {
  if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
  audio.currentTime = Math.min(audio.duration, Math.max(0, Number(seconds) || 0));
}

export const MAX_TRACKS_PER_PAGE = 5;

export function getTracksForPage(route, fallbackTabId = null) {
  const list = (playlistConfig?.tracks || []).filter((t) => t.src || t.mediaId);
  if (!list.length) return [];
  const exact = list.filter((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(route));
  if (exact.length) return exact.slice(0, MAX_TRACKS_PER_PAGE);
  if (fallbackTabId) {
    const parent = list.filter((t) => Array.isArray(t.sectionAssignments) && t.sectionAssignments.includes(fallbackTabId));
    if (parent.length) return parent.slice(0, MAX_TRACKS_PER_PAGE);
  }
  return list.slice(0, MAX_TRACKS_PER_PAGE);
}

export async function playNext() {
  const list = getTracksForPage(activeTab);
  if (!list.length) return;
  const idx = list.findIndex((t) => t.id === activeTrackId);
  const next = list[(idx + 1) % list.length];
  await loadAndCrossfade(next, { forcePlay: true });
}

export async function playPrev() {
  const list = getTracksForPage(activeTab);
  if (!list.length) return;
  const idx = list.findIndex((t) => t.id === activeTrackId);
  const prev = list[(idx - 1 + list.length) % list.length];
  await loadAndCrossfade(prev, { forcePlay: true });
}

export async function startMusic() {
  const track = findTrackForRoute(activeTab);
  if (!track) {
    setStatus(t("recipient.noSongsYet"), "idle");
    return;
  }
  shouldPlay = true;
  await loadAndCrossfade(track, { forcePlay: true });
}

export function initMusic(trackConfig = defaultTracks, initialPlaylist = null) {
  tracks = trackConfig;
  if (initialPlaylist) playlistConfig = initialPlaylist;

  audio = document.querySelector("#world-audio") || document.createElement("audio");
  if (!audio.id) {
    audio.id = "world-audio";
    audio.preload = "none";
    document.body.append(audio);
  }

  playButton = document.querySelector("#music-play");
  muteButton = document.querySelector("#music-mute");
  statusLabel = document.querySelector("#music-status");

  if (musicInitialized) return;
  musicInitialized = true;

  audio.addEventListener("error", () => {
    if (currentSrc) {
      stopForMissingTrack(t("recipient.trackUnavailable"));
      playbackState = "error";
      emitState({ message: t("recipient.trackUnavailable") });
    }
  });
  audio.addEventListener("ended", () => {
    shouldPlay = false;
    setStatus(t("recipient.ended"), "paused");
    updateControls();
  });
  audio.addEventListener("play", () => {
    playbackState = "playing";
    updateControls();
  });
  audio.addEventListener("pause", () => {
    if (playbackState === "playing") playbackState = "paused";
    updateControls();
  });
  audio.addEventListener("timeupdate", () => {
    emitState({
      currentTime: audio.currentTime,
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
    });
  });

  playButton?.addEventListener("click", () => {
    if (audio.paused || audio.ended) {
      if (currentSrc) {
        startPlayback(currentTrackTitle || t("recipient.music"));
      } else {
        const track = findTrackForRoute(activeTab);
        if (track) loadAndCrossfade(track, { forcePlay: true });
        else setStatus(t("recipient.noTrackConfigured"), "idle");
      }
    } else {
      ++transitionId;
      shouldPlay = false;
      audio.pause();
      audio.volume = userVolume;
      setStatus(t("recipient.paused"), "paused");
      updateControls();
    }
  });

  muteButton?.addEventListener("click", () => {
    audio.muted = !audio.muted;
    updateControls();
  });

  const openEmbeddedPlayer = () => {
    if (!activeEmbedInfo) return;
    const target = document.querySelector(".olw-embed");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const musicTabBtn = document.querySelector('.tab-link[href="#music"], [data-tab="music"]');
    musicTabBtn?.click?.();
  };
  statusLabel?.addEventListener("click", openEmbeddedPlayer);
  statusLabel?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openEmbeddedPlayer();
    }
  });

  const handleFirstInteraction = (event) => {
    if (firstInteractionHandled) return;
    firstInteractionHandled = true;
    if (event.target?.closest?.(".olw-embed")) {
      pauseMusicForEmbed();
      return;
    }
    if (!playlistConfig?.autoplay) return;
    const track = findTrackForRoute(activeTab);
    if (track) {
      shouldPlay = true;
      loadAndCrossfade(track, { forcePlay: true });
    }
  };

  document.addEventListener("pointerdown", handleFirstInteraction, { once: true });
  document.addEventListener("keydown", handleFirstInteraction, { once: true });

  window.addEventListener("our-world:tabchange", (event) => {
    const route = event.detail?.route || event.detail?.tab || "home";
    const parentTab = event.detail?.tab || "home";
    setMusicTab(route, parentTab);
  });

  const initialHash = window.location.hash.slice(1);
  activeTab = initialHash || "home";
  setStatus(t("recipient.music"), "idle");
  updateControls();
}
