import { dbPool } from '../config/database.js';
import { createMediaStorageAdapter } from './mediaStorageService.js';
import { revokeAllUserSessions } from './sessionService.js';
import { revokeWebsiteUnlocks } from './previewUnlockService.js';

/**
 * Permanently deletes an authenticated user's account, websites, media records,
 * Redis sessions, preview-unlock tokens, and (best-effort) stored media objects.
 */
export async function deleteUserAccount(userId, { storage = createMediaStorageAdapter(), db = dbPool, revokeSessions = revokeAllUserSessions, revokeUnlocks = revokeWebsiteUnlocks } = {}) {
  const [websites] = await db.execute(
    'SELECT id FROM websites WHERE owner_id = ?',
    [userId],
  );
  const [mediaRows] = await db.execute(
    'SELECT id, storage_key FROM website_media WHERE owner_id = ?',
    [userId],
  );

  let storageCleanupFailures = 0;
  for (const media of mediaRows) {
    try {
      await storage.remove(media.storage_key);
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
    deletedMedia: mediaRows.length,
    storageCleanupFailures,
  };
}
