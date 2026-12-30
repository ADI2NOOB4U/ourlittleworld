import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dbPool } from '../config/database.js';
import { createMediaStorageAdapter } from './mediaStorageService.js';
import { env } from '../config/env.js';
import { revokeAllUserSessions } from './sessionService.js';
import { revokeWebsiteUnlocks } from './previewUnlockService.js';

const storageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../storage');

/**
 * Permanently deletes an authenticated user's account, websites, media records,
 * Redis sessions, preview-unlock tokens, and (best-effort) stored media objects.
 */
export async function deleteUserAccount(userId, { storage = createMediaStorageAdapter(env.storage, storageRoot), db = dbPool, revokeSessions = revokeAllUserSessions, revokeUnlocks = revokeWebsiteUnlocks } = {}) {
  const [websites] = await db.execute(
    'SELECT id FROM websites WHERE owner_id = ?',
    [userId],
  );
  const [mediaRows] = await db.execute(
    'SELECT id, storage_key FROM website_media WHERE owner_id = ?',
    [userId],
  );
  let deletionJobs = [];
  let hasDeletionJobsTable = true;
  try {
    const [jobRows] = await db.execute(
      'SELECT storage_keys FROM website_deletion_jobs WHERE owner_id = ?',
      [userId],
    );
    deletionJobs = Array.isArray(jobRows) ? jobRows : [];
  } catch (error) {
    if (error?.code !== 'ER_NO_SUCH_TABLE' && error?.code !== 'ER_BAD_TABLE_ERROR') throw error;
    hasDeletionJobsTable = false;
  }
  const queuedKeys = deletionJobs.flatMap((job) => {
    const keys = typeof job.storage_keys === 'string' ? JSON.parse(job.storage_keys) : job.storage_keys;
    return Array.isArray(keys) ? keys : [];
  });
  const storageKeys = [...new Set([...mediaRows.map((row) => row.storage_key), ...queuedKeys].filter(Boolean))];

  let storageCleanupFailures = 0;
  for (const storageKey of storageKeys) {
    try {
      await storage.remove(storageKey);
    } catch {
      storageCleanupFailures += 1;
    }
  }

  for (const site of websites) {
    await revokeUnlocks(site.id).catch(() => {});
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('DELETE FROM website_media WHERE owner_id = ?', [userId]);
    await conn.execute('DELETE FROM websites WHERE owner_id = ?', [userId]);
    if (hasDeletionJobsTable) {
      await conn.execute('DELETE FROM website_deletion_jobs WHERE owner_id = ?', [userId]);
    }
    await conn.execute('DELETE FROM users WHERE id = ?', [userId]);
    await conn.commit();
  } catch (error) {
    await conn.rollback().catch(() => {});
    throw error;
  } finally {
    conn.release();
  }

  await revokeSessions(userId).catch(() => {});

  return {
    deleted: true,
    deletedWebsites: websites.length,
    deletedMedia: storageKeys.length,
    storageCleanupFailures,
  };
}
