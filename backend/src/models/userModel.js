import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

export async function findUserByEmail(email) {
  const [rows] = await dbPool.execute(
    'SELECT id, username, email, password_hash, email_verified, account_status, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const [rows] = await dbPool.execute(
    'SELECT id, username, email, email_verified, account_status, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

export async function createUser({ username, email, passwordHash }) {
  const id = crypto.randomUUID();
  await dbPool.execute(
    'INSERT INTO users (id, username, email, password_hash, email_verified, account_status) VALUES (?, ?, ?, ?, 0, ?)',
    [id, username, email, passwordHash, 'active'],
  );
  return findUserById(id);
}
