import test from 'node:test';
import assert from 'node:assert/strict';

const EXPECTED_TEST_DATABASE = 'our_little_world_rehearsal';
const baseUrl = process.env.TEST_API_BASE || 'http://127.0.0.1:3001';

function isLoopbackTestUrl(value) {
  try {
    const url = new URL(value);
    return ['127.0.0.1', 'localhost'].includes(url.hostname);
  } catch {
    return false;
  }
}

async function probe() {
  if (process.env.TEST_DATABASE !== EXPECTED_TEST_DATABASE || !isLoopbackTestUrl(baseUrl)) {
    return false;
  }
  try {
    const [healthResponse, turnstileResponse] = await Promise.all([
      fetch(`${baseUrl}/api/health/ready`),
      fetch(`${baseUrl}/api/auth/turnstile/config`),
    ]);
    const [health, turnstile] = await Promise.all([
      healthResponse.json(),
      turnstileResponse.json(),
    ]);
    return healthResponse.ok
      && health.rehearsalDatabase === true
      && turnstileResponse.ok
      && turnstile.localMock === true;
  } catch {
    return false;
  }
}

async function getTestTurnstileToken() {
  const response = await fetch(`${baseUrl}/api/auth/turnstile/config`);
  if (!response.ok) throw new Error('Could not read test Turnstile configuration');
  const config = await response.json();
  if (config.localMock !== true) throw new Error('Integration tests require the isolated local Turnstile mock');
  return 'OLW-LOCAL-TURNSTILE-MOCK-ONLY';
}

test('real registration, login, me and logout flow', { timeout: 20_000 }, async (t) => {
  if (!(await probe())) {
    t.skip('Requires a loopback backend reporting the rehearsal database with the local Turnstile mock enabled');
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

  const TEST_TURNSTILE = await getTestTurnstileToken();
  const email = `test-${Date.now()}@example.com`;
  const password = 'A-Strong!Pass123';

  const missingCaptcha = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ username: 'Test Creator', email, password }),
  });
  assert.equal(missingCaptcha.response.status, 400);

  const registered = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ username: 'Test Creator', email, password, turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(registered.response.status, 201);

  const duplicate = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ username: 'Test Creator', email, password, turnstileToken: TEST_TURNSTILE }),
  });
  // Anti-account-enumeration contract: duplicate registration returns the exact same generic 201 shape without issuing a session.
  assert.equal(duplicate.response.status, 201);
  assert.deepEqual(duplicate.data, registered.data);
  assert.equal(duplicate.response.headers.get('set-cookie'), null);

  const unverifiedLogin = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, password, turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(unverifiedLogin.response.status, 403);

  const resendEarly = await request('/api/auth/resend-verification', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(resendEarly.response.status, 429);

  const devCode = await request(`/api/auth/dev/verification/${encodeURIComponent(email)}`);
  assert.equal(devCode.response.status, 200);
  assert.match(devCode.data.code || '', /^\d{6}$/);

  const incorrectOtp = await request('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, code: '000000' }),
  });
  assert.equal(incorrectOtp.response.status, 400);

  const verified = await request('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, code: devCode.data.code }),
  });
  assert.equal(verified.response.status, 200);

  const reused = await request('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, code: devCode.data.code }),
  });
  assert.equal(reused.response.status, 400);

  const incorrect = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, password: 'Wrong-Pass123!', turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(incorrect.response.status, 401);

  const loggedIn = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, password, turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(loggedIn.response.status, 200);

  const me = await request('/api/auth/me');
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.email, email);
  assert.equal('password_hash' in me.data.user, false);

  const forgot = await request('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ email, turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(forgot.response.status, 200);
  const devReset = await request(`/api/auth/dev/password-reset/${encodeURIComponent(email)}`);
  assert.equal(devReset.response.status, 200);
  assert.ok(devReset.data.token);
  const reset = await request('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: JSON.stringify({ token: devReset.data.token, password: 'A-NewStrong!Pass123', turnstileToken: TEST_TURNSTILE }),
  });
  assert.equal(reset.response.status, 200);

  const logout = await request('/api/auth/logout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
    body: '{}',
  });
  // Password reset already revokes active sessions, so logout returns 401 (or 204 if session remained active).
  assert.ok([204, 401].includes(logout.response.status));

  const unauthorized = await request('/api/auth/me');
  assert.equal(unauthorized.response.status, 401);
});

test('two creators can manage and publish separate owned websites', { timeout: 30_000 }, async (t) => {
  if (!(await probe())) {
    t.skip('Requires a loopback backend reporting the rehearsal database with the local Turnstile mock enabled');
    return;
  }

  function createClient() {
    const cookies = new Map();
    return {
      cookies,
      async request(path, options = {}) {
        const headers = new Headers(options?.headers || {});
        if (cookies.size) headers.set('cookie', [...cookies].map(([key, value]) => `${key}=${value}`).join('; '));
        const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
        for (const setCookie of response.headers.getSetCookie?.() || []) {
          const pair = setCookie.split(';', 1)[0];
          const [key, value] = pair.split('=', 2);
          if (value) cookies.set(key, value); else cookies.delete(key);
        }
        const data = response.status === 204 ? null : await response.json().catch(() => null);
        return { response, data };
      },
    };
  }

  async function registerCreator(client, suffix) {
    const csrf = await client.request('/api/auth/csrf');
    const token = csrf.data.csrfToken;
    const password = 'A-Strong!Pass123';
    const email = `phase3-${suffix}-${Date.now()}@example.com`;
    const registered = await client.request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-csrf-token': token },
      body: JSON.stringify({ username: `Creator ${suffix}`, email, password, turnstileToken: testTurnstileToken }),
    });
    assert.equal(registered.response.status, 201);
    const devCode = await client.request(`/api/auth/dev/verification/${encodeURIComponent(email)}`);
    assert.match(devCode.data.code || '', /^\d{6}$/);
    const verified = await client.request('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-csrf-token': token },
      body: JSON.stringify({ email, code: devCode.data.code }),
    });
    assert.equal(verified.response.status, 200);
    return { token, email, password };
  }

  const creatorA = createClient();
  const creatorB = createClient();
  const testTurnstileToken = await getTestTurnstileToken();
  await registerCreator(creatorA, 'A');
  await registerCreator(creatorB, 'B');

  const csrfA = await creatorA.request('/api/auth/csrf');
  const tokenA = csrfA.data.csrfToken;
  const created = await creatorA.request('/api/websites', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ title: 'Phase 3 Test World', draftConfig: { title: 'First live version', identity: { browserTitle: 'First live version' } } }),
  });
  assert.equal(created.response.status, 201);
  const websiteId = created.data.website.id;

  const saved = await creatorA.request(`/api/websites/${websiteId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ title: 'Edited Test World', draftConfig: { title: 'Draft only', identity: { browserTitle: 'Draft only' } } }),
  });
  assert.equal(saved.response.status, 200);

  const refresh = await creatorA.request(`/api/websites/${websiteId}`);
  assert.equal(refresh.response.status, 200);
  assert.equal(refresh.data.website.draft_config.title, 'Draft only');

  const bGet = await creatorB.request(`/api/websites/${websiteId}`);
  assert.equal(bGet.response.status, 404);

  const bUpdate = await creatorB.request(`/api/websites/${websiteId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': (await creatorB.request('/api/auth/csrf')).data.csrfToken },
    body: JSON.stringify({ title: 'Unauthorized edit' }),
  });
  assert.equal(bUpdate.response.status, 404);

  const published = await creatorA.request(`/api/websites/${websiteId}/publish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: '{}',
  });
  assert.equal(published.response.status, 200);
  const slug = published.data.website.slug;
  assert.ok(slug);

  const publicBefore = await creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}`);
  assert.equal(publicBefore.response.status, 200);
  assert.equal(publicBefore.data.website.config.title, 'Draft only');

  await creatorA.request(`/api/websites/${websiteId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ draftConfig: { title: 'Republished version', identity: { browserTitle: 'Republished version' } } }),
  });

  const liveBeforeRepublish = await creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}`);
  assert.equal(liveBeforeRepublish.data.website.config.title, 'Draft only');

  const republished = await creatorA.request(`/api/websites/${websiteId}/publish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: '{}',
  });
  assert.equal(republished.response.status, 200);
  const liveAfter = await creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}`);
  assert.equal(liveAfter.data.website.config.title, 'Republished version');

  const privatePasscode = 'CreatorPrivateOnly-4821';
  const privateDraft = await creatorA.request(`/api/websites/${websiteId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({
      draftConfig: {
        title: 'Private passcode test',
        password: { enabled: true, placeholder: privatePasscode },
      },
    }),
  });
  assert.equal(privateDraft.response.status, 200);
  assert.equal(Boolean(privateDraft.data.website.has_preview_password), true);
  assert.equal(privateDraft.data.website.draft_config.password.placeholder, undefined);
  assert.equal(JSON.stringify(privateDraft.data).includes(privatePasscode), false);

  const previewPassword = await creatorA.request(`/api/websites/${websiteId}/preview-password`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ enabled: true, password: privatePasscode }),
  });
  assert.equal(previewPassword.response.status, 200);
  assert.equal(JSON.stringify(previewPassword.data).includes(privatePasscode), false);

  const guestEnabled = await creatorA.request(`/api/websites/${websiteId}/guest-access`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(guestEnabled.response.status, 200);
  const firstGuestCode = guestEnabled.data.guestAccess.code;
  assert.match(firstGuestCode, /^GUEST-\d{4}$/);
  assert.equal(JSON.stringify(guestEnabled.data).includes(privatePasscode), false);

  const publicLocked = await creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}`);
  assert.equal(publicLocked.response.status, 200);
  assert.equal(publicLocked.data.website.passwordRequired, true);
  assert.equal(publicLocked.data.website.config.title, 'Republished version');
  // Security contract: public locked responses must never leak guest passcodes or private passcodes.
  assert.equal(publicLocked.data.website.guestAccess.code, '');
  assert.equal(JSON.stringify(publicLocked.data).includes(firstGuestCode), false);
  assert.equal(JSON.stringify(publicLocked.data).includes(privatePasscode), false);

  async function tryPublicUnlock(passcode) {
    return creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}/unlock`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: passcode, turnstileToken: testTurnstileToken }),
    });
  }

  const invalidGuest = await tryPublicUnlock('GUEST-0000');
  assert.equal(invalidGuest.response.status, 401);
  assert.equal(JSON.stringify(invalidGuest.data).includes(privatePasscode), false);

  const guestUnlock = await tryPublicUnlock(firstGuestCode);
  assert.equal(guestUnlock.response.status, 200);
  assert.equal(guestUnlock.data.accessType, 'guest');
  assert.equal(guestUnlock.data.config.title, 'Republished version');
  const guestUnlockCookie = guestUnlock.response.headers.get('set-cookie') || '';
  assert.match(guestUnlockCookie, new RegExp(`^olw_wu_${websiteId}=`));
  assert.match(guestUnlockCookie, /HttpOnly/i);
  assert.match(guestUnlockCookie, /Path=\/api\/public/i);
  assert.equal(JSON.stringify(guestUnlock.data).includes(privatePasscode), false);

  const privateUnlock = await tryPublicUnlock(privatePasscode);
  assert.equal(privateUnlock.response.status, 200);
  assert.equal(privateUnlock.data.accessType, 'private');
  assert.equal(JSON.stringify(privateUnlock.data).includes(privatePasscode), false);

  const guestDisabled = await creatorA.request(`/api/websites/${websiteId}/guest-access`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ enabled: false }),
  });
  assert.equal(guestDisabled.response.status, 200);
  assert.equal(guestDisabled.data.guestAccess.enabled, false);
  assert.equal(guestDisabled.data.guestAccess.code, firstGuestCode);
  const disabledPublic = await creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}`);
  assert.equal(disabledPublic.data.website.guestAccess.enabled, false);
  assert.equal(disabledPublic.data.website.guestAccess.code, '');
  assert.equal((await tryPublicUnlock(firstGuestCode)).response.status, 401);
  assert.equal((await tryPublicUnlock(privatePasscode)).data.accessType, 'private');

  const guestReenabled = await creatorA.request(`/api/websites/${websiteId}/guest-access`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(guestReenabled.response.status, 200);
  const secondGuestCode = guestReenabled.data.guestAccess.code;
  assert.notEqual(secondGuestCode, firstGuestCode);
  assert.equal((await tryPublicUnlock(firstGuestCode)).response.status, 401);
  assert.equal((await tryPublicUnlock(secondGuestCode)).data.accessType, 'guest');

  const guestRegenerated = await creatorA.request(`/api/websites/${websiteId}/guest-access`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: JSON.stringify({ enabled: true, regenerate: true }),
  });
  assert.equal(guestRegenerated.response.status, 200);
  const thirdGuestCode = guestRegenerated.data.guestAccess.code;
  assert.notEqual(thirdGuestCode, secondGuestCode);
  assert.equal((await tryPublicUnlock(secondGuestCode)).response.status, 401);
  assert.equal((await tryPublicUnlock(thirdGuestCode)).data.accessType, 'guest');

  const anonymous = createClient();
  const anonymousCsrf = await anonymous.request('/api/auth/csrf');
  const guestEditAttempt = await anonymous.request(`/api/websites/${websiteId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-csrf-token': anonymousCsrf.data.csrfToken },
    body: JSON.stringify({ title: 'Guest must not edit' }),
  });
  assert.equal(guestEditAttempt.response.status, 401);

  const duplicated = await creatorA.request(`/api/websites/${websiteId}/duplicate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: '{}',
  });
  assert.equal(duplicated.response.status, 201);

  const deletedDuplicate = await creatorA.request(`/api/websites/${duplicated.data.website.id}`, {
    method: 'DELETE',
    headers: { 'x-csrf-token': tokenA },
  });
  assert.equal(deletedDuplicate.response.status, 204);

  const unpublished = await creatorA.request(`/api/websites/${websiteId}/unpublish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': tokenA },
    body: '{}',
  });
  assert.equal(unpublished.response.status, 200);

  const publicAfter = await creatorA.request(`/api/public/websites/${encodeURIComponent(slug)}`);
  assert.equal(publicAfter.response.status, 404);

  const createdB = await creatorB.request('/api/websites', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': (await creatorB.request('/api/auth/csrf')).data.csrfToken },
    body: JSON.stringify({ title: 'Creator B World', draftConfig: { title: 'Creator B' } }),
  });
  assert.equal(createdB.response.status, 201);

  const invalidDelete = await creatorA.request('/api/websites/not-a-website-id', {
    method: 'DELETE',
    headers: { 'x-csrf-token': tokenA },
  });
  assert.equal(invalidDelete.response.status, 400);

  const crossOwnerDelete = await creatorB.request(`/api/websites/${websiteId}`, {
    method: 'DELETE',
    headers: { 'x-csrf-token': (await creatorB.request('/api/auth/csrf')).data.csrfToken },
  });
  assert.equal(crossOwnerDelete.response.status, 404);

  const anonymousDelete = await anonymous.request(`/api/websites/${websiteId}`, {
    method: 'DELETE',
    headers: { 'x-csrf-token': (await anonymous.request('/api/auth/csrf')).data.csrfToken },
  });
  assert.equal(anonymousDelete.response.status, 401);

  await creatorA.request(`/api/websites/${websiteId}`, {
    method: 'DELETE',
    headers: { 'x-csrf-token': tokenA },
  });
});
