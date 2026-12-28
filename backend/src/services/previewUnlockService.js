import crypto from 'node:crypto';
import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

export const PREVIEW_UNLOCK_TTL_SECONDS = 6 * 60 * 60; // 6 hours
const VERSION_PREFIX = 'preview-unlock-ver:';
const TOKEN_PREFIX = 'preview-unlock-tok:';

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function unlockCookieName(websiteId) {
  const safeId = String(websiteId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `olw_wu_${safeId}`;
}

export function previewUnlockCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/api/public/media',
    maxAge: PREVIEW_UNLOCK_TTL_SECONDS * 1000,
  };
}

export async function issuePreviewUnlock(websiteId, client = redis) {
  if (!websiteId) throw new Error('websiteId is required');
  const verKey = `${VERSION_PREFIX}${websiteId}`;
  const currentVer = (await client.get(verKey)) || '1';
  const token = crypto.randomBytes(32).toString('base64url');
  const tokKey = `${TOKEN_PREFIX}${websiteId}:${hashToken(token)}`;
  await client.set(tokKey, String(currentVer), 'EX', PREVIEW_UNLOCK_TTL_SECONDS);
  return token;
}

export async function verifyPreviewUnlock(websiteId, token, client = redis) {
  if (!websiteId || !token || typeof token !== 'string') return false;
  const verKey = `${VERSION_PREFIX}${websiteId}`;
  const tokKey = `${TOKEN_PREFIX}${websiteId}:${hashToken(token)}`;
  const [storedVer, currentVer] = await Promise.all([
    client.get(tokKey),
    client.get(verKey),
  ]);
  if (!storedVer) return false;
  const expectedVer = currentVer || '1';
  return storedVer === String(expectedVer);
}

export async function revokeWebsiteUnlocks(websiteId, client = redis) {
  if (!websiteId) return;
  const verKey = `${VERSION_PREFIX}${websiteId}`;
  await client.incr(verKey);
}
