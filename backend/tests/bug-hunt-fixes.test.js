import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('bug-hunt regressions: all image URLs sanitized, admin post-action refresh isolated, username rules matched, consent version updates', async () => {
  const [appSrc, adminHtml, authSrc, consentSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/cookie-consent.js', import.meta.url), 'utf8'),
  ]);

  // 1. All external image/cover URLs pass through sanitizeSafeImageUrl
  assert.match(appSrc, /sanitizeSafeImageUrl\(item\.url\)/);
  assert.match(appSrc, /sanitizeSafeImageUrl\(track\.coverUrl\)/);
  assert.match(appSrc, /sanitizeSafeImageUrl\(found\.coverUrl\)/);

  // 2. admin.html uses Promise.allSettled on post-delete & post-cleanup refreshes
  assert.doesNotMatch(adminHtml, /Promise\.all\(\[loadMedia\(\), loadAudit\(\)\]\)/);
  assert.match(adminHtml, /Promise\.allSettled\(\[loadMedia\(\), loadAudit\(\)\]\)/);

  // 3. signupForm mirrors backend username length & character rules
  assert.match(authSrc, /username\.length < 2 \|\| username\.length > 40/);
  assert.match(authSrc, /\/?\^\[A-Za-z0-9 \._'-\]\+\$/);

  // 4. cookie-consent updates activeVersion on POLICY_VERSION_MISMATCH and displays inline retry message
  assert.match(consentSrc, /if \(errBody\?\.policyVersion\) activeVersion = errBody\.policyVersion;/);
  assert.match(consentSrc, /err\?\.code === "POLICY_VERSION_MISMATCH"/);
  assert.match(consentSrc, /Our cookie policy was just updated\. Please review and click Allow and Continue again\./);
  assert.match(consentSrc, /id: "cc-status"/);
});

test('final polish regressions: jukebox clears invalid cover, getUsers forwards migrationPending', async () => {
  const [appSrc, adminCtrlSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/adminController.js', import.meta.url), 'utf8'),
  ]);

  // Invalid or missing jukebox cover must clear src and hide the element
  assert.match(appSrc, /if \(safeJukeboxCover\) \{\s*jukeboxCover\.src = safeJukeboxCover;\s*jukeboxCover\.hidden = false;\s*\} else \{\s*jukeboxCover\.removeAttribute\("src"\);\s*jukeboxCover\.hidden = true;\s*\}/);
  assert.match(appSrc, /\} else \{\s*jukeboxCover\.removeAttribute\("src"\);\s*jukeboxCover\.hidden = true;\s*\}\s*\}\s*\}\s*document\.querySelectorAll\("\.playlist-row"\)/);

  // getUsers preserves migrationPending when returned by listAdminUsers
  assert.match(adminCtrlSrc, /migrationPending:\s*Boolean\(result\.migrationPending\)/);
});
