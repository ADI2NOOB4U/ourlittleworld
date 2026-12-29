import { dbPool } from '../config/database.js';
import { createMediaStorageAdapter } from './mediaStorageService.js';

export const IMAGE_RETENTION_DAYS = 10;
export const IMAGE_RETENTION_MS = IMAGE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function computeImageExpiry(createdAt) {
  const baseMs = createdAt ? new Date(createdAt).getTime() : Date.now();
  if (!Number.isFinite(baseMs)) return null;
  return new Date(baseMs + IMAGE_RETENTION_MS).toISOString();
}

export function isNotFoundError(err) {
  return Boolean(
    err?.code === 'ENOENT'
    || err?.name === 'NoSuchKey'
    || err?.name === 'NotFound'
    || err?.$metadata?.httpStatusCode === 404,
  );
}

export function isRetentionExempt(row) {
  return Boolean(
    row?.media_purpose === 'handwritten_letter'
    || row?.media_purpose === 'voice_note'
    || row?.category === 'documents'
    || row?.category === 'voice-notes',
  );
}

/**
 * Deletes images older than IMAGE_RETENTION_DAYS (10 days) from both storage
 * and database. Handwritten letter keepsakes (media_purpose = 'handwritten_letter')
 * and documents are explicitly exempt and retained until creator deletes them.
 * If storage deletion fails with a non-404 error, the DB record is retained so
 * the next scheduled run retries safely.
 */
export async function cleanupExpiredImages({
  db = dbPool,
  storage = createMediaStorageAdapter(),
  now = new Date(),
  batchLimit = 100,
} = {}) {
  const cutoffIso = new Date(now.getTime() - IMAGE_RETENTION_MS)
    .toISOString()
    .slice(0, 23)
    .replace('T', ' ');

  let rows;
  try {
    [rows] = await db.execute(
      `SELECT id, website_id, owner_id, storage_key, original_name, media_purpose, created_at
       FROM website_media
       WHERE category = 'images' AND created_at <= ?
         AND (media_purpose IS NULL OR media_purpose <> 'handwritten_letter')
       ORDER BY created_at ASC
       LIMIT ?`,
      [cutoffIso, batchLimit],
    );
  } catch (err) {
    if (err?.code !== 'ER_BAD_FIELD_ERROR') throw err;
    // Pre-migration 015 fallback when media_purpose column does not exist yet
    [rows] = await db.execute(
      `SELECT id, website_id, owner_id, storage_key, original_name, created_at
       FROM website_media
       WHERE category = 'images' AND created_at <= ?
       ORDER BY created_at ASC
       LIMIT ?`,
      [cutoffIso, batchLimit],
    );
  }

  let deleted = 0;
  let failed = 0;
  const deletedIds = [];

  for (const row of rows) {
    if (isRetentionExempt(row)) continue;
    try {
      await storage.remove(row.storage_key);
    } catch (err) {
      if (!isNotFoundError(err)) {
        failed += 1;
        continue;
      }
    }
    try {
      await db.execute('DELETE FROM website_media WHERE id = ?', [row.id]);
      deleted += 1;
      deletedIds.push(row.id);
    } catch {
      failed += 1;
    }
  }

  return { scanned: rows.length, deleted, failed, deletedIds, cutoff: cutoffIso };
}

/**
 * Single-instance in-process scheduler guard.
 * Note: If scaling beyond 1 backend instance, acquire a Redis distributed lock
 * (e.g. SET retention:lock 1 NX PX <ttl>) before calling cleanupExpiredImages().
 */
export function startMediaRetentionScheduler({ intervalMs = 6 * 60 * 60 * 1000 } = {}) {
  let running = false;
  const runOnce = async () => {
    if (running) return;
    running = true;
    try {
      const result = await cleanupExpiredImages();
      if (result.deleted > 0 || result.failed > 0) {
        console.log(JSON.stringify({ level: 'info', event: 'image_retention_cleanup', ...result }));
      }
    } catch (error) {
      console.error(JSON.stringify({ level: 'error', event: 'image_retention_cleanup_error', message: error?.message || 'unknown' }));
    } finally {
      running = false;
    }
  };
  const timer = setInterval(runOnce, intervalMs);
  timer.unref?.();
  return { stop: () => clearInterval(timer), runOnce };
}
