import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMAGE_RETENTION_DAYS,
  computeImageExpiry,
  cleanupExpiredImages,
} from '../src/services/mediaRetentionService.js';
import { parseMediaEmbed } from '../../frontend/js/embeds.js';

test('10-day image retention computes exact deadline and retries safely on storage failure', async () => {
  assert.equal(IMAGE_RETENTION_DAYS, 10);
  const created = '2026-12-01T00:00:00.000Z';
  assert.equal(computeImageExpiry(created), '2026-12-11T00:00:00.000Z');

  const rows = [
    { id: 'img-ok', website_id: 'w1', owner_id: 'u1', storage_key: 'k-ok', original_name: 'ok.jpg', created_at: created },
    { id: 'img-retry', website_id: 'w1', owner_id: 'u1', storage_key: 'k-fail', original_name: 'fail.jpg', created_at: created },
    { id: 'img-404', website_id: 'w1', owner_id: 'u1', storage_key: 'k-404', original_name: 'gone.jpg', created_at: created },
  ];
  const deletedDbIds = [];
  const removedKeys = [];

  const mockDb = {
    async execute(sql, params) {
      if (sql.includes('SELECT id, website_id')) return [rows];
      if (sql.includes('DELETE FROM website_media')) {
        deletedDbIds.push(params[0]);
        return [{ affectedRows: 1 }];
      }
      return [[]];
    },
  };
  const mockStorage = {
    async remove(key) {
      if (key === 'k-fail') throw new Error('temporary network failure');
      if (key === 'k-404') {
        const err = new Error('not found');
        err.name = 'NoSuchKey';
        throw err;
      }
      removedKeys.push(key);
    },
  };

  const result = await cleanupExpiredImages({
    db: mockDb,
    storage: mockStorage,
    now: new Date('2026-12-28T00:00:00.000Z'),
  });

  assert.equal(result.scanned, 3);
  assert.equal(result.deleted, 2);
  assert.equal(result.failed, 1);
  assert.deepEqual(removedKeys, ['k-ok']);
  assert.deepEqual(deletedDbIds, ['img-ok', 'img-404']);
});

test('parseMediaEmbed allows valid YouTube & Spotify HTTPS embeds and rejects unsafe URLs', () => {
  const yt = parseMediaEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.provider, 'youtube');
  assert.equal(yt.kind, 'video');
  assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const ytShort = parseMediaEmbed('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(ytShort.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const ytList = parseMediaEmbed('https://www.youtube.com/playlist?list=PL1234567890abcdef');
  assert.equal(ytList.kind, 'playlist');
  assert.match(ytList.embedUrl, /videoseries\?list=PL1234567890abcdef/);

  const spTrack = parseMediaEmbed('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  assert.equal(spTrack.provider, 'spotify');
  assert.equal(spTrack.kind, 'track');
  assert.equal(spTrack.embedUrl, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');

  const spAlbum = parseMediaEmbed('https://open.spotify.com/album/1ATL5GLyefJaxhQzSPVrLX');
  assert.equal(spAlbum.kind, 'album');

  const spList = parseMediaEmbed('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
  assert.equal(spList.kind, 'playlist');

  assert.equal(parseMediaEmbed('http://www.youtube.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(parseMediaEmbed('javascript:alert(1)'), null);
  assert.equal(parseMediaEmbed('https://evil.example.com/embed/dQw4w9WgXcQ'), null);
  assert.equal(parseMediaEmbed('https://open.spotify.com/user/test'), null);
});
