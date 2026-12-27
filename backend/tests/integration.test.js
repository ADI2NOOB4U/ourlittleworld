import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const baseUrl = process.env.TEST_API_BASE || 'http://127.0.0.1:3001';

async function probe() {
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}

test('real registration, login, me and logout flow', { timeout: 20_000 }, async (t) => {
  if (!(await probe())) {
    t.skip('MySQL and Redis services are not currently reachable');
    return;
  }

  const cookieJar = new Map();
  const request = async (path, options = {}) => {
    const headers = new Headers(options.headers || {});
    if (cookieJar.size) headers.set('cookie', [...cookieJar].map(([key, value]) => `${key}=${value}`).join('; '));
    const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
    const setCookies = response.headers.getSetCookie?.() || [];
    for (const setCookie of setCookies) {
      const pair = setCookie.split(';', 1)[0];
      const [key, value] = pair.split('=', 2);
      if (value) cookieJar.set(key, value); else cookieJar.delete(key);
    }
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    return { response, data };
  };

  const csrf = await request('/api/auth/csrf');
  assert.equal(csrf.response.ok, true);
  const csrfToken = csrf.data.csrfToken;

  const email = `test-${Date.now()}@example.com`;
  const password = 'A-Strong!Pass123';
  const registered = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ username: 'Test Creator', email, password }),
  });
  assert.equal(registered.response.status, 201);

  const duplicate = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ username: 'Test Creator', email, password }),
  });
  assert.equal(duplicate.response.status, 409);

  const incorrect = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, password: 'Wrong-Pass123!' }),
  });
  assert.equal(incorrect.response.status, 401);

  const loggedIn = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loggedIn.response.status, 200);

  const me = await request('/api/auth/me');
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.email, email);
  assert.equal('password_hash' in me.data.user, false);

  const logout = await request('/api/auth/logout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: '{}',
  });
  assert.equal(logout.response.status, 204);

  const unauthorized = await request('/api/auth/me');
  assert.equal(unauthorized.response.status, 401);
});
