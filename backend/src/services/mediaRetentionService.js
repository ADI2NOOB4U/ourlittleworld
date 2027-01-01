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
    !row?.retention_expires_at
    || row?.retention_policy === 'permanent'
    || row?.media_purpose === 'handwritten_letter'
    || row?.media_purpose === 'voice_note'
    || row?.category === 'documents'
    || row?.category === 'voice-notes',
  );
}

/**
 * Deletes ONLY explicitly expiring media whose retention_expires_at timestamp has passed
 * (and skips any keepsake media or items still protected as permanent).
 * Ordinary Our Story, Memories, handwritten letters, and voice notes are retained permanently
 * by default unless the creator explicitly selects an expiration policy.
 */
export async function cleanupExpiredImages({
  db = dbPool,
  storage = createMediaStorageAdapter(),
  now = new Date(),
  batchLimit = 100,
} = {}) {
  const cutoffIso = new Date(now.getTime())
    .toISOString()
    .slice(0, 23)
    .replace('T', ' ');
  const safeBatchLimit = Math.min(500, Math.max(1, Number.parseInt(batchLimit, 10) || 100));

  let rows;
  try {
    [rows] = await db.execute(
      `SELECT id, website_id, owner_id, storage_key, original_name, media_purpose, category, retention_expires_at, created_at
       FROM website_media
       WHERE retention_expires_at IS NOT NULL
         AND retention_expires_at <= ?
         AND (media_purpose IS NULL OR media_purpose NOT IN ('handwritten_letter', 'voice_note'))
       ORDER BY retention_expires_at ASC
       LIMIT ${safeBatchLimit}`,
      [cutoffIso],
    );
  } catch (err) {
    if (err?.code === 'ER_BAD_FIELD_ERROR' || err?.code === 'ER_NO_SUCH_TABLE') {
      console.error(JSON.stringify({
        level: 'error',
        event: 'image_retention_aborted_migration_015_required',
        code: err.code,
        message: 'Refusing to delete media because retention schema columns are missing (apply migrations 013, 015, and 017 first).',
      }));
      return {
        scanned: 0,
        deleted: 0,
        failed: 0,
        deletedIds: [],
        aborted: true,
        reason: 'MIGRATION_015_REQUIRED',
        cutoff: cutoffIso,
      };
    }
    throw err;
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
      if (result.aborted) {
        console.error(JSON.stringify({ level: 'error', event: 'image_retention_cleanup_aborted', ...result }));
      } else if (result.deleted > 0 || result.failed > 0) {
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
