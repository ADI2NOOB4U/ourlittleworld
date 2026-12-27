import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';
import { findUserByEmail, findUserByGoogleSubject, setUserVerified, linkGoogleSubject } from '../models/userModel.js';

export async function resolveGoogleIdentity(identity) {
  const existingBySubject = await findUserByGoogleSubject(identity.subject);
  if (existingBySubject) return { user: existingBySubject, linked: false };

  const existingByEmail = await findUserByEmail(identity.email);
  if (existingByEmail) {
    return {
      conflict: true,
      userId: existingByEmail.id,
      email: existingByEmail.email,
      message: 'An account with this email already exists. Sign in with your password, then explicitly link Google.',
    };
  }

  const id = crypto.randomUUID();
  await dbPool.execute(
    "INSERT INTO users (id,username,email,password_hash,email_verified,google_subject,auth_provider,verified_at,account_status) VALUES (?, ?, ?, '', 1, ?, 'google', CURRENT_TIMESTAMP(3), 'active')",
    [id, identity.name.slice(0, 40), identity.email, identity.subject],
  );
  const user = await findUserByGoogleSubject(identity.subject);
  return { user, linked: true };
}

export async function linkGoogleToAuthenticatedUser(user, identity) {
  if (user.email !== identity.email) {
    const error = new Error('Google email must match the signed-in account email');
    error.status = 409;
    error.code = 'GOOGLE_EMAIL_MISMATCH';
    throw error;
  }
  const other = await findUserByGoogleSubject(identity.subject);
  if (other && other.id !== user.id) {
    const error = new Error('This Google account is already linked to another creator');
    error.status = 409;
    error.code = 'GOOGLE_SUBJECT_LINKED';
    throw error;
  }
  await linkGoogleSubject(user.id, identity.subject);
  await setUserVerified(user.id);
  return findUserByGoogleSubject(identity.subject);
}
