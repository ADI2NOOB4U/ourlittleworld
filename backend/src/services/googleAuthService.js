import crypto from 'node:crypto';
import { env } from '../config/env.js';

let jwksCache = null;
let jwksExpiresAt = 0;

async function getJwks() {
  if (jwksCache && Date.now() < jwksExpiresAt) return jwksCache;
  const response = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!response.ok) throw new Error('Google signing keys unavailable');
  jwksCache = await response.json();
  jwksExpiresAt = Date.now() + 6 * 60 * 60 * 1000;
  return jwksCache;
}

function decodeSegment(value) {
  return JSON.parse(Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
}

export async function verifyGoogleCredential(credential) {
  if (!env.google.clientId) {
    const error = new Error('Google sign-in is not configured');
    error.status = 503;
    error.code = 'GOOGLE_NOT_CONFIGURED';
    throw error;
  }

  const segments = credential.split('.');
  if (segments.length !== 3) {
    const error = new Error('Invalid Google credential');
    error.status = 401;
    error.code = 'GOOGLE_TOKEN_INVALID';
    throw error;
  }
  const header = decodeSegment(segments[0]);
  const payload = decodeSegment(segments[1]);
  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') {
    throw Object.assign(new Error('Invalid Google token issuer'), { status: 401, code: 'GOOGLE_TOKEN_INVALID' });
  }
  if (payload.aud !== env.google.clientId) {
    throw Object.assign(new Error('Google token audience mismatch'), { status: 401, code: 'GOOGLE_TOKEN_INVALID' });
  }
  if (!payload.exp || payload.exp * 1000 <= Date.now()) {
    throw Object.assign(new Error('Google credential has expired'), { status: 401, code: 'GOOGLE_TOKEN_EXPIRED' });
  }
  if (!payload.email || payload.email_verified !== true) {
    throw Object.assign(new Error('Google account email is not verified'), { status: 401, code: 'GOOGLE_EMAIL_UNVERIFIED' });
  }
  if (!payload.sub) {
    throw Object.assign(new Error('Google subject is missing'), { status: 401, code: 'GOOGLE_TOKEN_INVALID' });
  }

  const jwks = await getJwks();
  const key = jwks.keys.find((item) => item.kid === header.kid);
  if (!key) throw Object.assign(new Error('Google signing key not found'), { status: 401, code: 'GOOGLE_TOKEN_INVALID' });
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${segments[0]}.${segments[1]}`);
  verifier.end();
  const publicKey = crypto.createPublicKey({ key, format: 'jwk' });
  const signature = Buffer.from(segments[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (!verifier.verify(publicKey, signature)) {
    throw Object.assign(new Error('Invalid Google credential signature'), { status: 401, code: 'GOOGLE_TOKEN_INVALID' });
  }

  return {
    subject: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: payload.name || payload.given_name || payload.email.split('@')[0],
  };
}
