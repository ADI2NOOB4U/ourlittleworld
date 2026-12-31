import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

export const MAX_TRACKS_PER_WEBSITE = 10;

async function assertTrackMediaOwnership(websiteId, ownerId, ids) {
  const mediaIds = [...new Set(ids.filter(Boolean))];
  if (!mediaIds.length) return;
  const [rows] = await dbPool.execute(
    `SELECT id FROM website_media WHERE website_id = ? AND owner_id = ? AND id IN (${mediaIds.map(() => '?').join(',')})`,
    [websiteId, ownerId, ...mediaIds],
  );
  if (rows.length !== mediaIds.length) {
    const error = new Error('Track media must belong to this website.');
    error.status = 400; error.code = 'INVALID_MEDIA_REFERENCE'; throw error;
  }
}

export function formatTrack(row) {
  if (!row) return null;
  return {
    id: row.id,
    websiteId: row.website_id,
    sourceType: row.source_type,
    audioMediaId: row.audio_media_id || null,
    coverMediaId: row.cover_media_id || null,
    externalUrl: row.external_url || '',
    title: row.title || 'Untitled track',
    artist: row.artist || '',
    description: row.description || '',
    durationSeconds: row.duration_seconds !== null && row.duration_seconds !== undefined ? Number(row.duration_seconds) : null,
    trackOrder: Number(row.track_order || 0),
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listTracksByWebsite(websiteId, ownerId, { limit = 50, offset = 0 } = {}) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, owner_id, source_type, audio_media_id, cover_media_id, external_url,
            title, artist, description, duration_seconds, track_order, is_published, created_at, updated_at
     FROM website_tracks
     WHERE website_id = ? AND owner_id = ?
     ORDER BY track_order ASC, created_at ASC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    [websiteId, ownerId],
  );
  return rows.map(formatTrack);
}

export async function listPublishedTracksByWebsite(websiteId, { limit = 100, offset = 0 } = {}) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, source_type, audio_media_id, cover_media_id, external_url,
            title, artist, description, duration_seconds, track_order, is_published, created_at, updated_at
     FROM website_tracks
     WHERE website_id = ? AND is_published = 1
     ORDER BY track_order ASC, created_at ASC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    [websiteId],
  );
  return rows.map(formatTrack);
}

export async function findTrackByOwner(trackId, websiteId, ownerId) {
  const [rows] = await dbPool.execute(
    `SELECT id, website_id, owner_id, source_type, audio_media_id, cover_media_id, external_url,
            title, artist, description, duration_seconds, track_order, is_published, created_at, updated_at
     FROM website_tracks
     WHERE id = ? AND website_id = ? AND owner_id = ?
     LIMIT 1`,
    [trackId, websiteId, ownerId],
  );
  return rows[0] ? formatTrack(rows[0]) : null;
}

export async function createTrack({
  websiteId,
  ownerId,
  sourceType = 'uploaded_mp3',
  audioMediaId = null,
  coverMediaId = null,
  externalUrl = null,
  title = 'Untitled track',
  artist = '',
  description = '',
  durationSeconds = null,
  trackOrder = null,
}) {
  await assertTrackMediaOwnership(websiteId, ownerId, [audioMediaId, coverMediaId]);
  const [countRows] = await dbPool.execute(
    'SELECT COUNT(*) AS cnt, COALESCE(MAX(track_order), -1) + 1 AS next_order FROM website_tracks WHERE website_id = ? AND owner_id = ?',
    [websiteId, ownerId],
  );
  if (Number(countRows[0]?.cnt || 0) >= MAX_TRACKS_PER_WEBSITE) {
    const error = new Error('You can add up to 10 songs per website. Remove a song before adding another.');
    error.status = 409;
    error.code = 'WEBSITE_TRACK_LIMIT';
    throw error;
  }
  const id = crypto.randomUUID();
  let order = trackOrder;
  if (order === null || order === undefined) {
    order = Number(countRows[0]?.next_order || 0);
  }
  await dbPool.execute(
    `INSERT INTO website_tracks
      (id, website_id, owner_id, source_type, audio_media_id, cover_media_id, external_url,
       title, artist, description, duration_seconds, track_order, is_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      id, websiteId, ownerId, sourceType, audioMediaId, coverMediaId, externalUrl,
      title.slice(0, 160), artist.slice(0, 160), description.slice(0, 600),
      durationSeconds, Number(order) || 0,
    ],
  );
  return findTrackByOwner(id, websiteId, ownerId);
}

export async function updateTrackByOwner(trackId, websiteId, ownerId, updates) {
  await assertTrackMediaOwnership(websiteId, ownerId, [updates.audioMediaId, updates.coverMediaId]);
  const map = {
    audio_media_id: updates.audioMediaId,
    cover_media_id: updates.coverMediaId,
    external_url: updates.externalUrl,
    title: updates.title !== undefined ? String(updates.title).slice(0, 160) : undefined,
    artist: updates.artist !== undefined ? String(updates.artist).slice(0, 160) : undefined,
    description: updates.description !== undefined ? String(updates.description).slice(0, 600) : undefined,
    duration_seconds: updates.durationSeconds,
    track_order: updates.trackOrder,
  };
  const sets = [];
  const params = [];
  for (const [col, val] of Object.entries(map)) {
    if (val !== undefined) {
      sets.push(`${col} = ?`);
      params.push(val);
    }
  }
  if (!sets.length) return findTrackByOwner(trackId, websiteId, ownerId);
  params.push(trackId, websiteId, ownerId);
  const [result] = await dbPool.execute(
    `UPDATE website_tracks SET ${sets.join(', ')} WHERE id = ? AND website_id = ? AND owner_id = ?`,
    params,
  );
  return result.affectedRows === 1 ? findTrackByOwner(trackId, websiteId, ownerId) : null;
}

export async function reorderTracksByOwner(websiteId, ownerId, orderedIds) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    for (let i = 0; i < orderedIds.length; i += 1) {
      await conn.execute(
        'UPDATE website_tracks SET track_order = ? WHERE id = ? AND website_id = ? AND owner_id = ?',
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
  return listTracksByWebsite(websiteId, ownerId);
}

export async function deleteTrackByOwner(trackId, websiteId, ownerId) {
  const [result] = await dbPool.execute(
    'DELETE FROM website_tracks WHERE id = ? AND website_id = ? AND owner_id = ?',
    [trackId, websiteId, ownerId],
  );
  return result.affectedRows === 1;
}

export async function syncPublishedTracks(websiteId, ownerId, isPublished) {
  await dbPool.execute(
    'UPDATE website_tracks SET is_published = ? WHERE website_id = ? AND owner_id = ?',
    [isPublished ? 1 : 0, websiteId, ownerId],
  );
}
