import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('dashboard deduplicates website cards, guards race conditions, and uses redesigned layout', async () => {
  const [authSrc, indexHtml, dashCss, websiteModel, editorSrc, appSrc, english, hindi, privacyHtml] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/dashboard.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/websiteModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/data/i18n/en.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/data/i18n/hi.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/privacy.html', import.meta.url), 'utf8'),
  ]);

  assert.match(authSrc, /let dashboardLoadToken = 0;/);
  assert.match(authSrc, /if \(myToken !== dashboardLoadToken\) return;/);
  assert.match(authSrc, /const seenIds = new Set\(\);/);
  assert.match(authSrc, /lock\.textContent = "🔒 ";/);
  assert.match(authSrc, /setI18nText\(label, "dashboard\.passwordProtected"\)/);
  assert.match(indexHtml, /css\/dashboard\.css/);
  assert.match(indexHtml, /id="dashboard-stats"/);
  assert.match(indexHtml, /id="dash-count-total"/);
  assert.match(dashCss, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(dashCss, /grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(290px,\s*1fr\)\)/);
  assert.match(websiteModel, /AS earliest_image_expiry/);
  assert.match(authSrc, /dashboard\.imageExpiryNotice/);
  assert.match(authSrc, /confirmImageExpiryBeforeShare\(website\)/);
  assert.match(editorSrc, /await confirmBeforeShare\(\)/);
  assert.match(appSrc, /shareImageExpiryConfirm/);
  for (const language of [english, hindi]) {
    assert.match(language, /imageExpiryWarning:/);
    assert.match(language, /imageExpiryNotice:/);
    assert.match(language, /shareImageExpiryConfirm:/);
  }
  assert.match(privacyHtml, /including images on published and private websites/);
});
