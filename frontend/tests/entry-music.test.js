import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");

function createMockAudioEnvironment() {
  const listeners = new Map();
  const createdUrls = [];
  let audioEl = null;

  const makeMockEl = (tag) => {
    const elListeners = new Map();
    const el = {
      tagName: String(tag || "div").toUpperCase(),
      id: tag === "audio" ? "world-audio" : "",
      src: "",
      preload: "none",
      loop: false,
      paused: true,
      ended: false,
      muted: false,
      volume: 1,
      currentTime: 0,
      duration: 12.8,
      textContent: "",
      hidden: false,
      style: {},
      closest() { return null; },
      classList: {
        _set: new Set(),
        toggle(cls, force) {
          if (force === undefined) {
            if (this._set.has(cls)) this._set.delete(cls);
            else this._set.add(cls);
          } else if (force) this._set.add(cls);
          else this._set.delete(cls);
        },
        contains(cls) { return this._set.has(cls); },
      },
      attributes: new Map(),
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      removeAttribute(k) {
        this.attributes.delete(k);
        if (k === "src") this.src = "";
      },
      addEventListener(type, fn) {
        if (!elListeners.has(type)) elListeners.set(type, []);
        elListeners.get(type).push(fn);
      },
      dispatchEvent(evt) {
        const list = elListeners.get(evt.type) || [];
        list.forEach((fn) => fn(evt));
      },
      load() {},
      playCalls: [],
      play() {
        this.playCalls.push(this.src);
        this.paused = false;
        this.ended = false;
        this.dispatchEvent({ type: "play" });
        return Promise.resolve();
      },
      pause() {
        this.paused = true;
        this.dispatchEvent({ type: "pause" });
      },
    };
    return el;
  };

  audioEl = makeMockEl("audio");
  const playBtn = makeMockEl("button");
  const muteBtn = makeMockEl("button");
  const statusEl = makeMockEl("span");
  const dispatchedWindowEvents = [];

  globalThis.window = {
    location: { hash: "#home", search: "" },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(evt) {
      dispatchedWindowEvents.push(evt);
    },
  };
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  };
  globalThis.document = {
    body: { append() {} },
    querySelector(sel) {
      if (sel === "#world-audio") return audioEl;
      if (sel === "#music-play") return playBtn;
      if (sel === "#music-mute") return muteBtn;
      if (sel === "#music-status") return statusEl;
      return null;
    },
    createElement: (tag) => makeMockEl(tag),
    addEventListener() {},
  };

  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  const origRaf = globalThis.requestAnimationFrame;
  const origCancelRaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  URL.createObjectURL = (blob) => {
    const fakeUrl = `blob:test-music-${createdUrls.length + 1}`;
    createdUrls.push({ url: fakeUrl, blob });
    return fakeUrl;
  };
  URL.revokeObjectURL = () => {};

  return {
    audioEl,
    playBtn,
    muteBtn,
    statusEl,
    createdUrls,
    dispatchedWindowEvents,
    restore() {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
      globalThis.requestAnimationFrame = origRaf;
      globalThis.cancelAnimationFrame = origCancelRaf;
      delete globalThis.window;
      delete globalThis.document;
      delete globalThis.CustomEvent;
    },
  };
}

test("entry default music plays valid WAV on empty/locked playlist and respects custom defaults", async () => {
  const env = createMockAudioEnvironment();
  try {
    const music = await import(`../js/music.js?test=${Date.now()}`);

    music.initMusic({ entry: { title: "Entry", src: "" }, home: { title: "Home", src: "" } }, {
      enabled: true,
      autoplay: false,
      defaultTrackId: "",
      tracks: [],
    });

    await music.startMusic("entry", "home");
    assert.equal(
      env.audioEl.paused,
      false,
      `Expected playing state: ${JSON.stringify({
        src: env.audioEl.src,
        loop: env.audioEl.loop,
        status: env.statusEl.textContent,
        playCalls: env.audioEl.playCalls,
        state: music.getPlaybackState(),
        urls: env.createdUrls.map((u) => u.url),
      })}`,
    );
    assert.equal(env.audioEl.loop, true);
    assert.ok(env.audioEl.src.startsWith("blob:test-music-"));
    assert.equal(music.getPlaybackState().trackId, "__olw-default-entry__");
    assert.equal(music.getPlaybackState().isPlaying, true);

    // Generated blob must be a valid RIFF/WAVE PCM header with non-zero audio data
    assert.equal(env.createdUrls.length, 1);
    const wavBytes = new Uint8Array(await env.createdUrls[0].blob.arrayBuffer());
    assert.equal(String.fromCharCode(...wavBytes.slice(0, 4)), "RIFF");
    assert.equal(String.fromCharCode(...wavBytes.slice(8, 12)), "WAVE");
    assert.ok(wavBytes.length > 44000);

    // When custom direct default track exists, startMusic picks it over built-in default
    music.setPlaylistConfig({
      enabled: true,
      autoplay: false,
      defaultTrackId: "tr-default",
      tracks: [
        { id: "tr-other", title: "Other Song", src: "https://cdn.example.com/other.mp3", sectionAssignments: ["memories"] },
        { id: "tr-default", title: "Our Song", src: "https://cdn.example.com/default.mp3", sectionAssignments: [] },
      ],
    });
    env.audioEl.pause();
    await music.startMusic("entry", "home");
    assert.equal(env.audioEl.src, "https://cdn.example.com/default.mp3");
    assert.equal(env.audioEl.loop, false);
    assert.equal(env.audioEl.paused, false);

    // Embed-only playlist falls back to built-in ambient audio on entry, then shows Spotify on home
    music.setPlaylistConfig({
      enabled: true,
      autoplay: false,
      defaultTrackId: "tr-sp",
      tracks: [
        { id: "tr-sp", title: "Never Gonna Give You Up", src: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC", sectionAssignments: [] },
      ],
    });
    env.audioEl.pause();
    await music.startMusic("entry", "home");
    assert.equal(music.getPlaybackState().trackId, "__olw-default-entry__");
    assert.equal(env.audioEl.loop, true);
    assert.equal(env.audioEl.paused, false);

    music.setMusicTab("home");
    assert.equal(env.audioEl.paused, true);
    assert.equal(env.audioEl.loop, false);

    // Disabled music never starts on entry
    music.setPlaylistConfig({ enabled: false, autoplay: false, defaultTrackId: "", tracks: [] });
    await music.startMusic("entry", "home");
    assert.equal(env.audioEl.paused, true);

    // Live crossfade from playing built-in entry track -> unlocked website track completes without dropping destination
    music.setPlaylistConfig({ enabled: true, autoplay: false, defaultTrackId: "", tracks: [] });
    await music.startMusic("entry", "home");
    assert.equal(env.audioEl.paused, false);
    assert.equal(music.getPlaybackState().trackId, "__olw-default-entry__");
    music.setPlaylistConfig({
      enabled: true,
      autoplay: false,
      defaultTrackId: "tr-unlocked",
      tracks: [{ id: "tr-unlocked", title: "Unlocked", src: "https://cdn.example.com/unlocked.mp3", sectionAssignments: ["home"] }],
    });
    music.setMusicTab("home");
    await new Promise((r) => setTimeout(r, 700));
    env.audioEl.dispatchEvent({ type: "canplay" });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(env.audioEl.src, "https://cdn.example.com/unlocked.mp3");
    assert.equal(env.audioEl.loop, false);
    assert.equal(env.audioEl.paused, false);
  } finally {
    env.restore();
  }
});

test("app.js and websiteController wire entry-answer triggers and locked music flag safely", () => {
  const appJs = fs.readFileSync(path.join(repoRoot, "frontend", "js", "app.js"), "utf8");
  const controllerJs = fs.readFileSync(path.join(repoRoot, "backend", "src", "controllers", "websiteController.js"), "utf8");

  assert.match(appJs, /function startEntryDefaultMusic\(/);
  assert.match(appJs, /passwordInput\?\.addEventListener\("pointerdown", handlePasscodeEntryStart\)/);
  assert.match(appJs, /passwordInput\?\.addEventListener\("keydown", handlePasscodeEntryStart\)/);
  assert.match(appJs, /passwordInput\?\.addEventListener\("input", handlePasscodeEntryStart\)/);
  assert.doesNotMatch(appJs, /beginButton\.addEventListener\("click"[\s\S]*?setMusicTab\("entry", "home"\);\s*startMusic\(\);/);

  assert.match(controllerJs, /function buildLockedPublicConfig[\s\S]*?music:\s*cleanConfig\?\.features\?\.music !== false && cleanConfig\?\.playlist\?\.enabled !== false/);
});
