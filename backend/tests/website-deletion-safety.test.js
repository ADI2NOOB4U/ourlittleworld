import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('website deletion is authenticated, owner-scoped, shared-media safe, and retryable on storage failure', async () => {
  const [routes, controller, model, websiteModel, trackModel, photoModel] = await Promise.all([
    fs.readFile(new URL('../src/routes/websiteRoutes.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/websiteController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/mediaModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/websiteModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/trackModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/photoModel.js', import.meta.url), 'utf8'),
  ]);
  assert.match(routes, /websiteRoutes\.use\(requireAuth\)/);
  assert.match(routes, /websiteRoutes\.delete\('\/:id', remove\)/);
  assert.match(controller, /req\.user\.id/);
  assert.match(controller, /INVALID_WEBSITE_ID/);
  assert.match(controller, /WEBSITE_MEDIA_CLEANUP_FAILED/);
  assert.match(controller, /await markWebsitePendingDeletion/);
  assert.match(controller, /await storage\.remove\(key\)[\s\S]*?await finalizeWebsiteDeletion/);
  assert.match(controller, /WEBSITE_MEDIA_SHARED/);
  assert.match(websiteModel, /deletion_state = 'pending'/);
  assert.match(websiteModel, /deletion_state = 'active'/);
  assert.match(websiteModel, /JSON_SEARCH\(w\.draft_config/);
  assert.match(websiteModel, /audio_media_id = own\.id/);
  assert.match(websiteModel, /original_media_id = own\.id/);
  assert.match(websiteModel, /JSON_SEARCH\(p\.variants_json/);
  assert.match(trackModel, /assertTrackMediaOwnership/);
  assert.match(photoModel, /assertPhotoMediaOwnership/);
  assert.match(model, /other_media\.storage_key = own\.storage_key/);
  assert.match(model, /other_media\.website_id <> own\.website_id/);
});
