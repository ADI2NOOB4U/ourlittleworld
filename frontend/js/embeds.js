/**
 * Safe YouTube & Spotify embed URL parser and responsive renderer.
 * Strictly validates URL hostnames and IDs to prevent HTML/JS injection.
 */
import { t } from "./i18n.js";

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_LIST_RE = /^[a-zA-Z0-9_-]{10,64}$/;
const SPOTIFY_ID_RE = /^[a-zA-Z0-9]{16,32}$/;
const DIRECT_AUDIO_PATH_RE = /\.(?:aac|m4a|mp3|ogg|wav|webm)$/i;

function normalizedHost(hostname) {
  return hostname.toLowerCase().replace(/^www\./, "");
}

export function isDirectAudioUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    return parsed.protocol === "https:" && DIRECT_AUDIO_PATH_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function getMediaEmbedErrorKey(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    if (parsed.protocol === "https:" && normalizedHost(parsed.hostname) === "spotify.link") {
      return "embedShortSpotifyLink";
    }
  } catch {
    // The general unsupported-link message covers malformed input.
  }
  if (isDirectAudioUrl(rawUrl)) return "embedDirectAudio";
  return "embedUnsupported";
}

export function parseMediaEmbed(rawUrl) {
  const input = String(rawUrl || "").trim();
  if (!input) return null;
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = normalizedHost(parsed.hostname);

  // YouTube short link: youtu.be/<id>
  if (host === "youtu.be") {
    const id = parsed.pathname.slice(1).split("/")[0];
    if (YOUTUBE_ID_RE.test(id)) {
      return {
        provider: "youtube",
        kind: "video",
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
        fallbackUrl: `https://www.youtube.com/watch?v=${id}`,
      };
    }
    return null;
  }

  // YouTube watch / playlist / shorts / embed
  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    const v = parsed.searchParams.get("v");
    const list = parsed.searchParams.get("list");
    if (parsed.pathname === "/playlist" && list && YOUTUBE_LIST_RE.test(list)) {
      return {
        provider: "youtube",
        kind: "playlist",
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}`,
        fallbackUrl: `https://www.youtube.com/playlist?list=${encodeURIComponent(list)}`,
      };
    }
    if (v && YOUTUBE_ID_RE.test(v)) {
      return {
        provider: "youtube",
        kind: "video",
        embedUrl: `https://www.youtube-nocookie.com/embed/${v}`,
        fallbackUrl: `https://www.youtube.com/watch?v=${v}`,
      };
    }
    const shortsMatch = parsed.pathname.match(/^\/(?:shorts|embed)\/([a-zA-Z0-9_-]{11})(?:\/|$)/);
    if (shortsMatch) {
      const id = shortsMatch[1];
      return {
        provider: "youtube",
        kind: "video",
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
        fallbackUrl: `https://www.youtube.com/watch?v=${id}`,
      };
    }
    return null;
  }

  // Spotify track / album / playlist / episode
  if (host === "open.spotify.com") {
    const path = parsed.pathname.replace(/^\/intl-[a-z]{2}(?=\/)/i, "");
    const match = path.match(/^\/(?:embed\/)?(track|album|playlist|episode)\/([a-zA-Z0-9]{16,32})(?:\/|$)/);
    if (match && SPOTIFY_ID_RE.test(match[2])) {
      const [, kind, id] = match;
      return {
        provider: "spotify",
        kind,
        embedUrl: `https://open.spotify.com/embed/${kind}/${id}`,
        fallbackUrl: `https://open.spotify.com/${kind}/${id}`,
      };
    }
    return null;
  }

  return null;
}

function isElementHidden(element) {
  let current = element;
  while (current && current !== document.body) {
    if (current.hidden) return true;
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden") return true;
    current = current.parentElement;
  }
  return false;
}

export function syncEmbedPlayback() {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  document.querySelectorAll(".olw-embed iframe").forEach((iframe) => {
    if (isElementHidden(iframe)) {
      if (!iframe.dataset.pausedSrc && iframe.src && iframe.src !== "about:blank") {
        iframe.dataset.pausedSrc = iframe.src;
        iframe.src = "about:blank";
      }
    } else if (iframe.dataset.pausedSrc) {
      iframe.src = iframe.dataset.pausedSrc;
      delete iframe.dataset.pausedSrc;
    }
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("our-world:tabchange", syncEmbedPlayback);
}

export function renderMediaEmbed(container, rawUrl, { title = "", onInteract = null } = {}) {
  if (!container || typeof document === "undefined") return false;
  const info = parseMediaEmbed(rawUrl);
  container.replaceChildren();
  if (!info) {
    const messageKey = getMediaEmbedErrorKey(rawUrl);
    const isDirectAudio = messageKey === "embedDirectAudio";
    const error = document.createElement("p");
    error.className = isDirectAudio ? "olw-embed-info" : "olw-embed-error";
    error.style.cssText = "margin:0.5rem 0;color:var(--text-primary);font-size:0.875rem;";
    error.setAttribute("role", isDirectAudio ? "status" : "alert");
    error.textContent = t(`recipient.${messageKey}`);
    container.append(error);
    return false;
  }

  const wrap = document.createElement("div");
  wrap.className = `olw-embed olw-embed-${info.provider}`;
  wrap.addEventListener("pointerdown", () => onInteract?.(), { capture: true });
  wrap.addEventListener("focusin", () => onInteract?.());
  wrap.style.cssText = info.provider === "youtube"
    ? "position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;"
    : "width:100%;border-radius:12px;overflow:hidden;";

  const iframe = document.createElement("iframe");
  iframe.src = info.embedUrl;
  iframe.title = title || t("recipient.embedTitle");
  iframe.loading = "lazy";
  iframe.allowFullscreen = info.provider === "youtube";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
  iframe.setAttribute(
    "allow",
    info.provider === "spotify"
      ? "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      : "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
  );
  iframe.style.cssText = info.provider === "youtube"
    ? "width:100%;height:100%;border:0;"
    : `width:100%;height:${info.kind === "track" ? "152px" : "352px"};border:0;`;

  const fallback = document.createElement("p");
  fallback.className = "olw-embed-fallback";
  fallback.style.cssText = "margin:0.4rem 0 0;font-size:0.85rem;opacity:0.8;";
  const link = document.createElement("a");
  link.href = info.fallbackUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = t(info.provider === "spotify" ? "recipient.embedOpenSpotify" : "recipient.embedOpenYouTube");
  fallback.append(document.createTextNode(`${t("recipient.embedUnavailable")} `), link);

  wrap.append(iframe);
  container.append(wrap, fallback);
  return true;
}
