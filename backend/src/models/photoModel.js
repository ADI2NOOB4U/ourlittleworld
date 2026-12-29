import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

async function assertPhotoMediaOwnership(websiteId, ownerId, originalMediaId, variants = {}) {
  const mediaIds = [...new Set([originalMediaId, ...Object.values(variants || {})].filter((v) => typeof v === 'string' && v))];
  if (!mediaIds.length) return;
  const [rows] = await dbPool.execute(
    `SELECT id FROM website_media WHERE website_id = ? AND owner_id = ? AND id IN (${mediaIds.map(() => '?').join(',')})`,
    [websiteId, ownerId, ...mediaIds],
  );
  if (rows.length !== mediaIds.length) {
    const error = new Error('Photo media must belong to this website.');
    error.status = 400; error.code = 'INVALID_MEDIA_REFERENCE'; throw error;
  }
}

function parseVariants(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

export function formatPhoto(row) {
  if (!row) return null;
  const variants = parseVariants(row.variants_json);
  return {
    id: row.id,
    websiteId: row.website_id,
    originalMediaId: row.original_media_id || null,
    variants,
    title: row.title || '',
    caption: row.caption || '',
    description: row.description || '',
    altText: row.alt_text || '',
    collectionName: row.collection_name || 'memories',
    displayOrder: Number(row.display_order || 0),
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listPhotosByWebsite(websiteId, ownerId, { collection = null, limit = 100, offset = 0 } = {}) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const where = collection ? 'AND collection_name = ?' : '';
  const params = collection ? [websiteId, ownerId, collection] : [websiteId, ownerId];
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, owner_id, original_media_id, variants_json, title, caption, description,
            alt_text, collection_name, display_order, is_published, created_at, updated_at
     FROM website_photos
     WHERE website_id = ? AND owner_id = ? ${where}
     ORDER BY display_order ASC, created_at ASC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params,
  );
  return rows.map(formatPhoto);
}

export async function listPublishedPhotosByWebsite(websiteId, { collection = null, limit = 100, offset = 0 } = {}) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const where = collection ? 'AND collection_name = ?' : '';
  const params = collection ? [websiteId, collection] : [websiteId];
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, original_media_id, variants_json, title, caption, description,
            alt_text, collection_name, display_order, is_published, created_at, updated_at
     FROM website_photos
     WHERE website_id = ? AND is_published = 1 ${where}
     ORDER BY display_order ASC, created_at ASC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    params,
  );
  return rows.map(formatPhoto);
}

export async function findPhotoByOwner(photoId, websiteId, ownerId) {
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, owner_id, original_media_id, variants_json, title, caption, description,
            alt_text, collection_name, display_order, is_published, created_at, updated_at
     FROM website_photos
     WHERE id = ? AND website_id = ? AND owner_id = ?
     LIMIT 1`,
    [photoId, websiteId, ownerId],
  );
  return rows[0] ? formatPhoto(rows[0]) : null;
}

export async function createPhoto({
  websiteId,
  ownerId,
  originalMediaId = null,
  variants = {},
  title = '',
  caption = '',
  description = '',
  altText = '',
  collectionName = 'memories',
  displayOrder = null,
}) {
  await assertPhotoMediaOwnership(websiteId, ownerId, originalMediaId, variants);
  const id = crypto.randomUUID();
  let order = displayOrder;
  if (order === null || order === undefined) {
    const [maxRows] = await dbPool.execute(
      'SELECT COALESCE(MAX(display_order), -1) + 1 AS next_order FROM website_photos WHERE website_id = ? AND owner_id = ?',
      [websiteId, ownerId],
    );
    order = Number(maxRows[0]?.next_order || 0);
  }
  await dbPool.execute(
    `INSERT INTO website_photos
      (id, website_id, owner_id, original_media_id, variants_json, title, caption, description,
       alt_text, collection_name, display_order, is_published)
     VALUES (?, ?, ?, ?, CAST(? AS JSON), ?, ?, ?, ?, ?, ?, 0)`,
    [
      id, websiteId, ownerId, originalMediaId, JSON.stringify(variants || {}),
      title.slice(0, 160), caption.slice(0, 600), description || null,
      altText.slice(0, 255), collectionName.slice(0, 80), Number(order) || 0,
    ],
  );
  return findPhotoByOwner(id, websiteId, ownerId);
}

export async function updatePhotoByOwner(photoId, websiteId, ownerId, updates) {
  if (updates.originalMediaId !== undefined || updates.variants !== undefined) {
    await assertPhotoMediaOwnership(websiteId, ownerId, updates.originalMediaId || null, updates.variants || {});
  }
  const sets = [];
  const params = [];
  if (updates.originalMediaId !== undefined) { sets.push('original_media_id = ?'); params.push(updates.originalMediaId); }
  if (updates.variants !== undefined) { sets.push('variants_json = CAST(? AS JSON)'); params.push(JSON.stringify(updates.variants || {})); }
  if (updates.title !== undefined) { sets.push('title = ?'); params.push(String(updates.title).slice(0, 160)); }
  if (updates.caption !== undefined) { sets.push('caption = ?'); params.push(String(updates.caption).slice(0, 600)); }
  if (updates.description !== undefined) { sets.push('description = ?'); params.push(updates.description); }
  if (updates.altText !== undefined) { sets.push('alt_text = ?'); params.push(String(updates.altText).slice(0, 255)); }
  if (updates.collectionName !== undefined) { sets.push('collection_name = ?'); params.push(String(updates.collectionName).slice(0, 80)); }
  if (updates.displayOrder !== undefined) { sets.push('display_order = ?'); params.push(Number(updates.displayOrder) || 0); }
  if (!sets.length) return findPhotoByOwner(photoId, websiteId, ownerId);
  params.push(photoId, websiteId, ownerId);
  const [result] = await dbPool.execute(
    `UPDATE website_photos SET ${sets.join(', ')} WHERE id = ? AND website_id = ? AND owner_id = ?`,
    params,
  );
  return result.affectedRows === 1 ? findPhotoByOwner(photoId, websiteId, ownerId) : null;
}

export async function reorderPhotosByOwner(websiteId, ownerId, orderedIds) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    for (let i = 0; i < orderedIds.length; i += 1) {
      await conn.execute(
        'UPDATE website_photos SET display_order = ? WHERE id = ? AND website_id = ? AND owner_id = ?',
        [i, orderedIds[i], websiteId, ownerId],
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return listPhotosByWebsite(websiteId, ownerId);
}

export async function deletePhotoByOwner(photoId, websiteId, ownerId) {
  const [result] = await dbPool.execute(
    'DELETE FROM website_photos WHERE id = ? AND website_id = ? AND owner_id = ?',
    [photoId, websiteId, ownerId],
  );
  return result.affectedRows === 1;
}

export async function syncPublishedPhotos(websiteId, ownerId, isPublished) {
  await dbPool.execute(
    'UPDATE website_photos SET is_published = ? WHERE website_id = ? AND owner_id = ?',
    [isPublished ? 1 : 0, websiteId, ownerId],
  );
}
