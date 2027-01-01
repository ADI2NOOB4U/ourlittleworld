import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { unlockCookieName, verifyPreviewUnlock } from '../services/previewUnlockService.js';
import { findWebsiteByOwner } from '../models/websiteModel.js';
import {
  createWebsiteMedia,
  deleteWebsiteMediaByOwner,
  findOwnedMediaForWebsite,
  findPrivateMedia,
  findPublishedMedia,
  getUserStorageUsageBytes,
  publicMediaMetadata,
} from '../models/mediaModel.js';
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_AUDIO_TYPES,
  ALLOWED_VIDEO_TYPES,
  ALLOWED_DOCUMENT_TYPES,
  LocalMediaStorageAdapter,
  computeSha256,
  createMediaStorageAdapter,
  createStorageKey,
  detectRealMediaType,
  ensureStorageDirectories,
  validateMediaFile,
} from '../services/mediaStorageService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const storageRoot = path.resolve(__dirname, '../../storage');
let storage = createMediaStorageAdapter(env.storage, storageRoot);
if (storage instanceof LocalMediaStorageAdapter) {
  await ensureStorageDirectories(storageRoot);
}

export function setMediaStorageForTest(adapter) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Cannot override media storage adapter in production.');
  }
  storage = adapter || createMediaStorageAdapter({ driver: 'local' }, storageRoot);
}

function categoryForMime(mimeType, mediaPurpose = 'general') {
  if (ALLOWED_IMAGE_TYPES.has(mimeType)) return 'images';
  if (ALLOWED_AUDIO_TYPES.has(mimeType)) {
    return mediaPurpose === 'voice_note' ? 'voice-notes' : 'music';
  }
  if (ALLOWED_VIDEO_TYPES.has(mimeType)) return 'videos';
  if (ALLOWED_DOCUMENT_TYPES.has(mimeType)) return 'documents';
  return null;
}

async function openMediaStream(storageKey, options) {
  if (typeof storage.openReadStreamAsync === 'function') {
    return storage.openReadStreamAsync(storageKey, options);
  }
  return storage.openReadStream(storageKey, options);
}

export function parseByteRange(rangeHeader, totalSize) {
  if (!rangeHeader || !Number.isFinite(totalSize) || totalSize <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  if (!rawStart) {
    // Suffix range: bytes=-N (last N bytes)
    const suffixLength = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    const start = Math.max(0, totalSize - suffixLength);
    return { start, end: totalSize - 1 };
  }

  const start = Number.parseInt(rawStart, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalSize) return null;
  const end = rawEnd ? Math.min(Number.parseInt(rawEnd, 10), totalSize - 1) : totalSize - 1;
  if (!Number.isFinite(end) || end < start) return null;
  return { start, end };
}

function streamMediaWithRange(req, res, media, cacheControl) {
  return storage.stat(media.storage_key)
    .then(async (stat) => {
      const totalSize = stat.size;
      res.set('Content-Type', media.mime_type);
      res.set('Accept-Ranges', 'bytes');
      res.set('Cache-Control', cacheControl);

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const range = parseByteRange(rangeHeader, totalSize);
        if (!range) {
          res.set('Content-Range', `bytes */${totalSize}`);
          return res.status(416).end();
        }
        const { start, end } = range;
        const chunkSize = end - start + 1;
        res.status(206);
        res.set('Content-Range', `bytes ${start}-${end}/${totalSize}`);
        res.set('Content-Length', String(chunkSize));
        const stream = await openMediaStream(media.storage_key, { start, end });
        if (typeof stream.destroy === 'function') req.on('close', () => stream.destroy());
        if (typeof stream.on === 'function') {
          stream.on('error', () => {
            if (!res.headersSent) res.status(404).end();
            else res.destroy();
          });
        }
        return stream.pipe(res);
      }

      res.set('Content-Length', String(totalSize));
      const stream = await openMediaStream(media.storage_key);
      if (typeof stream.destroy === 'function') req.on('close', () => stream.destroy());
      if (typeof stream.on === 'function') {
        stream.on('error', () => {
          if (!res.headersSent) res.status(404).end();
          else res.destroy();
        });
      }
      return stream.pipe(res);
    })
    .catch((err) => {
      if (
        err?.code === 'ENOENT'
        || err?.name === 'NoSuchKey'
        || err?.name === 'NotFound'
        || err?.$metadata?.httpStatusCode === 404
      ) {
        return res.status(404).json({ error: 'MEDIA_FILE_MISSING', message: 'Stored media file is unavailable' });
      }
      throw err;
    });
}

export async function upload(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
    const { dataBase64, name, mimeType, width, height, isVariant, parentMediaId, mediaPurpose, retentionPolicy, expiresInDays } = req.body || {};
    if (!dataBase64 || !name || !mimeType) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Media name, MIME type, and data are required' });
    }
    const cleanPurpose = mediaPurpose === undefined || mediaPurpose === null || mediaPurpose === ''
      ? 'general'
      : String(mediaPurpose).trim();
    if (!['general', 'handwritten_letter', 'voice_note', 'temporary'].includes(cleanPurpose)) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Unsupported media purpose' });
    }
    const cleanRetentionPolicy = retentionPolicy === 'expiring_10d' || retentionPolicy === 'expiring'
      ? 'expiring_10d'
      : (cleanPurpose === 'temporary' ? 'expiring_10d' : 'permanent');
    const bytes = Buffer.from(dataBase64, 'base64');
    const extension = path.extname(name).toLowerCase() || '.bin';
    const invalid = validateMediaFile({ mimeType: String(mimeType).split(';', 1)[0].trim().toLowerCase(), extension, size: bytes.length, bytes });
    if (invalid) {
      const msg = invalid === 'INVALID_SIZE'
        ? 'Media exceeds the allowed size limit'
        : invalid === 'INVALID_CONTENT'
          ? 'File content does not match a supported audio, image, or video format'
          : 'Unsupported media type';
      return res.status(invalid === 'INVALID_SIZE' ? 413 : 400).json({ error: invalid, message: msg });
    }
    const detected = detectRealMediaType(bytes) || mimeType;
    const baseMime = String(mimeType).split(';', 1)[0].trim().toLowerCase();
    const canonicalMime = baseMime === 'audio/webm' && detected === 'video/webm'
      ? 'audio/webm'
      : (baseMime === 'audio/mp4' && detected === 'video/mp4'
        ? 'audio/mp4'
        : (ALLOWED_AUDIO_TYPES.has(detected)
          || ALLOWED_IMAGE_TYPES.has(detected)
          || ALLOWED_DOCUMENT_TYPES.has(detected)
          ? detected
          : baseMime));
    const category = categoryForMime(canonicalMime, cleanPurpose) || categoryForMime(baseMime, cleanPurpose);
    if (!category) return res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported media type' });

    const USER_STORAGE_QUOTA_BYTES = 100 * 1024 * 1024;
    const usedBytes = await getUserStorageUsageBytes(req.user.id);
    if (usedBytes + bytes.length > USER_STORAGE_QUOTA_BYTES) {
      return res.status(413).json({
        error: 'STORAGE_QUOTA_EXCEEDED',
        message: 'Account storage quota (100 MB) exceeded. Delete unused media or websites to free space.',
      });
    }

    let cleanParentMediaId = null;
    if (typeof parentMediaId === 'string' && parentMediaId.trim()) {
      const ownedParent = await findOwnedMediaForWebsite(parentMediaId.trim(), website.id, req.user.id);
      if (!ownedParent) {
        return res.status(404).json({ error: 'PARENT_MEDIA_NOT_FOUND', message: 'Parent media not found on this website' });
      }
      cleanParentMediaId = ownedParent.id;
    }

    const checksumSha256 = computeSha256(bytes);
    const storageKey = createStorageKey(category, req.user.id, name, { isVariant: Boolean(isVariant) });
    await storage.put(storageKey, bytes, canonicalMime);
    try {
      const media = await createWebsiteMedia({
        websiteId: website.id,
        ownerId: req.user.id,
        category,
        originalName: path.basename(name).slice(0, 255),
        mimeType: canonicalMime,
        sizeBytes: bytes.length,
        storageKey,
        checksumSha256,
        width: Number.isFinite(Number(width)) && Number(width) > 0 ? Math.round(Number(width)) : null,
        height: Number.isFinite(Number(height)) && Number(height) > 0 ? Math.round(Number(height)) : null,
        processingStatus: 'ready',
        visibility: 'private',
        mediaPurpose: cleanPurpose,
        retentionPolicy: cleanRetentionPolicy,
        expiresInDays: expiresInDays ?? null,
        isVariant: Boolean(isVariant),
        parentMediaId: cleanParentMediaId,
      });
      res.status(201).json({ media: publicMediaMetadata(media) });
    } catch (error) {
      await storage.remove(storageKey).catch((cleanupError) => {
        console.error(JSON.stringify({
          level: 'error',
          event: 'media_upload_rollback_storage_cleanup_failed',
          websiteId: website.id,
          category,
          mediaPurpose: cleanPurpose,
          code: cleanupError?.code || cleanupError?.name || 'STORAGE_CLEANUP_FAILED',
        }));
      });
      throw error;
    }
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    const media = await deleteWebsiteMediaByOwner(req.params.mediaId, req.user.id);
    if (!media) return res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Media not found' });
    if (media.publishedProtected) {
      return res.status(409).json({ error: 'MEDIA_PUBLISHED', message: 'This media is used by the published website' });
    }
    await storage.remove(media.storage_key);
    res.status(204).end();
  } catch (error) { next(error); }
}

export async function getPrivate(req, res, next) {
  try {
    const media = await findPrivateMedia(req.params.mediaId, req.user.id);
    if (!media) return res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Media not found' });
    await streamMediaWithRange(req, res, media, 'private, no-store');
  } catch (error) { next(error); }
}

export async function getPublic(req, res, next) {
  try {
    const media = await findPublishedMedia(req.params.mediaId);
    if (!media) return res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Media not found' });
    const isLocked = Boolean(media.preview_password_enabled && media.preview_password_hash);
    if (isLocked) {
      const token = req.cookies?.[unlockCookieName(media.website_id)];
      const authorized = await verifyPreviewUnlock(media.website_id, token);
      if (!authorized) {
        res.set('Cache-Control', 'private, no-store');
        return res.status(403).json({
          error: 'MEDIA_LOCKED',
          message: 'Unlock this website to view its media',
        });
      }
      await streamMediaWithRange(req, res, media, 'private, no-store');
      return;
    }
    await streamMediaWithRange(req, res, media, 'private, max-age=300, must-revalidate');
  } catch (error) { next(error); }
}
