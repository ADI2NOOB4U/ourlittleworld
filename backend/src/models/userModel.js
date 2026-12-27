import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';

export async function findUserByEmail(email) {
  const [rows] = await dbPool.execute(
    'SELECT id, username, email, password_hash, email_verified, legacy_account, google_subject, auth_provider, verified_at, account_status, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const [rows] = await dbPool.execute(
    'SELECT id, username, email, email_verified, legacy_account, google_subject, auth_provider, verified_at, account_status, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

export async function createUser({ username, email, passwordHash }) {
  const id = crypto.randomUUID();
  try {
    await dbPool.execute(
      'INSERT INTO users (id, username, email, password_hash, email_verified, account_status) VALUES (?, ?, ?, ?, 0, ?) ',
      [id, username, email, passwordHash, 'active'],
    );
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      const duplicateError = new Error('An account with that email already exists');
      duplicateError.status = 409;
      duplicateError.code = 'EMAIL_IN_USE';
      throw duplicateError;
    }
    throw error;
  }
  return findUserById(id);
}

export async function findUserByGoogleSubject(subject) {
  const [rows] = await dbPool.execute(
    'SELECT id, username, email, password_hash, email_verified, legacy_account, google_subject, auth_provider, verified_at, account_status, created_at, updated_at FROM users WHERE google_subject = ? LIMIT 1',
    [subject],
  );
  return rows[0] || null;
}

export async function setUserVerified(id, { googleSubject = null } = {}) {
  if (googleSubject) {
    await dbPool.execute(
      "UPDATE users SET email_verified=1, google_subject=?, auth_provider='google', verified_at=CURRENT_TIMESTAMP(3) WHERE id=?",
      [googleSubject, id],
    );
  } else {
    await dbPool.execute(
      'UPDATE users SET email_verified=1, legacy_account=0, verified_at=CURRENT_TIMESTAMP(3) WHERE id=?',
      [id],
    );
  }
  return findUserById(id);
}

export async function linkGoogleSubject(id, googleSubject) {
  await dbPool.execute(
    "UPDATE users SET google_subject=?, legacy_account=0, auth_provider=CASE WHEN auth_provider='password' THEN 'linked' ELSE auth_provider END WHERE id=?",
    [googleSubject, id],
  );
  return findUserById(id);
}

export async function updateUserPassword(id, passwordHash) {
  await dbPool.execute('UPDATE users SET password_hash=? WHERE id=?', [passwordHash, id]);
}

export async function updateUserEmail(id, email) {
  await dbPool.execute(
    'UPDATE users SET email=?, email_verified=0, verified_at=NULL WHERE id=?',
    [email, id],
  );
  return findUserById(id);
}
