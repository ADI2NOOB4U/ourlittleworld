import test from 'node:test';
import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend');
const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
]);

function createFrontendServer() {
  return http.createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relativePath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
    const filePath = path.resolve(frontendDir, relativePath);
    if (!filePath.startsWith(`${frontendDir}${path.sep}`)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const fileStat = await stat(filePath);
      if (!fileStat.isFile()) throw new Error('Not a file');
      response.writeHead(200, { 'Content-Type': mimeTypes.get(path.extname(filePath)) || 'application/octet-stream' });
      createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
}

test('account dashboard visibly renders Delete for each active website on desktop and mobile', async (t) => {
  let browser;
  const server = createFrontendServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  });

  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(8000);
  const sites = Array.from({ length: 64 }, (_, index) => ({
    id: index === 0 ? 'draft-site-id' : index === 1 ? 'published-site-id' : `fixture-site-${index + 1}`,
    title: index === 0 ? 'My Draft World' : index === 1 ? 'My Published World' : `Fixture World ${index + 1}`,
    slug: index > 0 && (index === 1 || index % 3 === 0) ? `fixture-world-${index + 1}` : null,
    status: index === 1 || (index > 1 && index % 3 === 0)
      ? 'published'
      : index > 1 && index % 3 === 2 ? 'archived' : 'draft',
    deletion_state: 'active',
    updated_at: new Date(Date.UTC(2026, 11, 30, 10, 0, -index)).toISOString(),
  }));
  const legacyCreatorId = `u-${Array.from(new TextEncoder().encode('isolated@example.test'), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
  const legacyDraftKey = `our-little-world:draft:creator:${legacyCreatorId}:legacy-website-id`;
  await page.addInitScript(({ key, draft }) => localStorage.setItem(key, JSON.stringify(draft)), {
    key: legacyDraftKey,
    draft: {
      id: 'legacy-website-id',
      title: 'Older Saved Custom Website',
      metadata: { createdAt: '2025-05-02T10:00:00.000Z', updatedAt: '2025-05-03T10:00:00.000Z' },
      publishing: { status: 'draft', templateId: 'our-little-world', slug: 'legacy-website' },
    },
  });
  const initialPublishedCount = sites.filter((site) => site.status === 'published').length;
  const deleteRequests = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    if (url.pathname === '/api/auth/me') {
      return route.fulfill({ json: { user: { id: 'isolated-user', username: 'Test Creator', email: 'isolated@example.test' } } });
    }
    if (url.pathname === '/api/consent/cookies') return route.fulfill({ status: 204, body: '' });
    if (url.pathname === '/api/auth/csrf') return route.fulfill({ json: { csrfToken: 'test-csrf-token' } });
    if (url.pathname === '/api/websites' && route.request().method() === 'GET') {
      return route.fulfill({ json: { websites: sites } });
    }
    if (url.pathname.startsWith('/api/websites/') && route.request().method() === 'DELETE') {
      deleteRequests.push({ pathname: url.pathname, token: route.request().headers()['x-csrf-token'] });
      if (url.pathname.endsWith('published-site-id')) {
        return route.fulfill({ status: 503, json: { error: 'WEBSITE_DELETE_PENDING', message: 'Storage cleanup is still pending.' } });
      }
      sites.splice(sites.findIndex((site) => url.pathname === `/api/websites/${site.id}`), 1);
      return route.fulfill({ status: 204, body: '' });
    }
    return route.continue();
  });

  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => sessionStorage.getItem('our-little-world:creator-session') !== null);
  await page.getByRole('button', { name: 'Allow and Continue' }).click();
  await page.locator('#landing-account-btn').click();
  await page.getByRole('heading', { name: 'My Draft World' }).waitFor();
  const cards = page.locator('.dashboard-item');
  assert.equal(await cards.count(), 65, 'the complete unpaginated response and saved legacy website must render');
  assert.equal(await page.locator('#dash-count-total').textContent(), '65');
  assert.equal(await page.locator('#dash-count-published').textContent(), String(initialPublishedCount));
  assert.equal(await page.locator('#dash-count-draft').textContent(), String(65 - initialPublishedCount));
  assert.equal(await page.getByRole('heading', { name: 'Older Saved Custom Website' }).count(), 1);
  for (const title of ['My Draft World', 'My Published World']) {
    const card = page.locator('.dashboard-item').filter({ has: page.getByRole('heading', { name: title }) });
    const remove = card.getByRole('button', { name: 'Delete' });
    await remove.waitFor({ state: 'visible' });
    const box = await remove.boundingBox();
    assert.ok(box && box.width >= 40 && box.height >= 40, `${title} Delete control must be visible and touch-sized`);
  }

  const actionCard = cards.filter({ has: page.getByRole('heading', { name: 'My Published World' }) });
  assert.equal(await actionCard.getByRole('button', { name: 'Edit' }).isVisible(), true);
  await actionCard.getByRole('button', { name: /More actions/ }).click();
  assert.equal(await actionCard.getByRole('menuitem', { name: 'Preview' }).isVisible(), true);
  assert.equal(await actionCard.getByRole('menuitem', { name: 'Publish' }).isVisible(), true);
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const card of await cards.all()) {
    const remove = card.getByRole('button', { name: 'Delete' });
    assert.equal(await remove.isVisible(), true);
    const box = await remove.boundingBox();
    assert.ok(box && box.width >= 40 && box.height >= 44);
  }

  const draft = cards.filter({ has: page.getByRole('heading', { name: 'My Draft World' }) });
  await draft.getByRole('button', { name: 'Delete' }).click();
  const dialog = page.locator('.website-delete-dialog');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  const holdDeleteBtn = dialog.getByRole('button', { name: 'Hold to permanently delete' });
  const holdBox = await holdDeleteBtn.boundingBox();
  // Short release must NOT delete
  await page.mouse.move(holdBox.x + holdBox.width / 2, holdBox.y + holdBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.up();
  assert.equal(await page.locator('.dashboard-item').count(), 65, 'early release must cancel deletion');
  // Full 1.2s hold confirms deletion
  await page.mouse.down();
  await page.waitForTimeout(1400);
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelectorAll('.dashboard-item').length === 64);
  assert.equal(await page.locator('.dashboard-item').count(), 64);
  const published = page.locator('.dashboard-item').filter({ has: page.getByRole('heading', { name: 'My Published World' }) });
  await published.getByRole('button', { name: 'Delete' }).click();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  const holdDeletePubBtn = dialog.getByRole('button', { name: 'Hold to permanently delete' });
  const pubBox = await holdDeletePubBtn.boundingBox();
  await page.mouse.move(pubBox.x + pubBox.width / 2, pubBox.y + pubBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1400);
  await page.mouse.up();
  await page.locator('#dashboard-list [data-dashboard-message]').waitFor();
  assert.equal(await page.locator('.dashboard-item').count(), 64, 'failed deletion must leave its card visible');
  assert.deepEqual(deleteRequests, [
    { pathname: '/api/websites/draft-site-id', token: 'test-csrf-token' },
    { pathname: '/api/websites/published-site-id', token: 'test-csrf-token' },
  ]);
});
