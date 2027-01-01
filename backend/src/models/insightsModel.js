import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

export const ALLOWED_INSIGHT_EVENTS = new Set([
  'page_opened',
  'passcode_unlocked',
  'interaction',
  'audio_started',
  'audio_completed',
]);

export const ALLOWED_REACTIONS = new Set([
  'love',
  'touched',
  'beautiful',
  'hugs',
  'magical',
]);

export async function recordInsightEvent({ websiteId, eventType, pageId = null, db = dbPool }) {
  const safeType = String(eventType || '').trim();
  if (!ALLOWED_INSIGHT_EVENTS.has(safeType)) {
    const err = new Error('Unsupported insight event type.');
    err.status = 400;
    err.code = 'INVALID_EVENT_TYPE';
    throw err;
  }
  const safePage = typeof pageId === 'string' && pageId.trim() ? pageId.trim().slice(0, 64) : null;
  const id = crypto.randomUUID();
  await db.execute(
    'INSERT INTO website_insights_events (id, website_id, event_type, page_id) VALUES (?, ?, ?, ?)',
    [id, websiteId, safeType, safePage],
  );
  return { id, eventType: safeType, pageId: safePage };
}

export async function recordReaction({ websiteId, reactionKey, db = dbPool }) {
  const safeKey = String(reactionKey || '').trim().toLowerCase();
  if (!ALLOWED_REACTIONS.has(safeKey)) {
    const err = new Error('Unsupported reaction.');
    err.status = 400;
    err.code = 'INVALID_REACTION';
    throw err;
  }
  const id = crypto.randomUUID();
  await db.execute(
    'INSERT INTO website_reactions (id, website_id, reaction_key) VALUES (?, ?, ?)',
    [id, websiteId, safeKey],
  );
  return { id, reactionKey: safeKey };
}

export async function createReply({ websiteId, senderName = '', message = '', db = dbPool }) {
  const cleanName = String(senderName || '').trim().slice(0, 80);
  const cleanMessage = String(message || '').trim();
  if (!cleanMessage || cleanMessage.length > 600) {
    const err = new Error('Reply message must be between 1 and 600 characters.');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  const id = crypto.randomUUID();
  await db.execute(
    'INSERT INTO website_replies (id, website_id, sender_name, message) VALUES (?, ?, ?, ?)',
    [id, websiteId, cleanName, cleanMessage],
  );
  return { id, created: true };
}

export async function getWebsiteInsightsSummary({ websiteId, db = dbPool }) {
  const [eventRows] = await db.execute(
    'SELECT event_type, COUNT(*) AS cnt FROM website_insights_events WHERE website_id = ? GROUP BY event_type',
    [websiteId],
  );
  const counts = {
    page_opened: 0,
    passcode_unlocked: 0,
    interaction: 0,
    audio_started: 0,
    audio_completed: 0,
  };
  for (const row of eventRows || []) {
    if (row.event_type in counts) counts[row.event_type] = Number(row.cnt || 0);
  }

  const [reactionRows] = await db.execute(
    'SELECT reaction_key, COUNT(*) AS cnt FROM website_reactions WHERE website_id = ? GROUP BY reaction_key',
    [websiteId],
  );
  const reactions = { love: 0, touched: 0, beautiful: 0, hugs: 0, magical: 0 };
  let totalReactions = 0;
  for (const row of reactionRows || []) {
    if (row.reaction_key in reactions) {
      const c = Number(row.cnt || 0);
      reactions[row.reaction_key] = c;
      totalReactions += c;
    }
  }

  const [replyRows] = await db.execute(
    'SELECT id, sender_name, message, is_read, created_at FROM website_replies WHERE website_id = ? ORDER BY created_at DESC LIMIT 100',
    [websiteId],
  );

  return {
    websiteId,
    visits: counts.page_opened,
    unlocks: counts.passcode_unlocked,
    interactions: counts.interaction,
    audioStarted: counts.audio_started,
    audioCompleted: counts.audio_completed,
    totalReactions,
    reactions,
    replies: (replyRows || []).map((r) => ({
      id: r.id,
      senderName: r.sender_name || '',
      message: r.message || '',
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    })),
  };
}

export async function deleteReplyById({ websiteId, replyId, db = dbPool }) {
  const [result] = await db.execute(
    'DELETE FROM website_replies WHERE id = ? AND website_id = ?',
    [replyId, websiteId],
  );
  return result?.affectedRows === 1;
}
