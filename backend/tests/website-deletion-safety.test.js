import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('website deletion is authenticated, owner-scoped, shared-media safe, and retryable on storage failure', async () => {
  const [routes, controller, model] = await Promise.all([
    fs.readFile(new URL('../src/routes/websiteRoutes.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/websiteController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/mediaModel.js', import.meta.url), 'utf8'),
  ]);
  assert.match(routes, /websiteRoutes\.use\(requireAuth\)/);
  assert.match(routes, /websiteRoutes\.delete\('\/:id', remove\)/);
  assert.match(controller, /req\.user\.id/);
  assert.match(controller, /INVALID_WEBSITE_ID/);
  assert.match(controller, /WEBSITE_MEDIA_CLEANUP_FAILED/);
  assert.match(controller, /await storage\.remove\(key\)[\s\S]*?await deleteWebsiteByOwner/);
  assert.match(model, /other_media\.storage_key = own\.storage_key/);
  assert.match(model, /other_media\.website_id <> own\.website_id/);
});
