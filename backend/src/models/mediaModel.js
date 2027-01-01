import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

export function publicMediaMetadata(row) {
  if (!row) return null;
  const retentionPolicy = row.retention_policy
    || (row.retention_expires_at ? 'expiring' : 'permanent');
  const retentionExempt = Boolean(
    retentionPolicy === 'permanent'
    || !row.retention_expires_at
    || row.media_purpose === 'handwritten_letter'
    || row.media_purpose === 'voice_note'
    || row.category === 'documents'
    || row.category === 'voice-notes',
  );
  return {
    id: row.id,
    websiteId: row.website_id,
    category: row.category,
    name: row.original_name,
    mimeType: row.mime_type,
    size: Number(row.size_bytes),
    checksum: row.checksum_sha256 || null,
    width: row.width ? Number(row.width) : null,
    height: row.height ? Number(row.height) : null,
    processingStatus: row.processing_status || 'ready',
    visibility: row.visibility || 'private',
    mediaPurpose: row.media_purpose || 'general',
    retentionPolicy,
    expiresAt: row.retention_expires_at || null,
    retentionExempt,
    isVariant: Boolean(row.is_variant),
    parentMediaId: row.parent_media_id || null,
    createdAt: row.created_at,
  };
}

export async function createWebsiteMedia({
  websiteId,
  ownerId,
  category,
  originalName,
  mimeType,
  sizeBytes,
  storageKey,
  checksumSha256 = null,
  width = null,
  height = null,
  processingStatus = 'ready',
  visibility = 'private',
  mediaPurpose = 'general',
  retentionPolicy = 'permanent',
  expiresInDays = null,
  isVariant = false,
  parentMediaId = null,
  db = dbPool,
}) {
  const id = crypto.randomUUID();
  const safePurpose = ['handwritten_letter', 'voice_note', 'temporary'].includes(mediaPurpose) ? mediaPurpose : 'general';
  const isKeepsakeExempt = safePurpose === 'handwritten_letter' || safePurpose === 'voice_note' || category === 'voice-notes' || category === 'documents';
  const requestedDays = Number.isFinite(Number(expiresInDays)) && Number(expiresInDays) > 0
    ? Math.min(365, Math.max(1, Math.round(Number(expiresInDays))))
    : null;
  const wantsExpiry = !isKeepsakeExempt && (
    retentionPolicy === 'expiring_10d'
    || retentionPolicy === 'expiring'
    || safePurpose === 'temporary'
    || requestedDays !== null
  );
  const effectivePolicy = wantsExpiry ? (requestedDays ? `expiring_${requestedDays}d` : 'expiring_10d') : 'permanent';
  const expiryDays = wantsExpiry ? (requestedDays || 10) : null;
  const retentionExpiresAt = wantsExpiry
    ? new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 23).replace('T', ' ')
    : null;
  await db.execute(
    `INSERT INTO website_media
      (id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key,
       checksum_sha256, width, height, processing_status, visibility, is_variant, parent_media_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, websiteId, ownerId, category, originalName, mimeType, sizeBytes, storageKey,
      checksumSha256, width, height, processingStatus, visibility, isVariant ? 1 : 0, parentMediaId,
    ],
  );
  try {
    if (!wantsExpiry) {
      await db.execute(
        'UPDATE website_media SET media_purpose = ?, retention_expires_at = NULL WHERE id = ?',
        [safePurpose, id],
      );
    } else {
      await db.execute(
        'UPDATE website_media SET media_purpose = ?, retention_expires_at = ? WHERE id = ?',
        [safePurpose, retentionExpiresAt, id],
      );
    }
  } catch (err) {
    // Compensating DB cleanup: never leave a row with unpersisted retention metadata
    await db.execute('DELETE FROM website_media WHERE id = ?', [id]).catch((cleanupErr) => {
      console.error(JSON.stringify({
        level: 'error',
        event: 'media_retention_rollback_delete_failed',
        mediaId: id,
        code: cleanupErr?.code || 'UNKNOWN',
      }));
    });
    const missingSchema = err?.code === 'ER_BAD_FIELD_ERROR' || err?.code === 'ER_NO_SUCH_TABLE';
    console.error(JSON.stringify({
      level: 'error',
      event: 'media_retention_metadata_save_failed',
      mediaId: id,
      mediaPurpose: safePurpose,
      category,
      code: err?.code || 'UNKNOWN',
    }));
    const wrapped = new Error(
      missingSchema
        ? 'Required media retention database migration is missing. Please apply migrations 013 and 015.'
        : 'Failed to persist required media retention metadata.',
    );
    wrapped.status = missingSchema ? 503 : 500;
    wrapped.code = missingSchema ? 'MIGRATION_REQUIRED' : 'MEDIA_METADATA_SAVE_FAILED';
    throw wrapped;
  }
  const created = await findPrivateMedia(id, ownerId, db);
  return created
    ? { ...created, media_purpose: safePurpose, retention_policy: effectivePolicy, retention_expires_at: retentionExpiresAt }
    : null;
}

export async function findPrivateMedia(id, ownerId, db = dbPool) {
  const [rows] = await db.execute(
    `SELECT id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key,
            checksum_sha256, width, height, processing_status, visibility, is_variant, parent_media_id, created_at
     FROM website_media WHERE id = ? AND owner_id = ? LIMIT 1`,
    [id, ownerId],
  );
  return rows[0] || null;
}

export async function findOwnedMediaForWebsite(id, websiteId, ownerId) {
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key,
            checksum_sha256, width, height, processing_status, visibility, is_variant, parent_media_id, created_at
     FROM website_media WHERE id = ? AND website_id = ? AND owner_id = ? LIMIT 1`,
    [id, websiteId, ownerId],
  );
  return rows[0] || null;
}

export async function findPublishedMedia(id) {
  const [rows] = await dbPool.execute(
    `SELECT m.id, m.website_id, m.category, m.mime_type, m.size_bytes, m.storage_key, m.visibility,
            w.preview_password_enabled, w.preview_password_hash
     FROM website_media m
     JOIN websites w ON w.id = m.website_id
     WHERE m.id = ?
       AND w.status = 'published'
       AND (
         m.visibility = 'published'
         OR (w.published_config IS NOT NULL AND JSON_SEARCH(w.published_config, 'one', m.id) IS NOT NULL)
       )
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function setMediaVisibility(ids, websiteId, ownerId, visibility) {
  const cleanIds = [...new Set((ids || []).filter(Boolean))];
  if (!cleanIds.length) return;
  const placeholders = cleanIds.map(() => '?').join(',');
  await dbPool.execute(
    `UPDATE website_media SET visibility = ? WHERE website_id = ? AND owner_id = ? AND id IN (${placeholders})`,
    [visibility, websiteId, ownerId, ...cleanIds],
  );
}

export async function revokeWebsiteMediaVisibility(websiteId, ownerId) {
  await dbPool.execute(
    `UPDATE website_media SET visibility = 'private' WHERE website_id = ? AND owner_id = ?`,
    [websiteId, ownerId],
  );
}

export async function getUserStorageUsageBytes(ownerId) {
  const [rows] = await dbPool.execute(
    'SELECT COALESCE(SUM(size_bytes), 0) AS totalBytes FROM website_media WHERE owner_id = ?',
    [ownerId],
  );
  return Number(rows[0]?.totalBytes || 0);
}

export async function listWebsiteMediaKeysByOwner(websiteId, ownerId) {
  const [rows] = await dbPool.execute(
    `SELECT DISTINCT own.storage_key
     FROM website_media own
     WHERE own.website_id = ? AND own.owner_id = ? AND own.storage_key IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM website_media other_media
         WHERE other_media.storage_key = own.storage_key
           AND other_media.website_id <> own.website_id
       )`,
    [websiteId, ownerId],
  );
  return rows.map((r) => r.storage_key).filter(Boolean);
}

export async function deleteWebsiteMediaByOwner(id, ownerId) {
  const media = await findPrivateMedia(id, ownerId);
  if (!media) return null;
  const [publishedRows] = await dbPool.execute(
    `SELECT id FROM websites
     WHERE id = ? AND status = 'published'
       AND published_config IS NOT NULL
       AND JSON_SEARCH(published_config, 'one', ?) IS NOT NULL
     LIMIT 1`,
    [media.website_id, id],
  );
  if (publishedRows.length || media.visibility === 'published') {
    return { ...media, publishedProtected: true };
  }
  await dbPool.execute('DELETE FROM website_media WHERE id = ? AND owner_id = ?', [id, ownerId]);
  return media;
}
