import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { createWebsiteMedia, publicMediaMetadata } from '../src/models/mediaModel.js';
import { isRetentionExempt, cleanupExpiredImages } from '../src/services/mediaRetentionService.js';
import {
  assertSafeTestStorageConfig,
  createMediaStorageAdapter,
  LocalMediaStorageAdapter,
} from '../src/services/mediaStorageService.js';
import {
  recordInsightEvent,
  recordReaction,
  createReply,
  getWebsiteInsightsSummary,
  deleteReplyById,
} from '../src/models/insightsModel.js';
import { getSourceCapabilities } from '../../frontend/js/playback-adapter.js';
import { normalizeNatureConfig } from '../../frontend/js/nature-config.js';

test('Issue #1: ordinary uploaded Our Story and Memories images default to permanent retention', async () => {
  const updates = [];
  const mockDb = {
    async execute(sql, params) {
      if (sql.startsWith('UPDATE')) updates.push({ sql, params });
      if (sql.startsWith('SELECT')) {
        return [[{
          id: params[0], website_id: 'w1', owner_id: 'u1', category: 'images',
          original_name: 'memory.jpg', mime_type: 'image/jpeg', size_bytes: 5000,
          storage_key: 'images/u1/memory.jpg', processing_status: 'ready', visibility: 'private',
          media_purpose: 'general', retention_policy: 'permanent', retention_expires_at: null,
        }]];
      }
      return [{ affectedRows: 1 }];
    },
  };

  const created = await createWebsiteMedia({
    websiteId: 'w1',
    ownerId: 'u1',
    category: 'images',
    originalName: 'memory.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 5000,
    storageKey: 'images/u1/memory.jpg',
    db: mockDb,
  });

  assert.equal(created.retention_policy, 'permanent');
  assert.equal(created.retention_expires_at, null);
  assert.match(updates[0].sql, /retention_expires_at = NULL/);

  const pub = publicMediaMetadata(created);
  assert.equal(pub.retentionPolicy, 'permanent');
  assert.equal(pub.expiresAt, null);
  assert.equal(pub.retentionExempt, true);
  assert.equal(isRetentionExempt(created), true);

  // Even after 30 days, permanent keepsake photos are never removed by cleanup
  const removed = [];
  const cleanupRes = await cleanupExpiredImages({
    db: {
      async execute(sql) {
        if (sql.includes('SELECT id')) {
          return [[{ id: 'perm-1', storage_key: 'images/u1/memory.jpg', category: 'images', media_purpose: 'general', retention_expires_at: null }]];
        }
        return [{ affectedRows: 1 }];
      },
    },
    storage: { async remove(k) { removed.push(k); } },
    now: new Date('2027-02-01T00:00:00Z'),
  });
  assert.equal(cleanupRes.deleted, 0);
  assert.deepEqual(removed, []);
});

test('Issue #1: explicitly expiring media receives retention_expires_at', async () => {
  const updates = [];
  const mockDb = {
    async execute(sql, params) {
      if (sql.startsWith('UPDATE')) updates.push({ sql, params });
      if (sql.startsWith('SELECT')) {
        return [[{
          id: params[0], website_id: 'w1', owner_id: 'u1', category: 'images',
          original_name: 'temp.jpg', mime_type: 'image/jpeg', size_bytes: 1000,
          storage_key: 'images/u1/temp.jpg', processing_status: 'ready', visibility: 'private',
        }]];
      }
      return [{ affectedRows: 1 }];
    },
  };
  const created = await createWebsiteMedia({
    websiteId: 'w1',
    ownerId: 'u1',
    category: 'images',
    originalName: 'temp.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 1000,
    storageKey: 'images/u1/temp.jpg',
    retentionPolicy: 'expiring_10d',
    db: mockDb,
  });
  assert.equal(created.retention_policy, 'expiring_10d');
  assert.ok(created.retention_expires_at);
  assert.match(updates[0].sql, /retention_expires_at = \?/);
});

test('Issue #9: remote storage is structurally blocked or isolated during test mode', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevTestMode = process.env.OLW_TEST_MODE;
  process.env.OLW_TEST_MODE = '1';
  try {
    assert.throws(
      () => assertSafeTestStorageConfig({ driver: 's3' }),
      (err) => err?.code === 'REMOTE_STORAGE_BLOCKED_IN_TEST',
    );
    const adapter = createMediaStorageAdapter({
      driver: 'b2',
      s3: { endpoint: 'https://s3.us-west-004.backblazeb2.com', bucket: 'prod-bucket' },
    }, os.tmpdir());
    assert.equal(adapter instanceof LocalMediaStorageAdapter, true);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevTestMode === undefined) delete process.env.OLW_TEST_MODE;
    else process.env.OLW_TEST_MODE = prevTestMode;
  }
});

test('Issue #3: playback-adapter reports honest capabilities per source', () => {
  assert.equal(getSourceCapabilities({ mediaId: 'm1' }).canSeek, true);
  assert.equal(getSourceCapabilities({ mediaId: 'm1' }).canSpinVinyl, true);
  assert.equal(getSourceCapabilities({ src: 'https://cdn.example.com/song.mp3' }).canPlayPause, true);
  const sp = getSourceCapabilities({ src: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' });
  assert.equal(sp.kind, 'spotify');
  assert.equal(sp.canSeek, false);
  assert.equal(sp.canMute, false);
  assert.equal(sp.canSpinVinyl, false);
  assert.equal(sp.usesNativeEmbed, true);
  const yt = getSourceCapabilities({ src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  assert.equal(yt.kind, 'youtube');
  assert.equal(yt.usesNativeEmbed, true);
  assert.equal(yt.canSpinVinyl, false);
});

test('Issue #5: normalizeNatureConfig sanitizes custom species, leaf notes, and watering tiers', () => {
  const norm = normalizeNatureConfig({
    species: [{ name: 'Alpine Poppy', icon: '🌺', fact: 'Blooms at high altitude.' }, { name: '' }],
    leafNotes: [{ leafName: 'Oak Leaf', title: 'Stand Tall', message: 'Roots hold steady.', color: 'not-a-hex' }],
    wateringTiers: [{ id: 'cactus', name: 'Desert Gem', badge: 'Dry', fact: 'Stores water.' }],
  });
  assert.equal(norm.species.length, 1);
  assert.equal(norm.species[0].name, 'Alpine Poppy');
  assert.equal(norm.leafNotes.length, 1);
  assert.equal(norm.leafNotes[0].color, '#69b078');
  assert.equal(norm.wateringTiers[0].name, 'Desert Gem');
});

test('Issue #10: insights events, reactions, private replies, and deletion work with strict validation', async () => {
  const events = [];
  const reactions = [];
  const replies = [];
  const mockDb = {
    async execute(sql, params) {
      if (sql.startsWith('INSERT INTO website_insights_events')) {
        events.push({ id: params[0], website_id: params[1], event_type: params[2], page_id: params[3] });
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('INSERT INTO website_reactions')) {
        reactions.push({ id: params[0], website_id: params[1], reaction_key: params[2] });
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('INSERT INTO website_replies')) {
        replies.push({ id: params[0], website_id: params[1], sender_name: params[2], message: params[3], is_read: 0, created_at: '2027-01-01T00:00:00Z' });
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('FROM website_insights_events')) {
        return [[{ event_type: 'page_opened', cnt: 3 }, { event_type: 'passcode_unlocked', cnt: 2 }]];
      }
      if (sql.includes('FROM website_reactions')) {
        return [[{ reaction_key: 'love', cnt: 2 }]];
      }
      if (sql.startsWith('DELETE FROM website_replies')) {
        const idx = replies.findIndex((r) => r.id === params[0] && r.website_id === params[1]);
        if (idx === -1) return [{ affectedRows: 0 }];
        replies.splice(idx, 1);
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('FROM website_replies')) {
        return [replies];
      }
      return [[]];
    },
  };

  await recordInsightEvent({ websiteId: 'w1', eventType: 'page_opened', pageId: 'home', db: mockDb });
  await recordReaction({ websiteId: 'w1', reactionKey: 'love', db: mockDb });
  const rep = await createReply({ websiteId: 'w1', senderName: 'Maya', message: 'Loved this!', db: mockDb });
  await assert.rejects(() => recordInsightEvent({ websiteId: 'w1', eventType: 'keystroke', db: mockDb }));
  await assert.rejects(() => recordReaction({ websiteId: 'w1', reactionKey: 'spam', db: mockDb }));
  await assert.rejects(() => createReply({ websiteId: 'w1', message: '', db: mockDb }));

  const summary = await getWebsiteInsightsSummary({ websiteId: 'w1', db: mockDb });
  assert.equal(summary.visits, 3);
  assert.equal(summary.unlocks, 2);
  assert.equal(summary.totalReactions, 2);
  assert.equal(summary.replies.length, 1);

  assert.equal(await deleteReplyById({ websiteId: 'other-site', replyId: rep.id, db: mockDb }), false);
  assert.equal(await deleteReplyById({ websiteId: 'w1', replyId: rep.id, db: mockDb }), true);
});

test('Issue #4 & #6: floating dock CSS and docker-compose.test.yml exist cleanly', async () => {
  const [indexHtml, layoutCss, composeYml] = await Promise.all([
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/css/layout.css', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../docker-compose.test.yml', import.meta.url), 'utf8'),
  ]);
  assert.match(indexHtml, /id="floating-actions-dock"/);
  assert.match(layoutCss, /@media \(max-width: 63\.999rem\), \(max-height: 500px\)/);
  assert.match(composeYml, /mysql-test:/);
  assert.match(composeYml, /redis-test:/);
  assert.match(composeYml, /rustfs-test:/);
});
