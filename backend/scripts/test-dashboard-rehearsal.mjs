import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { loadTidbMigrationConfig, applyTidbMigrationEnvironment } from './tidb-migration-config.js';

const config = await loadTidbMigrationConfig({ target: 'rehearsal' });
applyTidbMigrationEnvironment(config);
const [{ dbPool }, { listWebsitesByOwner }] = await Promise.all([
  import('../src/config/database.js'),
  import('../src/models/websiteModel.js'),
]);
const ownerId = randomUUID();
const otherId = randomUUID();
const ownerEmail = `dashboard-rehearsal-${ownerId}@example.test`;
const otherEmail = `dashboard-rehearsal-${otherId}@example.test`;
const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend');
const mimeTypes = new Map([['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'], ['.svg', 'image/svg+xml'], ['.png', 'image/png']]);
let browser;
let server;

try {
  const [identity] = await dbPool.query('SELECT DATABASE() AS databaseName');
  assert.equal(identity[0].databaseName, 'our_little_world_rehearsal');
  await dbPool.execute(
    `INSERT INTO users (id, username, email, password_hash, email_verified, account_status)
     VALUES (?, ?, ?, ?, 1, 'active'), (?, ?, ?, ?, 1, 'active')`,
    [ownerId, 'Dashboard Fixture', ownerEmail, 'not-a-real-login-hash', otherId, 'Other Fixture', otherEmail, 'not-a-real-login-hash'],
  );

  for (let index = 0; index < 67; index += 1) {
    const belongsToOwner = index < 64;
    const siteIndex = belongsToOwner ? index : index - 64;
    const status = siteIndex === 0
      ? 'published'
      : siteIndex === 1
        ? 'draft'
        : siteIndex % 3 === 0 ? 'archived' : siteIndex % 3 === 1 ? 'published' : 'draft';
    const deletionState = belongsToOwner && siteIndex === 63 ? 'pending' : 'active';
    await dbPool.execute(
      'INSERT INTO websites (id, owner_id, title, status, deletion_state) VALUES (?, ?, ?, ?, ?)',
      [randomUUID(), belongsToOwner ? ownerId : otherId, `Isolated website ${siteIndex + 1}`, status, deletionState],
    );
  }

  const ownerSites = await listWebsitesByOwner(ownerId);
  const otherSites = await listWebsitesByOwner(otherId);
  const published = ownerSites.filter((site) => site.status === 'published').length;
  const unpublished = ownerSites.length - published;
  assert.equal(ownerSites.length, 64);
  assert.equal(otherSites.length, 3);
  assert.equal(new Set(ownerSites.map((site) => site.id)).size, 64);
  assert.equal(published, 21);
  assert.equal(unpublished, 43);
  assert.equal(ownerSites.filter((site) => site.deletion_state === 'pending').length, 1);

  server = http.createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
    const filePath = path.resolve(frontendDir, relative);
    if (!filePath.startsWith(`${frontendDir}${path.sep}`)) return response.writeHead(403).end();
    try {
      const file = await stat(filePath);
      if (!file.isFile()) throw new Error('Not a file');
      response.writeHead(200, { 'Content-Type': mimeTypes.get(path.extname(filePath)) || 'application/octet-stream' });
      createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(10000);
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    if (url.pathname === '/api/auth/me') {
      return route.fulfill({ json: { user: { id: ownerId, username: 'Dashboard Fixture', email: ownerEmail } } });
    }
    if (url.pathname === '/api/consent/cookies') return route.fulfill({ status: 204, body: '' });
    if (url.pathname === '/api/websites' && route.request().method() === 'GET') {
      return route.fulfill({ json: { websites: ownerSites } });
    }
    return route.continue();
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => sessionStorage.getItem('our-little-world:creator-session') !== null);
  await page.getByRole('button', { name: 'Allow and Continue' }).click();
  await page.locator('#landing-account-btn').click();
  await page.waitForFunction(() => document.querySelectorAll('.dashboard-item').length === 64);
  assert.equal(await page.locator('#dash-count-total').textContent(), '64');
  assert.equal(await page.locator('#dash-count-published').textContent(), '21');
  assert.equal(await page.locator('#dash-count-draft').textContent(), '43');
  assert.equal(await page.locator('.dashboard-item h3').count(), 64);
  const pendingCard = page.locator('.dashboard-item').filter({ has: page.getByRole('heading', { name: 'Isolated website 64' }) });
  assert.equal(await pendingCard.count(), 1);
  assert.match(await pendingCard.locator('.dashboard-badge').first().textContent(), /pending/i);

  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.locator('.dashboard-item').count(), 64);
  assert.equal(await page.locator('.dashboard-item button.dashboard-delete').count(), 64);
  console.log(JSON.stringify({
    database: identity[0].databaseName,
    isolatedAccounts: 2,
    ownerWebsiteRows: ownerSites.length,
    ownerIdsUnique: true,
    published,
    draftsAndUnpublished: unpublished,
    pendingVisible: 1,
    otherAccountRows: otherSites.length,
    noPaginationLimit: true,
    databaseBackedBrowserCards: 64,
    browserMobileCards: 64,
  }));
} finally {
  await browser?.close();
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  await dbPool.execute('DELETE FROM users WHERE id IN (?, ?)', [ownerId, otherId]);
  const [cleanupRows] = await dbPool.execute('SELECT COUNT(*) AS remaining FROM users WHERE id IN (?, ?)', [ownerId, otherId]);
  assert.equal(Number(cleanupRows[0].remaining), 0);
  await dbPool.end();
}
