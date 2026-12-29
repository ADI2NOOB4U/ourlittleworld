import {
  listAdminUsers,
  listLoginActivity,
  recordLoginActivity,
} from '../models/loginActivityModel.js';
import {
  listAdminImages,
  findAdminMediaById,
  deleteAdminMediaRecord,
  recordAdminAudit,
  listAdminAudit,
} from '../models/adminMediaModel.js';
import { createMediaStorageAdapter } from '../services/mediaStorageService.js';
import { cleanupExpiredImages, isNotFoundError } from '../services/mediaRetentionService.js';
import {
  listUserActiveSessions,
  revokeAllUserSessions,
} from '../services/sessionService.js';

export async function getUsers(req, res, next) {
  try {
    const result = await listAdminUsers({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
    });
    const enriched = await Promise.all(result.users.map(async (u) => {
      const sessions = await listUserActiveSessions(u.id).catch(() => []);
      return { ...u, activeSessionCount: sessions.length };
    }));
    res.json({
      users: enriched,
      pagination: result.pagination,
      ...(result.migrationPending !== undefined ? { migrationPending: Boolean(result.migrationPending) } : {}),
    });
  } catch (error) { next(error); }
}

export async function getUserSessions(req, res, next) {
  try {
    const userId = String(req.params.userId || '').trim();
    if (!userId) return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'User ID required' });
    const sessions = await listUserActiveSessions(userId);
    res.json({ userId, activeSessionCount: sessions.length, sessions });
  } catch (error) { next(error); }
}

export async function revokeUserSessions(req, res, next) {
  try {
    const userId = String(req.params.userId || '').trim();
    if (!userId) return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'User ID required' });
    const revokedCount = await revokeAllUserSessions(userId);
    await recordLoginActivity({
      userId,
      email: req.body?.email || 'admin-action',
      eventType: 'session_revoked',
      ipAddress: req.ip || null,
      userAgent: req.get('user-agent') || null,
      failureReason: 'admin_revoked',
    }).catch(() => {});
    await recordAdminAudit({
      adminUserId: req.user.id,
      adminEmail: req.user.email,
      action: 'sessions_revoked',
      targetType: 'user',
      targetId: userId,
      details: { revokedCount },
      ipAddress: req.ip || null,
    }).catch(() => {});
    res.json({ userId, revokedCount });
  } catch (error) { next(error); }
}

export async function getLoginActivity(req, res, next) {
  try {
    const result = await listLoginActivity({
      page: req.query.page,
      limit: req.query.limit,
      email: req.query.email,
      eventType: req.query.eventType,
    });
    res.json(result);
  } catch (error) { next(error); }
}

export async function getAdminImages(req, res, next) {
  try {
    const result = await listAdminImages({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
    });
    res.json(result);
  } catch (error) { next(error); }
}

export async function getAdminMediaFile(req, res, next) {
  try {
    const media = await findAdminMediaById(req.params.mediaId);
    if (!media) return res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Media not found' });
    const storage = createMediaStorageAdapter();
    const safeName = String(media.original_name || 'file').replace(/["\r\n]/g, '_');
    const isDownload = req.query.download === '1';
    const result = await storage.get(media.storage_key);
    res.set('Content-Type', media.mime_type);
    res.set('Cache-Control', 'private, no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    if (isDownload) {
      res.set('Content-Disposition', `attachment; filename="${safeName}"`);
    }
    const stream = result.stream || result;
    if (typeof stream.pipe === 'function') {
      stream.on('error', () => {
        if (!res.headersSent) res.status(404).end();
        else res.destroy();
      });
      return stream.pipe(res);
    }
    res.send(stream);
  } catch (error) {
    if (isNotFoundError(error)) {
      return res.status(404).json({ error: 'MEDIA_FILE_MISSING', message: 'Stored media file is unavailable' });
    }
    next(error);
  }
}

export async function deleteAdminMedia(req, res, next) {
  try {
    const media = await findAdminMediaById(req.params.mediaId);
    if (!media) return res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Media not found' });
    const storage = createMediaStorageAdapter();
    try {
      await storage.remove(media.storage_key);
    } catch (err) {
      if (!isNotFoundError(err)) throw err;
    }
    await deleteAdminMediaRecord(media.id);
    await recordAdminAudit({
      adminUserId: req.user.id,
      adminEmail: req.user.email,
      action: 'media_deleted',
      targetType: 'media',
      targetId: media.id,
      details: {
        websiteId: media.website_id,
        ownerId: media.owner_id,
        originalName: media.original_name,
        storageKey: media.storage_key,
      },
      ipAddress: req.ip || null,
    }).catch(() => {});
    res.status(204).end();
  } catch (error) { next(error); }
}

export async function triggerRetentionCleanup(req, res, next) {
  try {
    const result = await cleanupExpiredImages();
    await recordAdminAudit({
      adminUserId: req.user.id,
      adminEmail: req.user.email,
      action: result?.aborted ? 'retention_cleanup_aborted' : 'retention_cleanup_run',
      targetType: 'media_batch',
      targetId: null,
      details: result,
      ipAddress: req.ip || null,
    }).catch(() => {});
    if (result?.aborted) {
      return res.status(503).json({
        error: 'MIGRATION_PENDING',
        reason: result.reason || 'MIGRATION_015_REQUIRED',
        aborted: true,
        message: 'Retention cleanup aborted because a required database migration is pending.',
        ...result,
      });
    }
    return res.json(result);
  } catch (error) { next(error); }
}

export async function getAuditLog(req, res, next) {
  try {
    const result = await listAdminAudit({ page: req.query.page, limit: req.query.limit });
    res.json(result);
  } catch (error) { next(error); }
}
