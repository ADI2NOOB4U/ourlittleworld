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

import { getApiBase } from "./api-base.js";
const API_BASE = getApiBase();
async function mediaApiRequest(path, options = {}) {
  const method = options.method || "GET";
  const headers = new Headers(options.headers || {});
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrfResponse = await fetch(`${API_BASE}/api/auth/csrf`, { credentials: "include" });
    if (!csrfResponse.ok) throw new Error("Security session unavailable");
    const { csrfToken } = await csrfResponse.json();
    headers.set("X-CSRF-Token", csrfToken);
  }
  if (options.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: "include",
    body: options.body,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message || "The media request could not be completed.");
  }
  return response.status === 204 ? null : response.json();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] || "");
    reader.onerror = () => reject(reader.error || new Error("Could not read media file."));
    reader.readAsDataURL(file);
  });
}

function normalizeUploadMime(file, kind) {
  const raw = String(file?.type || "").toLowerCase();
  const alias = {
    "image/jpg": "image/jpeg",
    "audio/mp3": "audio/mpeg",
    "audio/x-m4a": "audio/mp4",
    "audio/x-wav": "audio/wav",
    "audio/wave": "audio/wav",
  };
  if (alias[raw]) return alias[raw];
  if (raw) return raw;
  const ext = String(file?.name || "").split(".").pop()?.toLowerCase();
  const byExt = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    ogg: "audio/ogg",
    wav: "audio/wav",
  };
  return byExt[ext] || (kind === "audio" ? "audio/mpeg" : "image/jpeg");
}

async function encodeWebpVariant(bitmap, sourceName, maxDim, quality) {
  const ratio = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  if (!blob) return null;
  const baseName = (sourceName || "photo").replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}-${width}w.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  });
}

async function uploadRawMedia(websiteId, file, kind, extraMeta = {}) {
  if (!websiteId) {
    throw new Error("Open or save a cloud website from your dashboard before uploading media.");
  }
  const dataBase64 = await fileToBase64(file);
  const result = await mediaApiRequest(`/api/websites/${encodeURIComponent(websiteId)}/media`, {
    method: "POST",
    body: JSON.stringify({
      dataBase64,
      name: file.name || `${kind}-${Date.now()}`,
      mimeType: normalizeUploadMime(file, kind),
      ...extraMeta,
    }),
  });
  const id = result.media.id;
  const fallbackUrl = `${API_BASE}/api/media/${encodeURIComponent(id)}`;
  const localBlobUrl = (typeof URL !== "undefined" && typeof URL.createObjectURL === "function" && file instanceof Blob)
    ? URL.createObjectURL(file)
    : fallbackUrl;
  objectUrlCache.set(id, localBlobUrl);
  return {
    id,
    name: result.media.name,
    mimeType: result.media.mimeType,
    size: result.media.size,
    url: localBlobUrl,
  };
}

export function isValidLetterFile(file) {
  if (!file) return false;
  const maxBytes = 20 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) return false;
  const type = String(file.type || "").toLowerCase();
  const ext = String(file.name || "").split(".").pop()?.toLowerCase() || "";
  if (["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"].includes(type)) {
    return true;
  }
  return ["jpg", "jpeg", "png", "webp", "pdf"].includes(ext);
}

export async function putHandwrittenLetterMedia(websiteId, file) {
  if (!websiteId) {
    throw new Error("Open or save a cloud website from your dashboard before uploading a handwritten letter.");
  }
  if (!isValidLetterFile(file)) {
    throw new Error("Please upload a JPG, JPEG, PNG, WebP, or PDF file under 20 MB.");
  }
  const type = String(file.type || "").toLowerCase();
  const ext = String(file.name || "").split(".").pop()?.toLowerCase() || "";
  const isPdf = type === "application/pdf" || ext === "pdf";
  const uploadFile = !isPdf && file.size > 3 * 1024 * 1024
    ? await compressImageFile(file, { maxDim: 2048, quality: 0.9 })
    : file;
  const uploadMime = isPdf
    ? "application/pdf"
    : normalizeUploadMime(uploadFile, "image");
  const dataBase64 = await fileToBase64(uploadFile);
  const result = await mediaApiRequest(`/api/websites/${encodeURIComponent(websiteId)}/media`, {
    method: "POST",
    body: JSON.stringify({
      dataBase64,
      name: file.name || `letter-page-${Date.now()}.${isPdf ? "pdf" : "jpg"}`,
      mimeType: uploadMime,
      mediaPurpose: "handwritten_letter",
    }),
  });
  const id = result.media.id;
  const fallbackUrl = `${API_BASE}/api/media/${encodeURIComponent(id)}`;
  const localBlobUrl = (typeof URL !== "undefined" && typeof URL.createObjectURL === "function" && uploadFile instanceof Blob)
    ? URL.createObjectURL(uploadFile)
    : fallbackUrl;
  objectUrlCache.set(id, localBlobUrl);
  return {
    id,
    name: result.media.name,
    mimeType: result.media.mimeType,
    size: result.media.size,
    retentionExempt: true,
    url: localBlobUrl,
  };
}

export function isValidVoiceNoteFile(fileOrBlob, maxBytes = 25 * 1024 * 1024) {
  if (!fileOrBlob || !Number.isFinite(fileOrBlob.size) || fileOrBlob.size <= 0 || fileOrBlob.size > maxBytes) {
    return false;
  }
  const baseType = String(fileOrBlob.type || "").split(";", 1)[0].trim().toLowerCase();
  const allowed = [
    "audio/webm",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/x-m4a",
    "audio/ogg",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
  ];
  if (baseType && allowed.includes(baseType)) return true;
  const ext = String(fileOrBlob.name || "").split(".").pop()?.toLowerCase() || "";
  return ["webm", "mp3", "m4a", "ogg", "wav"].includes(ext);
}

export async function putVoiceNoteMedia(websiteId, fileOrBlob, filename = "") {
  if (!isValidVoiceNoteFile(fileOrBlob)) {
    throw new Error("Please record or upload a supported audio file (WebM, MP3, M4A, OGG, or WAV) under 25 MB.");
  }
  const baseType = String(fileOrBlob.type || "").split(";", 1)[0].trim().toLowerCase() || "audio/webm";
  const extMap = {
    "audio/webm": "webm",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
  };
  const ext = extMap[baseType] || "webm";
  const safeName = filename || fileOrBlob.name || `voice-note-${Date.now()}.${ext}`;
  const dataBase64 = await fileToBase64(fileOrBlob);
  const result = await mediaApiRequest(`/api/websites/${encodeURIComponent(websiteId)}/media`, {
    method: "POST",
    body: JSON.stringify({
      dataBase64,
      name: safeName,
      mimeType: baseType === "audio/mp3" ? "audio/mpeg" : baseType,
      mediaPurpose: "voice_note",
    }),
  });
  const id = result.media.id;
  const url = `${API_BASE}/api/media/${encodeURIComponent(id)}`;
  objectUrlCache.set(id, url);
  return {
    id,
    name: result.media.name,
    mimeType: result.media.mimeType,
    size: result.media.size,
    retentionExempt: true,
    url,
  };
}

export async function putImageWithVariants(websiteId, file, onProgress = null) {
  if (!websiteId) {
    throw new Error("Open or save a cloud website from your dashboard before uploading photos.");
  }
  onProgress?.("Preparing image…");
  const preparedFile = file.size > 2 * 1024 * 1024
    ? await compressImageFile(file, { maxDim: 2048, quality: 0.88 })
    : file;
  onProgress?.("Uploading original…");
  const original = await uploadRawMedia(websiteId, preparedFile, "image");
  const variants = { thumb: original.id, tablet: original.id, desktop: original.id };
  let primaryId = original.id;
  let primaryMime = original.mimeType;

  if (typeof createImageBitmap === "function") {
    let bitmap = null;
    try {
      bitmap = await createImageBitmap(file);
      const maxEdge = Math.max(bitmap.width, bitmap.height);
      const isWebp = String(file.type || "").toLowerCase() === "image/webp";

      onProgress?.("Optimising WebP sizes…");
      const desktopFile = isWebp && maxEdge <= 1600
        ? null
        : await encodeWebpVariant(bitmap, file.name, 1600, 0.86);
      if (desktopFile && (!isWebp || desktopFile.size < file.size)) {
        const uploadedDesktop = await uploadRawMedia(websiteId, desktopFile, "image", {
          isVariant: true,
          parentMediaId: original.id,
        });
        variants.desktop = uploadedDesktop.id;
        primaryId = uploadedDesktop.id;
        primaryMime = "image/webp";
      }

      if (maxEdge > 960) {
        const tabletFile = await encodeWebpVariant(bitmap, file.name, 960, 0.84);
        if (tabletFile) {
          const uploadedTablet = await uploadRawMedia(websiteId, tabletFile, "image", {
            isVariant: true,
            parentMediaId: original.id,
          });
          variants.tablet = uploadedTablet.id;
        }
      } else {
        variants.tablet = variants.desktop;
      }

      if (maxEdge > 420) {
        const thumbFile = await encodeWebpVariant(bitmap, file.name, 420, 0.8);
        if (thumbFile) {
          const uploadedThumb = await uploadRawMedia(websiteId, thumbFile, "image", {
            isVariant: true,
            parentMediaId: original.id,
          });
          variants.thumb = uploadedThumb.id;
        }
      } else {
        variants.thumb = variants.tablet;
      }
    } catch {
      // Fall back gracefully to the preserved original upload.
    } finally {
      bitmap?.close?.();
    }
  }

  return {
    id: primaryId,
    originalMediaId: original.id,
    variants,
    name: file.name,
    mimeType: primaryMime,
    url: objectUrlCache.get(primaryId) || original.url,
  };
}

export async function putMedia(websiteId, file, kind = "image") {
  const processedFile = kind === "image" ? await compressImageFile(file) : file;
  return uploadRawMedia(websiteId, processedFile, kind);
}

export async function getMediaRecord(id) {
  return id ? { id } : null;
}

export async function getMediaUrl(id) {
  if (!id) return "";
  if (objectUrlCache.has(id)) return objectUrlCache.get(id);
  const publicMode = new URLSearchParams(window.location.search).has("public");
  const path = publicMode
    ? `/api/public/media/${encodeURIComponent(id)}`
    : `/api/media/${encodeURIComponent(id)}`;
  try {
    const response = await fetch(`${API_BASE}${path}`, { credentials: "include" });
    if (!response.ok) return "";
    const url = URL.createObjectURL(await response.blob());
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

export function getPreferredVariantId(item, role = "gallery") {
  if (!item) return "";
  const v = item.variants || {};
  if (role === "lightbox" || role === "desktop") {
    return v.desktop || item.mediaId || item.originalMediaId || "";
  }
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  if (role === "thumb" || vw <= 480) return v.thumb || v.tablet || item.mediaId || item.originalMediaId || "";
  if (vw <= 1024) return v.tablet || v.desktop || item.mediaId || item.originalMediaId || "";
  return v.tablet || v.desktop || item.mediaId || item.originalMediaId || "";
}

export function collectActiveMediaIds(config) {
  const ids = new Set();
  if (!config || typeof config !== "object") return ids;
  (config.story?.entries || []).forEach((e) => {
    if (e?.photoId) ids.add(e.photoId);
  });
  (config.memories?.items || []).forEach((m) => {
    if (m?.mediaId) ids.add(m.mediaId);
    if (m?.originalMediaId) ids.add(m.originalMediaId);
    if (m?.variants?.thumb) ids.add(m.variants.thumb);
    if (m?.variants?.tablet) ids.add(m.variants.tablet);
    if (m?.variants?.desktop) ids.add(m.variants.desktop);
  });
  (config.playlist?.tracks || []).forEach((t) => {
    if (t?.mediaId) ids.add(t.mediaId);
    if (t?.coverMediaId) ids.add(t.coverMediaId);
  });
  (config.memoryGame?.photoMediaIds || []).forEach((id) => {
    if (id) ids.add(id);
  });
  (config.loveLetter?.handwritten?.pages || []).forEach((p) => {
    if (p?.mediaId) ids.add(p.mediaId);
  });
  (config.voiceNotes?.items || []).forEach((n) => {
    if (n?.mediaId) ids.add(n.mediaId);
  });
  const overlay = config.memories?.photoMode?.overlay;
  if (overlay?.mainMediaId) ids.add(overlay.mainMediaId);
  if (overlay?.overlayMediaId) ids.add(overlay.overlayMediaId);
  (config.memories?.photoMode?.customLayers || []).forEach((layer) => {
    if (layer?.mediaId) ids.add(layer.mediaId);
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
    await mediaApiRequest(`/api/media/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // The media may already be absent or belong to a different published/draft context.
  }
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
  const type = String(file.type || "").trim().toLowerCase();
  const hasValidExt = /\.(jpe?g|png|webp)$/i.test(file.name || "");
  if ((type && !allowed.includes(type)) || (!type && !hasValidExt)) {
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

export function sanitizeSafeImageUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  const lower = value.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("vbscript:") || lower.startsWith("http://")) {
    return "";
  }
  if (lower.startsWith("blob:") || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(value)) {
    return value;
  }
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^assets\/[a-z0-9._/-]+$/i.test(value)) return value;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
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
  const hasCloudMedia = collectActiveMediaIds(config).size > 0;
  const slug = String(config?.publishing?.slug || "").trim();
  const canonicalUrl = slug ? `${base}?public=${encodeURIComponent(slug)}#home` : portableUrl;
  const recommendedMode = (hasCloudMedia || tooLargeForUrl) && slug ? "hosted" : (hasCloudMedia || tooLargeForUrl ? "publish_required" : "inline");
  const qrRecommendedUrl = recommendedMode === "hosted" ? canonicalUrl : portableUrl;
  const localLiveUrl = draftKey
    ? `${window.location.origin}${window.location.pathname}?view=world&published=1&draftKey=${encodeURIComponent(draftKey)}#home`
    : portableUrl;
  const isLocalHost = ["localhost", "127.0.0.1", "::1", ""].includes(window.location.hostname);

  return {
    portableUrl,
    canonicalUrl,
    qrRecommendedUrl,
    localLiveUrl,
    recommendedMode,
    hasCloudMedia,
    payloadLength: token.length,
    hasLocalOnlyMedia,
    tooLargeForUrl,
    isLocalHost,
  };
}
