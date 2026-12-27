import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';
import { formatTrack } from './trackModel.js';

export const MAX_TRACKS_PER_PAGE = 5;

function formatAssignmentRow(row) {
  return {
    assignmentId: row.assignment_id,
    pageId: row.page_id,
    displayPosition: Number(row.display_position || 0),
    isPublished: Boolean(row.assignment_published),
    assignedAt: row.assignment_created_at,
    track: formatTrack(row),
  };
}

export async function listPageTrackAssignments(websiteId, ownerId, pageId) {
  const [rows] = await dbPool.execute(
    `SELECT a.id AS assignment_id, a.page_id, a.display_position,
            a.is_published AS assignment_published, a.created_at AS assignment_created_at,
            t.id, t.website_id, t.owner_id, t.source_type, t.audio_media_id, t.cover_media_id,
            t.external_url, t.title, t.artist, t.description, t.duration_seconds, t.track_order,
            t.is_published, t.created_at, t.updated_at
     FROM website_track_assignments a
     JOIN website_tracks t ON t.id = a.track_id
     WHERE a.website_id = ? AND a.owner_id = ? AND a.page_id = ?
     ORDER BY a.display_position ASC, a.created_at ASC`,
    [websiteId, ownerId, pageId],
  );
  return rows.map(formatAssignmentRow);
}

export async function listPublishedPageTrackAssignments(websiteId, pageId) {
  const [rows] = await dbPool.execute(
    `SELECT a.id AS assignment_id, a.page_id, a.display_position,
            a.is_published AS assignment_published, a.created_at AS assignment_created_at,
            t.id, t.website_id, t.source_type, t.audio_media_id, t.cover_media_id,
            t.external_url, t.title, t.artist, t.description, t.duration_seconds, t.track_order,
            t.is_published, t.created_at, t.updated_at
     FROM website_track_assignments a
     JOIN website_tracks t ON t.id = a.track_id
     WHERE a.website_id = ? AND a.page_id = ? AND a.is_published = 1
     ORDER BY a.display_position ASC, a.created_at ASC`,
    [websiteId, pageId],
  );
  return rows.map(formatAssignmentRow);
}

/**
 * Concurrency-safe assignment of an existing owned track to a specific page/section.
 * Locks the parent website row FOR UPDATE inside a transaction so simultaneous requests
 * cannot bypass the strict 5-track-per-page limit.
 */
export async function assignTrackToPage({ websiteId, ownerId, pageId, trackId }) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();

    // Serialize concurrent assignments to the same website/page
    const [wsRows] = await conn.execute(
      'SELECT id FROM websites WHERE id = ? AND owner_id = ? FOR UPDATE',
      [websiteId, ownerId],
    );
    if (!wsRows.length) {
      await conn.rollback();
      return { error: 'WEBSITE_NOT_FOUND', status: 404, message: 'Website not found' };
    }

    // Verify track belongs to this exact creator and website
    const [trackRows] = await conn.execute(
      'SELECT id FROM website_tracks WHERE id = ? AND website_id = ? AND owner_id = ? LIMIT 1',
      [trackId, websiteId, ownerId],
    );
    if (!trackRows.length) {
      await conn.rollback();
      return { error: 'TRACK_NOT_FOUND', status: 404, message: 'Track not found on this website' };
    }

    // Check duplicate assignment on this page
    const [dupRows] = await conn.execute(
      'SELECT id FROM website_track_assignments WHERE website_id = ? AND page_id = ? AND track_id = ? LIMIT 1',
      [websiteId, pageId, trackId],
    );
    if (dupRows.length) {
      await conn.rollback();
      return { error: 'DUPLICATE_ASSIGNMENT', status: 409, message: 'This song is already assigned to this page.' };
    }

    // Enforce strict 5-track limit per page
    const [countRows] = await conn.execute(
      'SELECT COUNT(*) AS cnt, COALESCE(MAX(display_position), -1) + 1 AS next_pos FROM website_track_assignments WHERE website_id = ? AND page_id = ?',
      [websiteId, pageId],
    );
    const currentCount = Number(countRows[0]?.cnt || 0);
    if (currentCount >= MAX_TRACKS_PER_PAGE) {
      await conn.rollback();
      return {
        error: 'PAGE_TRACK_LIMIT',
        status: 409,
        message: "You've reached the 5-song limit for this page. Remove a song to add another.",
      };
    }

    const assignmentId = crypto.randomUUID();
    const nextPos = Number(countRows[0]?.next_pos || 0);
    await conn.execute(
      `INSERT INTO website_track_assignments
        (id, website_id, owner_id, page_id, track_id, display_position, is_published)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [assignmentId, websiteId, ownerId, pageId, trackId, nextPos],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err?.code === 'ER_DUP_ENTRY') {
      return { error: 'DUPLICATE_ASSIGNMENT', status: 409, message: 'This song is already assigned to this page.' };
    }
    throw err;
  } finally {
    conn.release();
  }

  const assignments = await listPageTrackAssignments(websiteId, ownerId, pageId);
  return { ok: true, assignments };
}

export async function removeTrackFromPage({ websiteId, ownerId, pageId, trackId }) {
  const [result] = await dbPool.execute(
    'DELETE FROM website_track_assignments WHERE website_id = ? AND owner_id = ? AND page_id = ? AND track_id = ?',
    [websiteId, ownerId, pageId, trackId],
  );
  return result.affectedRows === 1;
}

export async function reorderPageTracks({ websiteId, ownerId, pageId, orderedTrackIds }) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    for (let i = 0; i < orderedTrackIds.length; i += 1) {
      await conn.execute(
        `UPDATE website_track_assignments
         SET display_position = ?
         WHERE website_id = ? AND owner_id = ? AND page_id = ? AND track_id = ?`,
        [i, websiteId, ownerId, pageId, orderedTrackIds[i]],
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return listPageTrackAssignments(websiteId, ownerId, pageId);
}

export async function syncPublishedPageAssignments(websiteId, ownerId, isPublished) {
  await dbPool.execute(
    'UPDATE website_track_assignments SET is_published = ? WHERE website_id = ? AND owner_id = ?',
    [isPublished ? 1 : 0, websiteId, ownerId],
  );
}
