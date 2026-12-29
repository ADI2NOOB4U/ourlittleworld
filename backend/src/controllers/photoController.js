import { findWebsiteByOwner, findPublishedWebsiteBySlug } from '../models/websiteModel.js';
import { unlockCookieName, verifyPreviewUnlock } from '../services/previewUnlockService.js';
import { findOwnedMediaForWebsite } from '../models/mediaModel.js';
import {
  createPhoto,
  deletePhotoByOwner,
  findPhotoByOwner,
  listPhotosByWebsite,
  listPublishedPhotosByWebsite,
  reorderPhotosByOwner,
  updatePhotoByOwner,
} from '../models/photoModel.js';

function websiteNotFound(res) {
  return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
}

export async function list(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    const photos = await listPhotosByWebsite(website.id, req.user.id, {
      collection: req.query.collection || null,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json({ photos });
  } catch (error) { next(error); }
}

export async function getOne(req, res, next) {
  try {
    const photo = await findPhotoByOwner(req.params.photoId, req.params.id, req.user.id);
    if (!photo) return res.status(404).json({ error: 'PHOTO_NOT_FOUND', message: 'Photo not found' });
    res.json({ photo });
  } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);

    // Support both single object and batch array (`items: [...]`) with per-item error reporting
    const items = Array.isArray(req.body?.items) ? req.body.items : [req.body || {}];
    const created = [];
    const errors = [];

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i] || {};
      try {
        if (item.originalMediaId) {
          const media = await findOwnedMediaForWebsite(item.originalMediaId, website.id, req.user.id);
          if (!media) throw Object.assign(new Error('Image media not found on this website'), { code: 'IMAGE_MEDIA_NOT_FOUND' });
        }
        const photo = await createPhoto({
          websiteId: website.id,
          ownerId: req.user.id,
          originalMediaId: item.originalMediaId || null,
          variants: item.variants || {},
          title: item.title || '',
          caption: item.caption || '',
          description: item.description || '',
          altText: item.altText || item.title || '',
          collectionName: item.collectionName || 'memories',
          displayOrder: item.displayOrder,
        });
        created.push(photo);
      } catch (err) {
        errors.push({ index: i, error: err.code || 'PHOTO_CREATE_FAILED', message: err.message });
      }
    }

    if (!Array.isArray(req.body?.items)) {
      if (errors.length) return res.status(400).json(errors[0]);
      return res.status(201).json({ photo: created[0] });
    }
    return res.status(created.length ? 201 : 400).json({ photos: created, errors });
  } catch (error) { next(error); }
}

export async function update(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    const { originalMediaId, variants, title, caption, description, altText, collectionName, displayOrder } = req.body || {};

    if (originalMediaId) {
      const media = await findOwnedMediaForWebsite(originalMediaId, website.id, req.user.id);
      if (!media) return res.status(404).json({ error: 'IMAGE_MEDIA_NOT_FOUND', message: 'Image media not found on this website' });
    }

    const photo = await updatePhotoByOwner(req.params.photoId, website.id, req.user.id, {
      originalMediaId,
      variants,
      title,
      caption,
      description,
      altText,
      collectionName,
      displayOrder,
    });
    if (!photo) return res.status(404).json({ error: 'PHOTO_NOT_FOUND', message: 'Photo not found' });
    res.json({ photo });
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
    const photos = await reorderPhotosByOwner(website.id, req.user.id, orderedIds);
    res.json({ photos });
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    const deleted = await deletePhotoByOwner(req.params.photoId, req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'PHOTO_NOT_FOUND', message: 'Photo not found' });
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
        return res.status(403).json({ error: 'PASSWORD_REQUIRED', message: 'Unlock this website to view its gallery' });
      }
    }
    const photos = await listPublishedPhotosByWebsite(website.id, {
      collection: req.query.collection || null,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json({
      photos: photos.map((p) => {
        const v = p.variants || {};
        return {
          ...p,
          urls: {
            thumb: v.thumb ? `/api/public/media/${encodeURIComponent(v.thumb)}` : (p.originalMediaId ? `/api/public/media/${encodeURIComponent(p.originalMediaId)}` : ''),
            tablet: v.tablet ? `/api/public/media/${encodeURIComponent(v.tablet)}` : (p.originalMediaId ? `/api/public/media/${encodeURIComponent(p.originalMediaId)}` : ''),
            desktop: v.desktop ? `/api/public/media/${encodeURIComponent(v.desktop)}` : (p.originalMediaId ? `/api/public/media/${encodeURIComponent(p.originalMediaId)}` : ''),
            original: p.originalMediaId ? `/api/public/media/${encodeURIComponent(p.originalMediaId)}` : '',
          },
        };
      }),
    });
  } catch (error) { next(error); }
}
