import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { MAX_TRACKS_PER_WEBSITE } from '../src/models/trackModel.js';
import { MAX_TRACKS_PER_PAGE } from '../src/models/trackAssignmentModel.js';

test('backend supports up to 10 songs per website and 10 routed tracks per tab/page', async () => {
  assert.equal(MAX_TRACKS_PER_WEBSITE, 10);
  assert.equal(MAX_TRACKS_PER_PAGE, 10);

  const [trackModelSrc, trackCtrlSrc, assignModelSrc] = await Promise.all([
    fs.readFile(new URL('../src/models/trackModel.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/trackController.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/models/trackAssignmentModel.js', import.meta.url), 'utf8'),
  ]);

  assert.match(trackModelSrc, /MAX_TRACKS_PER_WEBSITE\s*=\s*10/);
  assert.match(trackModelSrc, /WEBSITE_TRACK_LIMIT/);
  assert.match(trackCtrlSrc, /error\?\.code === 'WEBSITE_TRACK_LIMIT'/);
  assert.match(assignModelSrc, /MAX_TRACKS_PER_PAGE\s*=\s*10/);
});
