import crypto from 'node:crypto';
import { dbPool } from '../config/database.js';
import { redis } from '../config/redis.js';
import { sendEmail, verificationEmail, passwordResetEmail } from './emailService.js';
import { updateUserPassword, findUserByEmail, setUserVerified } from '../models/userModel.js';
import { revokeAllUserSessions } from './sessionService.js';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_SECONDS = 60;

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function randomCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

export async function sendVerification(user, emailOverride = null) {
  const email = (emailOverride || user.email).trim().toLowerCase();
  const cooldownKey = `verify-cooldown:${user.id}:${email}`;
  if (await redis.get(cooldownKey)) {
    const error = new Error('Please wait before requesting another code');
    error.status = 429;
    error.code = 'VERIFY_RESEND_COOLDOWN';
    throw error;
  }

  const code = randomCode();
  const id = crypto.randomUUID();
  await dbPool.execute(
    'INSERT INTO email_verification_codes (id,user_id,email,code_hash,expires_at,resend_at) VALUES (?, ?, ?, ?, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 10 MINUTE), DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 60 SECOND))',
    [id, user.id, email, digest(code)],
  );
  await redis.set(cooldownKey, '1', 'EX', RESEND_COOLDOWN_SECONDS);
  if (env.localTestMode) {
    await redis.set(`dev-verification:${email}`, code, 'EX', 600);
  }

  const delivery = verificationEmail({ name: user.username, code });
  await sendEmail({ to: email, ...delivery });
  return { email, expiresInSeconds: OTP_TTL_MS / 1000 };
}

export async function verifyCode(userId, email, code) {
  const [rows] = await dbPool.execute(
    `SELECT id,code_hash,expires_at,consumed_at,attempts
     FROM email_verification_codes
     WHERE user_id=? AND email=? AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [userId, email.trim().toLowerCase()],
  );
  const record = rows[0];
  if (!record) {
    const error = new Error('The verification code is invalid or has already been used');
    error.status = 400; error.code = 'VERIFY_CODE_INVALID'; throw error;
  }
  if (record.attempts >= 5) {
    const error = new Error('Too many incorrect attempts. Request a new code');
    error.status = 429; error.code = 'VERIFY_ATTEMPT_LIMIT'; throw error;
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    const error = new Error('The verification code has expired');
    error.status = 400; error.code = 'VERIFY_CODE_EXPIRED'; throw error;
  }
  if (!crypto.timingSafeEqual(Buffer.from(record.code_hash, 'hex'), Buffer.from(digest(code), 'hex'))) {
    await dbPool.execute('UPDATE email_verification_codes SET attempts=attempts+1 WHERE id=?', [record.id]);
    const error = new Error('The verification code is incorrect');
    error.status = 400; error.code = 'VERIFY_CODE_INCORRECT'; throw error;
  }
  await dbPool.execute('UPDATE email_verification_codes SET consumed_at=CURRENT_TIMESTAMP(3) WHERE id=?', [record.id]);
  return setUserVerified(userId);
}

export async function requestPasswordReset(email) {
  const normalized = email.trim().toLowerCase();
  const user = await findUserByEmail(normalized);
  if (!user) return { delivered: true };
  const cooldownKey = `reset-cooldown:${user.id}`;
  if (await redis.get(cooldownKey)) return { delivered: true };

  const token = crypto.randomBytes(32).toString('base64url');
  await dbPool.execute(
    'INSERT INTO password_reset_codes (id,user_id,email,token_hash,expires_at) VALUES (?, ?, ?, ?, DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 30 MINUTE))',
    [crypto.randomUUID(), user.id, normalized, digest(token)],
  );
  await redis.set(cooldownKey, '1', 'EX', 60);
  if (env.localTestMode) {
    await redis.set(`dev-password-reset:${normalized}`, token, 'EX', 1800);
  }
  const delivery = passwordResetEmail({ name: user.username, token });
  await sendEmail({ to: normalized, ...delivery });
  return { delivered: true };
}

export async function resetPassword(token, password) {
  const tokenHash = digest(token);
  const [rows] = await dbPool.execute(
    `SELECT id,user_id,expires_at,consumed_at,attempts
     FROM password_reset_codes
     WHERE token_hash=? AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [tokenHash],
  );
  const record = rows[0];
  if (!record) {
    const error = new Error('The reset link is invalid or has already been used');
    error.status = 400; error.code = 'RESET_TOKEN_INVALID'; throw error;
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    const error = new Error('The reset link has expired');
    error.status = 400; error.code = 'RESET_TOKEN_EXPIRED'; throw error;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await updateUserPassword(record.user_id, passwordHash);
  await dbPool.execute('UPDATE password_reset_codes SET consumed_at=CURRENT_TIMESTAMP(3) WHERE id=?', [record.id]);
  await revokeAllUserSessions(record.user_id);
  return { userId: record.user_id };
}
