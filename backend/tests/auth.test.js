import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { registerSchema, loginSchema } from '../src/middleware/validate.js';
import { createStorageKey, validateMediaFile } from '../src/services/mediaStorageService.js';

process.env.NODE_ENV = 'test';

const { sessionCookieOptions, csrfCookieOptions } = await import('../src/services/sessionService.js');

test('bcrypt hashes passwords without exposing plaintext', async () => {
  const password = 'A-Strong!Pass123';
  const hash = await bcrypt.hash(password, 12);
  assert.notEqual(hash, password);
  assert.equal(await bcrypt.compare(password, hash), true);
  assert.equal(await bcrypt.compare('Wrong-Pass123!', hash), false);
});

test('registration validation accepts strong accounts', () => {
  const result = registerSchema.safeParse({
    username: 'Ada Lovelace',
    email: 'Ada@Example.com',
    password: 'A-Strong!Pass123',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'ada@example.com');
});

test('registration validation rejects weak passwords', () => {
  const result = registerSchema.safeParse({ username: 'Ada', email: 'ada@example.com', password: 'password' });
  assert.equal(result.success, false);
});

test('login validation accepts email and password', () => {
  assert.equal(loginSchema.safeParse({ email: 'ada@example.com', password: 'password' }).success, true);
});

test('session and CSRF cookies use secure browser settings', () => {
  const sessionOptions = sessionCookieOptions();
  const csrfOptions = csrfCookieOptions();
  assert.equal(sessionOptions.httpOnly, true);
  assert.equal(sessionOptions.sameSite, 'lax');
  assert.equal(csrfOptions.httpOnly, false);
  assert.equal(csrfOptions.sameSite, 'lax');
});

test('media validation rejects mismatched MIME and size', () => {
  assert.equal(validateMediaFile({ mimeType: 'image/jpeg', extension: 'jpg', size: 1000 }), null);
  assert.equal(validateMediaFile({ mimeType: 'text/html', extension: 'html', size: 1000 }), 'INVALID_TYPE');
  assert.equal(validateMediaFile({ mimeType: 'image/jpeg', extension: 'jpg', size: 26 * 1024 * 1024 }), 'INVALID_SIZE');
});

test('storage keys use random server-generated filenames', () => {
  const first = createStorageKey('images', 'user-id', '../../photo.jpg');
  const second = createStorageKey('images', 'user-id', '../../photo.jpg');
  assert.notEqual(first, second);
  assert.match(first, /^images\/user-id\/[0-9a-f-]+\.jpg$/);
  assert.doesNotMatch(first, /\.\./);
});
