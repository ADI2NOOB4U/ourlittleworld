/**
 * Local storage abstraction for Our Little World.
 * - Website JSON configs live in localStorage (per creator, unique website ID).
 * - Binary media blobs (images, optional audio) live in IndexedDB so large files
 *   never bloat localStorage. This module is intentionally isolated so it can be
 *   swapped for cloud storage (S3/Supabase/Firebase) later.
 */

import { demoWebsite } from "../data/content.js";

const DB_NAME = "our-little-world-media";
const DB_VERSION = 1;
const STORE_NAME = "media";

const objectUrlCache = new Map();
let dbPromise = null;

function generateId(prefix = "media") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function openDb() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("websiteId", "websiteId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error("Could not open media database."));
    };
  });
  return dbPromise;
}

/**
 * Client-side image resize & EXIF metadata stripping via canvas re-encode.
 * Keeps IndexedDB media compact while preserving visual quality.
 */
export async function compressImageFile(file, { maxDim = 1600, quality = 0.84 } = {}) {
  if (!file || !file.type?.startsWith("image/") || typeof createImageBitmap !== "function") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * ratio));
    const height = Math.max(1, Math.round(bitmap.height * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const outType = file.type === "image/png" && ratio === 1 ? "image/png" : "image/jpeg";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outType, quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, outType === "image/png" ? ".png" : ".jpg"), {
      type: outType,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

export async function putMedia(websiteId, file, kind = "image") {
  const db = await openDb();
  const processedFile = kind === "image" ? await compressImageFile(file) : file;
  const id = generateId(kind);
  const record = {
    id,
    websiteId,
    kind,
    name: processedFile.name || `${kind}-${Date.now()}`,
    mimeType: processedFile.type || (kind === "audio" ? "audio/mpeg" : "image/jpeg"),
    size: processedFile.size || 0,
    createdAt: new Date().toISOString(),
    blob: processedFile,
  };

  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to store media file."));
  });

  const url = URL.createObjectURL(processedFile);
  objectUrlCache.set(id, url);

  return {
    id: record.id,
    name: record.name,
    mimeType: record.mimeType,
    size: record.size,
    url,
  };
}

export async function getMediaRecord(id) {
  if (!id) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("Failed to read media file."));
  });
}

export async function getMediaUrl(id) {
  if (!id) return "";
  if (objectUrlCache.has(id)) return objectUrlCache.get(id);
  try {
    const record = await getMediaRecord(id);
    if (!record?.blob) return "";
    const url = URL.createObjectURL(record.blob);
    objectUrlCache.set(id, url);
    return url;
  } catch {
    return "";
  }
}

export function revokeMediaUrl(id) {
  const url = objectUrlCache.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    objectUrlCache.delete(id);
  }
}

export function collectActiveMediaIds(config) {
  const ids = new Set();
  if (!config || typeof config !== "object") return ids;
  (config.story?.entries || []).forEach((e) => {
    if (e?.photoId) ids.add(e.photoId);
  });
  (config.memories?.items || []).forEach((m) => {
    if (m?.mediaId) ids.add(m.mediaId);
  });
  (config.playlist?.tracks || []).forEach((t) => {
    if (t?.mediaId) ids.add(t.mediaId);
  });
  (config.memoryGame?.photoMediaIds || []).forEach((id) => {
    if (id) ids.add(id);
  });
  return ids;
}

export function pruneUnusedMediaUrls(config) {
  const activeIds = collectActiveMediaIds(config);
  for (const [id] of objectUrlCache) {
    if (!activeIds.has(id)) {
      revokeMediaUrl(id);
    }
  }
}

export async function deleteMedia(id) {
  if (!id) return;
  revokeMediaUrl(id);
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore missing IndexedDB errors during cleanup.
  }
}

export async function listWebsiteMedia(websiteId) {
  if (!websiteId) return [];
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const index = tx.objectStore(STORE_NAME).index("websiteId");
      const req = index.getAll(websiteId);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteWebsiteMedia(websiteId) {
  const records = await listWebsiteMedia(websiteId);
  if (!records.length) return;
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      records.forEach((rec) => {
        revokeMediaUrl(rec.id);
        store.delete(rec.id);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors.
  }
}

export async function duplicateWebsiteMedia(sourceWebsiteId, targetWebsiteId) {
  const records = await listWebsiteMedia(sourceWebsiteId);
  const idMap = new Map();
  if (!records.length) return idMap;

  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      records.forEach((rec) => {
        const newId = generateId(rec.kind || "media");
        idMap.set(rec.id, newId);
        store.put({
          ...rec,
          id: newId,
          websiteId: targetWebsiteId,
          createdAt: new Date().toISOString(),
        });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Return partial map if duplication fails.
  }
  return idMap;
}

export function isValidImageFile(file) {
  if (!file) return { valid: false, error: "No file selected." };
  const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    return { valid: false, error: "Please choose a JPG, PNG, or WEBP image." };
  }
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    return { valid: false, error: "Image is larger than 10 MB. Please choose a smaller file." };
  }
  return { valid: true, error: "" };
}

export function isValidAudioFile(file) {
  if (!file) return { valid: false, error: "No file selected." };
  const allowed = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg", "audio/mp4", "audio/aac", "audio/x-m4a", "audio/webm"];
  if (!allowed.includes(file.type) && !/\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(file.name || "")) {
    return { valid: false, error: "Please choose an MP3, WAV, OGG, M4A, or AAC audio file." };
  }
  const maxBytes = 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    return { valid: false, error: "Audio file is larger than 25 MB." };
  }
  return { valid: true, error: "" };
}

export function saveDraftToStorage(draftKey, config) {
  try {
    config.metadata = {
      ...(config.metadata || {}),
      updatedAt: new Date().toISOString(),
      schemaVersion: 2,
    };
    localStorage.setItem(draftKey, JSON.stringify(config));
    return { ok: true, error: "" };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === "QuotaExceededError"
        ? "Browser storage is full. Try removing unused drafts or media."
        : "Draft storage is unavailable.",
    };
  }
}

export function deleteDraftFromStorage(draftKey) {
  try {
    localStorage.removeItem(draftKey);
    return true;
  } catch {
    return false;
  }
}

function bytesToBase64Url(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(token) {
  const padded = String(token || "").replace(/-/g, "+").replace(/_/g, "/")
    + "=".repeat((4 - (String(token || "").length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function compactDiff(val, base) {
  if (val === undefined) return undefined;
  if (Array.isArray(val)) {
    return JSON.stringify(val) === JSON.stringify(base) ? undefined : val;
  }
  if (val && typeof val === "object") {
    if (!base || typeof base !== "object" || Array.isArray(base)) return val;
    const out = {};
    let hasKeys = false;
    for (const [k, v] of Object.entries(val)) {
      const sub = compactDiff(v, base[k]);
      if (sub !== undefined) {
        out[k] = sub;
        hasKeys = true;
      }
    }
    return hasKeys ? out : undefined;
  }
  return val === base ? undefined : val;
}

/**
 * Serializes a website config cleanly for static-host shareable URLs (?w=...).
 * Strips device-local IndexedDB IDs (keeping external photo/audio/video URLs)
 * and stores only values that differ from demoWebsite defaults so links stay compact.
 */
export function encodePublishedWorld(config) {
  const clone = JSON.parse(JSON.stringify(config || {}));
  let hasLocalOnlyMedia = false;

  if (Array.isArray(clone.story?.entries)) {
    clone.story.entries = clone.story.entries.map((e) => {
      if (e?.photoId && !e.photoUrl) hasLocalOnlyMedia = true;
      const { photoId, ...rest } = e || {};
      return rest;
    });
  }
  if (Array.isArray(clone.memories?.items)) {
    clone.memories.items = clone.memories.items.map((m) => {
      if (m?.mediaId && !m.url) hasLocalOnlyMedia = true;
      const { mediaId, ...rest } = m || {};
      return rest;
    });
  }
  if (Array.isArray(clone.playlist?.tracks)) {
    clone.playlist.tracks = clone.playlist.tracks.map((t) => {
      if (t?.mediaId && !t.src) hasLocalOnlyMedia = true;
      const { mediaId, ...rest } = t || {};
      return rest;
    });
  }
  if (Array.isArray(clone.memoryGame?.photoMediaIds) && clone.memoryGame.photoMediaIds.length) {
    hasLocalOnlyMedia = true;
    clone.memoryGame.photoMediaIds = [];
  }

  delete clone.tracks;
  delete clone.images;
  if (clone.publishing) {
    delete clone.publishing.publishedUrl;
    delete clone.publishing.previewRoute;
  }

  const diff = compactDiff(clone, demoWebsite) || {};
  if (clone.id) diff.id = clone.id;
  if (clone.title) diff.title = clone.title;

  const json = JSON.stringify(diff);
  const bytes = new TextEncoder().encode(json);
  const token = bytesToBase64Url(bytes);
  return { token, hasLocalOnlyMedia, tooLargeForUrl: token.length > 24000 };
}

export function decodePublishedWorld(token) {
  if (!token || typeof token !== "string") return null;
  try {
    const bytes = base64UrlToBytes(token.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function buildPublishedShareUrl(config, { draftKey = "", customBaseUrl = "" } = {}) {
  const { token, hasLocalOnlyMedia, tooLargeForUrl } = encodePublishedWorld(config);
  const cleanCustom = String(customBaseUrl || "").trim();
  let base = `${window.location.origin}${window.location.pathname}`;

  if (cleanCustom) {
    try {
      const parsed = new URL(cleanCustom);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        base = `${parsed.origin}${parsed.pathname}`;
      }
    } catch {
      // Fall back to current origin cleanly if custom base is incomplete.
    }
  }

  const portableUrl = `${base}?w=${token}#home`;
  const localLiveUrl = draftKey
    ? `${window.location.origin}${window.location.pathname}?view=world&published=1&draftKey=${encodeURIComponent(draftKey)}#home`
    : portableUrl;
  const isLocalHost = ["localhost", "127.0.0.1", "::1", ""].includes(window.location.hostname);

  return {
    portableUrl,
    localLiveUrl,
    hasLocalOnlyMedia,
    tooLargeForUrl,
    isLocalHost,
  };
}
