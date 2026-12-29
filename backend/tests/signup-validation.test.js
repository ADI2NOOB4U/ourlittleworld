import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { registerSchema, loginSchema, resetPasswordSchema, validateBody } from '../src/middleware/validate.js';

function runValidate(schema, body) {
  let status = 200;
  let payload = null;
  let calledNext = false;
  const req = { body };
  const res = {
    status(s) { status = s; return this; },
    json(p) { payload = p; return this; },
  };
  validateBody(schema)(req, res, () => { calledNext = true; });
  return { status, payload, calledNext, validatedBody: req.validatedBody };
}

test('registerSchema accepts valid 8+ char strong password and normalizes email without trimming password', () => {
  const res = runValidate(registerSchema, {
    username: 'Alex',
    email: '  Alex@Example.COM ',
    password: ' Pass@123 ',
  });
  assert.equal(res.calledNext, true);
  assert.equal(res.validatedBody.email, 'alex@example.com');
  assert.equal(res.validatedBody.password, ' Pass@123 ');
});

test('registerSchema rejects missing creator name, invalid email, and weak passwords with specific messages', () => {
  const cases = [
    [{ username: '', email: 'a@example.com', password: 'Password@1' }, /Creator name is required/],
    [{ username: 'Alex', email: 'not-an-email', password: 'Password@1' }, /Enter a valid email address/],
    [{ username: 'Alex', email: 'a@example.com', password: 'password@1' }, /uppercase letter/],
    [{ username: 'Alex', email: 'a@example.com', password: 'PASSWORD@1' }, /lowercase letter/],
    [{ username: 'Alex', email: 'a@example.com', password: 'Password@a' }, /number/],
    [{ username: 'Alex', email: 'a@example.com', password: 'Password12' }, /special character/],
    [{ username: 'Alex', email: 'a@example.com', password: 'Pa@1a' }, /at least 8 characters/],
  ];
  for (const [body, pattern] of cases) {
    const res = runValidate(registerSchema, body);
    assert.equal(res.calledNext, false);
    assert.equal(res.status, 400);
    assert.match(res.payload.message, pattern);
  }
});

test('loginSchema and resetPasswordSchema remain compatible', () => {
  const loginRes = runValidate(loginSchema, { email: 'user@example.com', password: 'old-password' });
  assert.equal(loginRes.calledNext, true);

  const resetWeak = runValidate(resetPasswordSchema, { token: 'x'.repeat(24), password: 'weak' });
  assert.equal(resetWeak.calledNext, false);

  const resetOk = runValidate(resetPasswordSchema, { token: 'x'.repeat(24), password: 'Strong@1' });
  assert.equal(resetOk.calledNext, true);
});

test('signup UI includes live password checklist, match hint, and never sends confirmPassword', async () => {
  const [indexHtml, authSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
  ]);
  assert.match(indexHtml, /id="signup-password-checklist"/);
  assert.match(indexHtml, /id="signup-password-match"/);
  assert.match(indexHtml, /id="auth-signup-confirm-password"/);
  assert.match(authSrc, /updatePasswordChecklist/);
  assert.match(authSrc, /setAuthStatus\("auth\.passwordsMismatch"\)/);
  assert.doesNotMatch(authSrc, /\/api\/auth\/register[\s\S]{0,300}confirmPassword/);
});
