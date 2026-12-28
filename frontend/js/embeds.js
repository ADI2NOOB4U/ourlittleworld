/**
 * Safe YouTube & Spotify embed URL parser and responsive renderer.
 * Strictly validates URL hostnames and IDs to prevent HTML/JS injection.
 */

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_LIST_RE = /^[a-zA-Z0-9_-]{10,64}$/;
const SPOTIFY_ID_RE = /^[a-zA-Z0-9]{16,32}$/;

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
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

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
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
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

  // Spotify track / album / playlist
  if (host === "open.spotify.com") {
    const match = parsed.pathname.match(/^\/(?:embed\/)?(track|album|playlist)\/([a-zA-Z0-9]{16,32})(?:\/|$)/);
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

export function renderMediaEmbed(container, rawUrl, { title = "Embedded media player" } = {}) {
  if (!container || typeof document === "undefined") return false;
  const info = parseMediaEmbed(rawUrl);
  container.replaceChildren();
  if (!info) return false;

  const wrap = document.createElement("div");
  wrap.className = `olw-embed olw-embed-${info.provider}`;
  wrap.style.cssText = info.provider === "youtube"
    ? "position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;"
    : "width:100%;border-radius:12px;overflow:hidden;";

  const iframe = document.createElement("iframe");
  iframe.src = info.embedUrl;
  iframe.title = title;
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
  fallback.style.cssText = "margin:0.4rem 0 0;font-size:0.85rem;opacity:0.8;";
  const link = document.createElement("a");
  link.href = info.fallbackUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = info.provider === "spotify" ? "Open on Spotify ↗" : "Open on YouTube ↗";
  fallback.append("Player unavailable? ", link);

  wrap.append(iframe);
  container.append(wrap, fallback);
  return true;
}
