import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';
import { env } from '../config/env.js';
import { computeImageExpiry, IMAGE_RETENTION_MS } from '../services/mediaRetentionService.js';

export async function listAdminImages({ page = 1, limit = 25, search = '', db = dbPool } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 25));
  const offset = (safePage - 1) * safeLimit;
  const cleanSearch = String(search || '').trim().toLowerCase();

  const clauses = ["category = 'images'"];
  const params = [];
  if (cleanSearch) {
    clauses.push('(LOWER(original_name) LIKE ? OR LOWER(owner_id) LIKE ? OR LOWER(website_id) LIKE ?)');
    params.push(`%${cleanSearch}%`, `%${cleanSearch}%`, `%${cleanSearch}%`);
  }
  const where = `WHERE ${clauses.join(' AND ')}`;

  const [countRows] = await db.execute(`SELECT COUNT(*) AS total FROM website_media ${where}`, params);
  const total = Number(countRows[0]?.total || 0);

  let rows;
  try {
    [rows] = await db.execute(
      `SELECT id, website_id, owner_id, category, media_purpose, original_name, mime_type, size_bytes, storage_key, visibility, created_at
       FROM website_media ${where}
       ORDER BY created_at DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
      params,
    );
  } catch (err) {
    if (err?.code !== 'ER_BAD_FIELD_ERROR') throw err;
    [rows] = await db.execute(
      `SELECT id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key, visibility, created_at
       FROM website_media ${where}
       ORDER BY created_at DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
      params,
    );
  }

  const nowMs = Date.now();
  return {
    images: rows.map((r) => {
      const retentionExempt = Boolean(
        r.media_purpose === 'handwritten_letter'
        || r.media_purpose === 'voice_note'
        || r.category === 'documents'
        || r.category === 'voice-notes',
      );
      const expiresAt = retentionExempt ? null : computeImageExpiry(r.created_at);
      const remainingMs = expiresAt ? new Date(expiresAt).getTime() - nowMs : IMAGE_RETENTION_MS;
      return {
        id: r.id,
        websiteId: r.website_id,
        ownerId: r.owner_id,
        originalName: r.original_name,
        mimeType: r.mime_type,
        size: Number(r.size_bytes),
        storageDriver: env.storage.driver,
        storageKey: r.storage_key,
        visibility: r.visibility,
        mediaPurpose: r.media_purpose || 'general',
        retentionExempt,
        createdAt: r.created_at,
        expiresAt,
        expired: retentionExempt ? false : remainingMs <= 0,
        previewUrl: `/api/admin/media/${encodeURIComponent(r.id)}/file`,
        downloadUrl: `/api/admin/media/${encodeURIComponent(r.id)}/file?download=1`,
      };
    }),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function findAdminMediaById(mediaId, db = dbPool) {
  const [rows] = await db.execute(
    `SELECT id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key, visibility, created_at
     FROM website_media WHERE id = ? LIMIT 1`,
    [mediaId],
  );
  return rows[0] || null;
}

export async function deleteAdminMediaRecord(mediaId, db = dbPool) {
  const [result] = await db.execute('DELETE FROM website_media WHERE id = ?', [mediaId]);
  return Boolean(result?.affectedRows);
}

export async function recordAdminAudit({
  adminUserId = null,
  adminEmail = '',
  action,
  targetType,
  targetId = null,
  details = null,
  ipAddress = null,
  db = dbPool,
}) {
  await db.execute(
    `INSERT INTO admin_audit_log (id, admin_user_id, admin_email, action, target_type, target_id, details_json, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      adminUserId || null,
      String(adminEmail || '').slice(0, 255),
      String(action || '').slice(0, 64),
      String(targetType || '').slice(0, 40),
      targetId ? String(targetId).slice(0, 64) : null,
      details ? JSON.stringify(details) : null,
      ipAddress ? String(ipAddress).slice(0, 64) : null,
    ],
  );
}

export async function listAdminAudit({ page = 1, limit = 50, db = dbPool } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
  const offset = (safePage - 1) * safeLimit;
  let countRows;
  let rows;
  try {
    [countRows] = await db.execute('SELECT COUNT(*) AS total FROM admin_audit_log');
    [rows] = await db.execute(
      `SELECT id, admin_user_id, admin_email, action, target_type, target_id, details_json, ip_address, created_at
       FROM admin_audit_log
       ORDER BY created_at DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
    );
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.code === 'ER_BAD_FIELD_ERROR') {
      const pending = new Error('This section requires a pending database migration. Please try again after the database update.');
      pending.status = 503;
      pending.code = 'MIGRATION_PENDING';
      throw pending;
    }
    throw err;
  }
  const total = Number(countRows[0]?.total || 0);
  return {
    entries: rows.map((r) => ({
      id: r.id,
      adminUserId: r.admin_user_id,
      adminEmail: r.admin_email,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      details: r.details_json || null,
      ipAddress: r.ip_address || null,
      createdAt: r.created_at,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}
