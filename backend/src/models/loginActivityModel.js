import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

const ALLOWED_EVENTS = new Set([
  'login_success',
  'login_failed',
  'google_login_success',
  'logout',
  'password_reset',
  'session_revoked',
]);

export async function recordLoginActivity({
  userId = null,
  email = '',
  eventType,
  ipAddress = null,
  userAgent = null,
  failureReason = null,
  db = dbPool,
}) {
  if (!ALLOWED_EVENTS.has(eventType)) return;
  const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 255);
  const cleanIp = ipAddress ? String(ipAddress).slice(0, 64) : null;
  const cleanUa = userAgent ? String(userAgent).slice(0, 255) : null;
  const cleanReason = failureReason ? String(failureReason).slice(0, 64) : null;

  await db.execute(
    `INSERT INTO login_activity (id, user_id, email, event_type, ip_address, user_agent, failure_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), userId || null, cleanEmail, eventType, cleanIp, cleanUa, cleanReason],
  );
}

export async function updateUserLastLogin(userId, db = dbPool) {
  if (!userId) return;
  await db.execute(
    'UPDATE users SET last_login_at = CURRENT_TIMESTAMP(3) WHERE id = ?',
    [userId],
  );
}

export async function listAdminUsers({ page = 1, limit = 25, search = '', db = dbPool } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 25));
  const offset = (safePage - 1) * safeLimit;
  const cleanSearch = String(search || '').trim().toLowerCase();

  const where = cleanSearch ? 'WHERE LOWER(email) LIKE ?' : '';
  const params = cleanSearch ? [`%${cleanSearch}%`] : [];

  const [countRows] = await db.execute(`SELECT COUNT(*) AS total FROM users ${where}`, params);
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await db.execute(
    `SELECT id, username, email, auth_provider, email_verified, account_status, created_at, last_login_at
     FROM users ${where}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset],
  );

  return {
    users: rows.map((r) => ({
      id: r.id,
      username: r.username,
      email: r.email,
      authProvider: r.auth_provider || 'password',
      emailVerified: Boolean(r.email_verified),
      accountStatus: r.account_status,
      createdAt: r.created_at,
      lastLoginAt: r.last_login_at || null,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function listLoginActivity({ page = 1, limit = 50, email = '', eventType = '', db = dbPool } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
  const offset = (safePage - 1) * safeLimit;

  const clauses = [];
  const params = [];
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail) {
    clauses.push('LOWER(email) LIKE ?');
    params.push(`%${cleanEmail}%`);
  }
  const cleanType = String(eventType || '').trim();
  if (cleanType && ALLOWED_EVENTS.has(cleanType)) {
    clauses.push('event_type = ?');
    params.push(cleanType);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const [countRows] = await db.execute(`SELECT COUNT(*) AS total FROM login_activity ${where}`, params);
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await db.execute(
    `SELECT id, user_id, email, event_type, ip_address, user_agent, failure_reason, created_at
     FROM login_activity ${where}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset],
  );

  return {
    events: rows.map((r) => ({
      id: r.id,
      userId: r.user_id || null,
      email: r.email,
      eventType: r.event_type,
      ipAddress: r.ip_address || null,
      userAgent: r.user_agent || null,
      failureReason: r.failure_reason || null,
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
