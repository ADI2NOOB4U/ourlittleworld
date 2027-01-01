import { tracks as defaultTracks } from "../data/tracks.js";
import { getMediaUrl } from "./storage.js";
import { parseMediaEmbed } from "./embeds.js";
import { getSourceCapabilities } from "./playback-adapter.js";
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
  const isEmbedOnly = Boolean(activeEmbedInfo && !currentSrc);
  const capabilities = isEmbedOnly
    ? {
        kind: activeEmbedInfo.provider || "embed",
        provider: activeEmbedInfo.provider || null,
        canPlayPause: false,
        canMute: false,
        canSeek: false,
        canSpinVinyl: false,
        usesNativeEmbed: true,
      }
    : getSourceCapabilities(currentSrc ? { id: activeTrackId, src: currentSrc, isBuiltInDefault: activeTrackId === BUILTIN_DEFAULT_TRACK_ID } : null);
  window.dispatchEvent(new CustomEvent("our-world:musicstate", {
    detail: {
      state: playbackState,
      trackId: activeTrackId,
      src: currentSrc,
      muted: Boolean(audio?.muted),
      isEmbedOnly,
      capabilities,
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
  const controlWrap = playButton.closest?.(".music-control");
  if (controlWrap) controlWrap.classList.toggle("is-embed-only", isEmbedOnly);

  if (statusLabel) {
    if (isEmbedOnly) {
      const providerName = activeEmbedInfo.provider === "spotify" ? "Spotify" : "YouTube";
      statusLabel.textContent = providerName;
      statusLabel.setAttribute("role", "button");
      statusLabel.setAttribute("tabindex", "0");
      statusLabel.title = `Open ${providerName} player`;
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

const BUILTIN_DEFAULT_TRACK_ID = "__olw-default-entry__";
let builtinDefaultAudioUrl = "";
let userPausedExplicitly = false;
let pendingTrackId = "";
let crossfadeSeq = 0;
const prewarmedUrls = new Map();

function trackCacheKey(track) {
  if (!track || track.isBuiltInDefault) return "";
  return `${track.id || ""}|${track.mediaId || ""}|${track.src || ""}`;
}

function getBuiltinDefaultAudioUrl() {
  if (builtinDefaultAudioUrl) return builtinDefaultAudioUrl;
  if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return "";
  }
  const sampleRate = 22050;
  const barSec = 3.2;
  const bars = [
    { bass: 174.61, notes: [261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 392.0, 329.63] },
    { bass: 164.81, notes: [246.94, 293.66, 392.0, 493.88, 392.0, 293.66, 329.63, 293.66] },
    { bass: 220.0, notes: [329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 440.0, 329.63] },
    { bass: 196.0, notes: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66] },
  ];
  const durationSec = bars.length * barSec;
  const totalSamples = Math.round(sampleRate * durationSec);
  const mix = new Float32Array(totalSamples);

  const addTone = (startSec, freq, durSec, amp, decay) => {
    const startSample = Math.floor(startSec * sampleRate);
    const lenSamples = Math.floor(durSec * sampleRate);
    const attackSamples = Math.max(1, Math.floor(0.028 * sampleRate));
    for (let i = 0; i < lenSamples; i += 1) {
      const tSec = i / sampleRate;
      const attack = i < attackSamples ? i / attackSamples : 1;
      const env = attack * Math.exp(-tSec * decay) * (1 - i / lenSamples);
      const omega = 2 * Math.PI * freq * tSec;
      const tone = Math.sin(omega) + 0.16 * Math.sin(omega * 2) * Math.exp(-tSec * 2.5);
      mix[(startSample + i) % totalSamples] += tone * amp * env;
    }
  };

  bars.forEach((bar, barIdx) => {
    const barStart = barIdx * barSec;
    addTone(barStart, bar.bass, 3.1, 0.24, 0.85);
    bar.notes.forEach((freq, stepIdx) => {
      addTone(barStart + stepIdx * 0.4, freq, 2.2, 0.2, 1.85);
    });
  });

  let peak = 0;
  for (let i = 0; i < totalSamples; i += 1) {
    const abs = Math.abs(mix[i]);
    if (abs > peak) peak = abs;
  }
  const gain = peak > 0 ? 0.24 / peak : 1;

  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, totalSamples * 2, true);
  for (let i = 0; i < totalSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, mix[i] * gain));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  builtinDefaultAudioUrl = URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
  return builtinDefaultAudioUrl;
}

function getBuiltinDefaultTrack() {
  return {
    id: BUILTIN_DEFAULT_TRACK_ID,
    title: t("recipient.soundtrack"),
    src: "",
    isBuiltInDefault: true,
  };
}

function hasTrackSource(track) {
  return Boolean(track && (track.isBuiltInDefault || track.mediaId || (track.src && String(track.src).trim())));
}

function findPlayableTrackForRoute(route, fallbackTabId = null) {
  if (playlistConfig?.enabled === false) return null;
  const raw = findTrackForRoute(route, fallbackTabId);
  const base = hasTrackSource(raw) ? raw : null;
  if (route === "entry") {
    if (base && !isEmbedTrack(base)) return base;
    return getBuiltinDefaultTrack();
  }
  if (base) return base;
  if (activeTrackId === BUILTIN_DEFAULT_TRACK_ID && (shouldPlay || (audio && !audio.paused && !audio.ended))) {
    return getBuiltinDefaultTrack();
  }
  return null;
}

function stopForMissingTrack(message = t("recipient.soundtrack"), embedInfo = null) {
  ++transitionId;
  ++crossfadeSeq;
  pendingTrackId = "";
  shouldPlay = false;
  currentSrc = "";
  activeTrackId = embedInfo?.trackId || "";
  activeEmbedInfo = embedInfo;
  if (audio) {
    audio.pause();
    audio.loop = false;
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
  const cacheKey = trackCacheKey(track);
  let destinationSrc = "";
  if (track?.isBuiltInDefault) {
    destinationSrc = getBuiltinDefaultAudioUrl();
  } else if (cacheKey && prewarmedUrls.has(cacheKey)) {
    destinationSrc = prewarmedUrls.get(cacheKey);
  } else {
    const resolvedSeq = crossfadeSeq;
    destinationSrc = await resolveTrackSource(track);
    if (resolvedSeq !== crossfadeSeq) return;
    if (cacheKey && destinationSrc) prewarmedUrls.set(cacheKey, destinationSrc);
  }
  if (!destinationSrc) {
    stopForMissingTrack();
    return;
  }

  const useLoop = Boolean(track?.isBuiltInDefault);
  if (currentSrc === destinationSrc) {
    activeTrackId = track.id || activeTrackId;
    audio.loop = useLoop;
    if (track.title) currentTrackTitle = track.title;
    if (forcePlay || shouldPlay) {
      if (!audio.paused && !audio.ended) {
        userPausedExplicitly = false;
        setStatus(currentTrackTitle || t("recipient.music"), "playing");
        updateControls();
      } else {
        await startPlayback(currentTrackTitle || t("recipient.music"));
      }
    } else {
      updateControls();
    }
    return;
  }

  const mySeq = ++crossfadeSeq;
  const isCurrentlyPlaying = Boolean(currentSrc && !audio.paused && !audio.ended);
  const wasPlaying = forcePlay || shouldPlay || isCurrentlyPlaying;
  pendingTrackId = track.id || "";
  activeTrackId = track.id || "";
  currentTrackTitle = track.title || "";
  let destinationApplied = false;

  const applyDestination = () => {
    if (destinationApplied || mySeq !== crossfadeSeq) return;
    destinationApplied = true;
    pendingTrackId = "";
    audio.pause();
    audio.loop = useLoop;
    audio.src = destinationSrc;
    audio.preload = wasPlaying ? "auto" : "none";
    currentSrc = destinationSrc;

    const beginDestination = () => {
      if (mySeq !== crossfadeSeq) return;
      if (wasPlaying) {
        shouldPlay = true;
        audio.volume = isCurrentlyPlaying ? 0 : userVolume;
        audio.play().then(() => {
          if (mySeq !== crossfadeSeq) return;
          userPausedExplicitly = false;
          if (isCurrentlyPlaying) {
            fadeVolume(0, userVolume, CROSSFADE_MS);
          } else {
            audio.volume = userVolume;
          }
          setStatus(currentTrackTitle || t("recipient.music"), "playing");
          updateControls();
        }).catch(() => {
          if (mySeq !== crossfadeSeq) return;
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
      if (!isCurrentlyPlaying || useLoop) {
        beginDestination();
      } else {
        audio.addEventListener("canplay", beginDestination, { once: true });
        audio.load();
      }
    } else {
      beginDestination();
    }
  };

  if (isCurrentlyPlaying && audio.volume > 0.02) {
    fadeVolume(audio.volume, 0, CROSSFADE_MS, applyDestination);
    setTimeout(applyDestination, CROSSFADE_MS + 80);
  } else {
    applyDestination();
  }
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
  const candidate = findPlayableTrackForRoute(tabId, fallbackTabId);
  if (!candidate) return;
  const nextTab = tabId || fallbackTabId || activeTab;
  if (pendingTrackId && candidate.id && pendingTrackId === candidate.id && activeTab === nextTab) {
    return;
  }
  activeTab = nextTab;
  if (candidate.isBuiltInDefault && currentSrc && activeTrackId === BUILTIN_DEFAULT_TRACK_ID && audio && !audio.paused && !audio.ended) {
    updateControls();
    return;
  }
  loadAndCrossfade(candidate);
}

export function togglePlayPause({ allowDefaultFallback = false } = {}) {
  if (!audio) return;
  if (activeEmbedInfo && !currentSrc) {
    const target = document.querySelector(".olw-embed");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    window.location.hash = "#music";
    return;
  }
  if (audio.paused || audio.ended) {
    userPausedExplicitly = false;
    if (currentSrc) {
      startPlayback(currentTrackTitle || t("recipient.music"));
    } else {
      let track = findPlayableTrackForRoute(activeTab, activeTab === "entry" ? "home" : null);
      if (!track && allowDefaultFallback) track = getBuiltinDefaultTrack();
      if (track) loadAndCrossfade(track, { forcePlay: true });
      else setStatus(t("recipient.noTrackConfigured"), "idle");
    }
  } else {
    ++transitionId;
    ++crossfadeSeq;
    pendingTrackId = "";
    userPausedExplicitly = true;
    shouldPlay = false;
    audio.pause();
    audio.volume = userVolume;
    setStatus(t("recipient.paused"), "paused");
    updateControls();
  }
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
  } else if (current && !currentSrc) {
    loadAndCrossfade(current);
  } else if (!current && currentSrc && activeTrackId !== BUILTIN_DEFAULT_TRACK_ID) {
    stopForMissingTrack();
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
  ++crossfadeSeq;
  pendingTrackId = "";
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
    manuallyPaused: userPausedExplicitly,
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

export const MAX_TRACKS_PER_WEBSITE = 10;
export const MAX_TRACKS_PER_PAGE = 10;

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
  userPausedExplicitly = false;
  const idx = list.findIndex((t) => t.id === activeTrackId);
  const next = list[(idx + 1) % list.length];
  await loadAndCrossfade(next, { forcePlay: true });
}

export async function playPrev() {
  const list = getTracksForPage(activeTab);
  if (!list.length) return;
  userPausedExplicitly = false;
  const idx = list.findIndex((t) => t.id === activeTrackId);
  const prev = list[(idx - 1 + list.length) % list.length];
  await loadAndCrossfade(prev, { forcePlay: true });
}

export async function preloadMusicForRoute(route = activeTab, fallbackTabId = null) {
  if (playlistConfig?.enabled === false) return;
  const track = findPlayableTrackForRoute(route || activeTab, fallbackTabId);
  if (!track) return;
  if (track.isBuiltInDefault) {
    getBuiltinDefaultAudioUrl();
    return;
  }
  const key = trackCacheKey(track);
  if (!key || prewarmedUrls.has(key)) return;
  const src = await resolveTrackSource(track);
  if (src) prewarmedUrls.set(key, src);
}

export async function startMusic(route = activeTab, fallbackTabId = null) {
  if (playlistConfig?.enabled === false) {
    stopForMissingTrack(t("recipient.musicDisabled"));
    return;
  }
  activeTab = route || fallbackTabId || activeTab;
  const track = findPlayableTrackForRoute(activeTab, fallbackTabId);
  if (!track) {
    setStatus(t("recipient.noSongsYet"), "idle");
    return;
  }
  userPausedExplicitly = false;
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

  playButton?.addEventListener("click", () => togglePlayPause());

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
    if (!playlistConfig?.autoplay || userPausedExplicitly || shouldPlay || (audio && !audio.paused && !audio.ended)) return;
    const track = findPlayableTrackForRoute(activeTab);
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
