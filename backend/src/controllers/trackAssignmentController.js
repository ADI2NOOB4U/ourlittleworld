import { findWebsiteByOwner, findPublishedWebsiteBySlug } from '../models/websiteModel.js';
import { unlockCookieName, verifyPreviewUnlock } from '../services/previewUnlockService.js';
import {
  MAX_TRACKS_PER_PAGE,
  assignTrackToPage,
  listPageTrackAssignments,
  listPublishedPageTrackAssignments,
  removeTrackFromPage,
  reorderPageTracks,
} from '../models/trackAssignmentModel.js';

const PAGE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/;

function normalizePageId(raw) {
  const id = String(raw || '').trim().toLowerCase();
  return PAGE_ID_RE.test(id) ? id : null;
}

export async function list(req, res, next) {
  try {
    const pageId = normalizePageId(req.params.pageId);
    if (!pageId) return res.status(400).json({ error: 'INVALID_PAGE_ID', message: 'Invalid page identifier' });
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
    const assignments = await listPageTrackAssignments(website.id, req.user.id, pageId);
    res.json({ pageId, count: assignments.length, limit: MAX_TRACKS_PER_PAGE, assignments });
  } catch (error) { next(error); }
}

export async function assign(req, res, next) {
  try {
    const pageId = normalizePageId(req.params.pageId);
    if (!pageId) return res.status(400).json({ error: 'INVALID_PAGE_ID', message: 'Invalid page identifier' });
    const trackId = String(req.body?.trackId || '').trim();
    if (!trackId) return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'trackId is required' });

    const result = await assignTrackToPage({
      websiteId: req.params.id,
      ownerId: req.user.id,
      pageId,
      trackId,
    });
    if (result.error) {
      return res.status(result.status).json({ error: result.error, message: result.message });
    }
    res.status(201).json({
      pageId,
      count: result.assignments.length,
      limit: MAX_TRACKS_PER_PAGE,
      assignments: result.assignments,
    });
  } catch (error) { next(error); }
}

export async function reorder(req, res, next) {
  try {
    const pageId = normalizePageId(req.params.pageId);
    if (!pageId) return res.status(400).json({ error: 'INVALID_PAGE_ID', message: 'Invalid page identifier' });
    const orderedTrackIds = Array.isArray(req.body?.orderedTrackIds) ? req.body.orderedTrackIds : null;
    if (!orderedTrackIds) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'orderedTrackIds array is required' });
    }
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
    const assignments = await reorderPageTracks({
      websiteId: website.id,
      ownerId: req.user.id,
      pageId,
      orderedTrackIds,
    });
    res.json({ pageId, count: assignments.length, limit: MAX_TRACKS_PER_PAGE, assignments });
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    const pageId = normalizePageId(req.params.pageId);
    if (!pageId) return res.status(400).json({ error: 'INVALID_PAGE_ID', message: 'Invalid page identifier' });
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
    const deleted = await removeTrackFromPage({
      websiteId: website.id,
      ownerId: req.user.id,
      pageId,
      trackId: req.params.trackId,
    });
    if (!deleted) return res.status(404).json({ error: 'ASSIGNMENT_NOT_FOUND', message: 'Track is not assigned to this page' });
    res.status(204).end();
  } catch (error) { next(error); }
}

export async function listPublic(req, res, next) {
  try {
    const pageId = normalizePageId(req.params.pageId);
    if (!pageId) return res.status(400).json({ error: 'INVALID_PAGE_ID', message: 'Invalid page identifier' });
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
    const assignments = await listPublishedPageTrackAssignments(website.id, pageId);
    res.json({
      pageId,
      count: assignments.length,
      limit: MAX_TRACKS_PER_PAGE,
      tracks: assignments.map((a) => ({
        ...a.track,
        assignmentId: a.assignmentId,
        displayPosition: a.displayPosition,
        audioUrl: a.track.audioMediaId ? `/api/public/media/${encodeURIComponent(a.track.audioMediaId)}` : a.track.externalUrl,
        coverUrl: a.track.coverMediaId ? `/api/public/media/${encodeURIComponent(a.track.coverMediaId)}` : '',
      })),
    });
  } catch (error) { next(error); }
}
