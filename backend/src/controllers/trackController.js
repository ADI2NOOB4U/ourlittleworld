import { findWebsiteByOwner, findPublishedWebsiteBySlug } from '../models/websiteModel.js';
import { unlockCookieName, verifyPreviewUnlock } from '../services/previewUnlockService.js';
import { findOwnedMediaForWebsite } from '../models/mediaModel.js';
import {
  createTrack,
  deleteTrackByOwner,
  findTrackByOwner,
  listPublishedTracksByWebsite,
  listTracksByWebsite,
  reorderTracksByOwner,
  updateTrackByOwner,
} from '../models/trackModel.js';

function websiteNotFound(res) {
  return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
}

export async function list(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    const tracks = await listTracksByWebsite(website.id, req.user.id, {
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json({ tracks });
  } catch (error) { next(error); }
}

export async function getOne(req, res, next) {
  try {
    const track = await findTrackByOwner(req.params.trackId, req.params.id, req.user.id);
    if (!track) return res.status(404).json({ error: 'TRACK_NOT_FOUND', message: 'Track not found' });
    res.json({ track });
  } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    const {
      sourceType = 'uploaded_mp3',
      audioMediaId = null,
      coverMediaId = null,
      externalUrl = null,
      title = 'Untitled track',
      artist = '',
      description = '',
      durationSeconds = null,
      trackOrder = null,
    } = req.body || {};

    if (sourceType !== 'uploaded_mp3') {
      return res.status(400).json({ error: 'UNSUPPORTED_SOURCE', message: 'Only uploaded_mp3 is currently supported.' });
    }
    if (audioMediaId) {
      const audio = await findOwnedMediaForWebsite(audioMediaId, website.id, req.user.id);
      if (!audio) return res.status(404).json({ error: 'AUDIO_MEDIA_NOT_FOUND', message: 'Audio media not found on this website' });
    }
    if (coverMediaId) {
      const cover = await findOwnedMediaForWebsite(coverMediaId, website.id, req.user.id);
      if (!cover) return res.status(404).json({ error: 'COVER_MEDIA_NOT_FOUND', message: 'Cover media not found on this website' });
    }

    const track = await createTrack({
      websiteId: website.id,
      ownerId: req.user.id,
      sourceType,
      audioMediaId,
      coverMediaId,
      externalUrl,
      title,
      artist,
      description,
      durationSeconds: Number.isFinite(Number(durationSeconds)) ? Number(durationSeconds) : null,
      trackOrder,
    });
    res.status(201).json({ track });
  } catch (error) {
    if (error?.code === 'WEBSITE_TRACK_LIMIT') {
      return res.status(409).json({ error: 'WEBSITE_TRACK_LIMIT', message: error.message });
    }
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    const { audioMediaId, coverMediaId, title, artist, description, durationSeconds, trackOrder } = req.body || {};

    if (audioMediaId) {
      const audio = await findOwnedMediaForWebsite(audioMediaId, website.id, req.user.id);
      if (!audio) return res.status(404).json({ error: 'AUDIO_MEDIA_NOT_FOUND', message: 'Audio media not found on this website' });
    }
    if (coverMediaId) {
      const cover = await findOwnedMediaForWebsite(coverMediaId, website.id, req.user.id);
      if (!cover) return res.status(404).json({ error: 'COVER_MEDIA_NOT_FOUND', message: 'Cover media not found on this website' });
    }

    const track = await updateTrackByOwner(req.params.trackId, website.id, req.user.id, {
      audioMediaId,
      coverMediaId,
      title,
      artist,
      description,
      durationSeconds: durationSeconds !== undefined && durationSeconds !== null ? Number(durationSeconds) : undefined,
      trackOrder,
    });
    if (!track) return res.status(404).json({ error: 'TRACK_NOT_FOUND', message: 'Track not found' });
    res.json({ track });
  } catch (error) { next(error); }
}

export async function reorder(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : null;
    if (!orderedIds) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'orderedIds array is required' });
    }
    const tracks = await reorderTracksByOwner(website.id, req.user.id, orderedIds);
    res.json({ tracks });
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    const deleted = await deleteTrackByOwner(req.params.trackId, req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'TRACK_NOT_FOUND', message: 'Track not found' });
    res.status(204).end();
  } catch (error) { next(error); }
}

export async function listPublic(req, res, next) {
  try {
    const website = await findPublishedWebsiteBySlug(req.params.slug);
    if (!website) {
      return res.status(404).json({ error: 'PUBLIC_WEBSITE_NOT_FOUND', message: 'This published website is unavailable' });
    }
    if (website.preview_password_enabled && website.preview_password_hash) {
      const token = req.cookies?.[unlockCookieName(website.id)];
      const authorized = await verifyPreviewUnlock(website.id, token);
      res.set('Cache-Control', 'private, no-store');
      if (!authorized) {
        return res.status(403).json({ error: 'PASSWORD_REQUIRED', message: 'Unlock this website to view its playlist' });
      }
    }
    const tracks = await listPublishedTracksByWebsite(website.id, {
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json({
      tracks: tracks.map((t) => ({
        ...t,
        audioUrl: t.audioMediaId ? `/api/public/media/${encodeURIComponent(t.audioMediaId)}` : t.externalUrl,
        coverUrl: t.coverMediaId ? `/api/public/media/${encodeURIComponent(t.coverMediaId)}` : '',
      })),
    });
  } catch (error) { next(error); }
}
