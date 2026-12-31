import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { app } from '../src/server.js';
import { redis } from '../src/config/redis.js';
import { dbPool } from '../src/config/database.js';
import { CONSENT_COOKIE_NAME, CONSENT_POLICY_VERSION } from '../src/controllers/consentController.js';

test.after(async () => {
  redis.disconnect();
  await dbPool.end().catch(() => {});
});

test('cookie consent API records versioned consent, rejects stale versions, and clears on reset', async () => {
  const origExecute = dbPool.execute;
  const inserted = [];
  dbPool.execute = async (sql, params) => {
    if (String(sql).includes('INSERT INTO cookie_consents')) inserted.push(params);
    return [{ affectedRows: 1 }];
  };

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    // 1. First visit -> not consented
    const first = await (await fetch(`${baseUrl}/api/consent/cookies`)).json();
    assert.equal(first.consented, false);
    assert.equal(first.policyVersion, CONSENT_POLICY_VERSION);

    // 2. Old/invalid policy version -> 400
    const bad = await fetch(`${baseUrl}/api/consent/cookies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ policyVersion: '1999-01-01' }),
    });
    assert.equal(bad.status, 400);

    // 3. Allow and Continue with current version -> 201 + HttpOnly cookie
    const ok = await fetch(`${baseUrl}/api/consent/cookies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ policyVersion: CONSENT_POLICY_VERSION }),
    });
    assert.equal(ok.status, 201);
    const setCookie = ok.headers.get('set-cookie') || '';
    assert.match(setCookie, new RegExp(`${CONSENT_COOKIE_NAME}=`));
    assert.match(setCookie, /HttpOnly/i);
    assert.equal(inserted.length, 1);

    // 4. Subsequent visit with cookie -> consented = true
    const cookiePair = setCookie.split(';')[0];
    const revisit = await (await fetch(`${baseUrl}/api/consent/cookies`, {
      headers: { Cookie: cookiePair },
    })).json();
    assert.equal(revisit.consented, true);
    assert.ok(revisit.acceptedAt);

    // 5. Reset consent -> consented = false
    const cleared = await fetch(`${baseUrl}/api/consent/cookies`, { method: 'DELETE' });
    assert.equal(cleared.status, 200);
    const clearedBody = await cleared.json();
    assert.equal(clearedBody.consented, false);
  } finally {
    dbPool.execute = origExecute;
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('cookie popup and legal pages match requirements with zero 18+ or age-gate wording', async () => {
  const [popupJs, cookiesHtml, communityHtml, privacyHtml, termsHtml, rulesHtml, indexHtml] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/cookie-consent.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/cookies.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/community-guidelines.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/privacy.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/terms.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/content-rules.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
  ]);

  assert.match(popupJs, /t\("cookie\.heading"\)/);
  assert.match(popupJs, /t\("cookie\.allow"\)/);
  assert.match(popupJs, /t\("cookie\.cancel"\)/);
  assert.match(popupJs, /t\("cookie\.exitBody1"\)/);
  assert.match(popupJs, /err\.status = res\.status/);
  assert.match(popupJs, /t\(errorKey\)/);
  assert.match(popupJs, /"errors\.serviceUnavailable"/);
  assert.match(popupJs, /"errors\.network"/);

  for (const name of ['olw_session', 'olw_csrf', 'olw_wu_', 'olw_consent']) {
    assert.ok(cookiesHtml.includes(name), `cookies.html missing ${name}`);
  }
  assert.match(communityHtml, /Pornography/i);
  assert.match(communityHtml, /minors/i);
  assert.match(rulesHtml, /appeal/i);

  // Zero 18+ / age verification wording on legal pages
  for (const doc of [cookiesHtml, communityHtml, privacyHtml, termsHtml, rulesHtml]) {
    assert.doesNotMatch(doc, /\b18\+/);
    assert.doesNotMatch(doc, /date of birth/i);
    assert.doesNotMatch(doc, /age verification/i);
  }

  for (const href of ['/privacy.html', '/terms.html', '/cookies.html', '/community-guidelines.html', '/content-rules.html']) {
    assert.ok(indexHtml.includes(`href="${href}"`), `index.html footer missing ${href}`);
  }
  assert.match(indexHtml, /data-open-cookie-prefs/);
});

test('cookie consent popup is skipped on shared QR and recipient link views', async () => {
  const { isSharedRecipientView } = await import('../../frontend/js/cookie-consent.js');
  assert.equal(isSharedRecipientView('?public=our-world'), true);
  assert.equal(isSharedRecipientView('?w=encoded-world'), true);
  assert.equal(isSharedRecipientView('?published=1'), true);
  assert.equal(isSharedRecipientView(''), false);
  assert.equal(isSharedRecipientView('?mode=editor&websiteId=123'), false);
  assert.equal(isSharedRecipientView('?mode=preview&websiteId=123'), false);
});
