/**
 * Source-aware playback capability adapter.
 * Honestly reports what our custom turntable/top-bar controls can do for each audio source
 * without pretending to control cross-origin Spotify/YouTube iframes.
 */
import { parseMediaEmbed } from "./embeds.js";

export function getSourceCapabilities(track) {
  if (!track) {
    return {
      kind: "none",
      provider: null,
      canPlayPause: false,
      canMute: false,
      canSeek: false,
      canSpinVinyl: false,
      usesNativeEmbed: false,
    };
  }

  if (track.isBuiltInDefault) {
    return {
      kind: "builtin_default",
      provider: "local",
      canPlayPause: true,
      canMute: true,
      canSeek: true,
      canSpinVinyl: true,
      usesNativeEmbed: false,
    };
  }

  if (track.mediaId) {
    return {
      kind: "uploaded_audio",
      provider: "local",
      canPlayPause: true,
      canMute: true,
      canSeek: true,
      canSpinVinyl: true,
      usesNativeEmbed: false,
    };
  }

  const src = String(track.src || "").trim();
  if (!src) {
    return {
      kind: "none",
      provider: null,
      canPlayPause: false,
      canMute: false,
      canSeek: false,
      canSpinVinyl: false,
      usesNativeEmbed: false,
    };
  }

  const embed = parseMediaEmbed(src);
  if (embed?.provider === "spotify" || embed?.provider === "youtube") {
    return {
      kind: embed.provider,
      provider: embed.provider,
      canPlayPause: false,
      canMute: false,
      canSeek: false,
      canSpinVinyl: false,
      usesNativeEmbed: true,
      embedUrl: embed.embedUrl || "",
    };
  }

  return {
    kind: "direct_url",
    provider: "direct",
    canPlayPause: true,
    canMute: true,
    canSeek: true,
    canSpinVinyl: true,
    usesNativeEmbed: false,
  };
}
