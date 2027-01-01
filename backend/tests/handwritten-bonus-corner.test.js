import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  ALLOWED_DOCUMENT_TYPES,
  detectRealMediaType,
  validateMediaFile,
  MAX_MEDIA_BYTES,
} from '../src/services/mediaStorageService.js';
import {
  cleanupExpiredImages,
  isRetentionExempt,
} from '../src/services/mediaRetentionService.js';
import {
  normalizeHandwrittenConfig,
  normalizeLoveLetterMode,
  reorderLetterPages,
} from '../../frontend/js/handwritten-letter.js';
import {
  normalizeBonusCornerConfig,
  sanitizeExternalHttpsUrl,
  filterMoviesByCategory,
  pickRandomItem,
} from '../../frontend/js/bonus-corner.js';
import {
  ONLINE_GAMES,
  MOVIES,
  QUESTIONS_50,
  VIRTUAL_DATE_IDEAS_30,
  MISS_YOU_IDEAS_20,
  CHALLENGE_30_DAYS,
  ACTIVITY_MOODS,
  COUPLE_ACTIVITIES,
} from '../../frontend/data/bonus-corner-data.js';

test('PDF validation accepts real PDF magic bytes and rejects fake or oversized PDFs', () => {
  assert.equal(ALLOWED_DOCUMENT_TYPES.has('application/pdf'), true);
  const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');
  assert.equal(detectRealMediaType(validPdf), 'application/pdf');
  assert.equal(
    validateMediaFile({ mimeType: 'application/pdf', extension: '.pdf', size: validPdf.length, bytes: validPdf }),
    null,
  );

  // Spoofed executable disguised as PDF
  const fakePdf = Buffer.from('MZ\x90\x00not a real pdf');
  assert.equal(
    validateMediaFile({ mimeType: 'application/pdf', extension: '.pdf', size: fakePdf.length, bytes: fakePdf }),
    'INVALID_CONTENT',
  );

  // Invalid extension
  assert.equal(
    validateMediaFile({ mimeType: 'application/pdf', extension: '.exe', size: validPdf.length, bytes: validPdf }),
    'INVALID_TYPE',
  );

  // Oversized upload
  assert.equal(
    validateMediaFile({ mimeType: 'application/pdf', extension: '.pdf', size: MAX_MEDIA_BYTES + 1, bytes: validPdf }),
    'INVALID_SIZE',
  );
});

test('handwritten letter media is exempt from 10-day retention cleanup', async () => {
  assert.equal(isRetentionExempt({ media_purpose: 'handwritten_letter', category: 'images' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'general', category: 'documents' }), true);
  assert.equal(isRetentionExempt({ media_purpose: 'general', category: 'images', retention_expires_at: '2026-12-10 00:00:00.000', retention_policy: 'expiring_10d' }), false);

  const removedKeys = [];
  const deletedIds = [];
  const mockDb = {
    async execute(sql, params) {
      if (sql.includes('SELECT id')) {
        assert.match(sql, /media_purpose NOT IN \('handwritten_letter', 'voice_note'\)/);
        return [[
          { id: 'img-old', storage_key: 'images/u1/old.jpg', media_purpose: 'temporary', category: 'images', retention_expires_at: '2026-12-10 00:00:00.000', retention_policy: 'expiring_10d' },
          { id: 'hw-old', storage_key: 'images/u1/letter.jpg', media_purpose: 'handwritten_letter', category: 'images', retention_expires_at: null, retention_policy: 'permanent' },
        ]];
      }
      if (sql.startsWith('DELETE FROM website_media')) {
        deletedIds.push(params[0]);
      }
      return [{ affectedRows: 1 }];
    },
  };
  const mockStorage = {
    async remove(key) { removedKeys.push(key); },
  };

  const res = await cleanupExpiredImages({ db: mockDb, storage: mockStorage, now: new Date('2026-12-29T00:00:00Z') });
  assert.equal(res.deleted, 1);
  assert.deepEqual(deletedIds, ['img-old']);
  assert.deepEqual(removedKeys, ['images/u1/old.jpg']);
});

test('handwritten retention fails closed on pre-migration 015 database', async () => {
  let calls = 0;
  let removed = 0;
  const mockDb = {
    async execute(sql) {
      calls += 1;
      if (sql.includes('media_purpose')) {
        const err = new Error("Unknown column 'media_purpose' in 'field list'");
        err.code = 'ER_BAD_FIELD_ERROR';
        throw err;
      }
      return [[{ id: 'hw-should-survive', storage_key: 'images/u1/letter.jpg', category: 'images' }]];
    },
  };
  const res = await cleanupExpiredImages({
    db: mockDb,
    storage: { async remove() { removed += 1; } },
    now: new Date(),
  });
  assert.equal(res.aborted, true);
  assert.equal(res.reason, 'MIGRATION_015_REQUIRED');
  assert.equal(res.scanned, 0);
  assert.equal(res.deleted, 0);
  assert.equal(removed, 0);
  assert.equal(calls, 1);
});

test('handwritten letter config normalizes display modes, crop, rotation, and page ordering', () => {
  assert.equal(normalizeLoveLetterMode('both'), 'both');
  assert.equal(normalizeLoveLetterMode('handwritten'), 'handwritten');
  assert.equal(normalizeLoveLetterMode('invalid'), 'typed');

  const cfg = normalizeHandwrittenConfig({
    enabled: true,
    title: 'For You',
    pages: [
      { id: 'p1', mediaId: 'm1', rotation: 90, crop: { top: 90, left: -5, right: 10, bottom: 5 } },
      { id: 'p2', mediaId: 'm2', rotation: 45 },
      { id: 'bad', mediaId: '' },
    ],
  });
  assert.equal(cfg.pages.length, 2);
  assert.equal(cfg.pages[0].rotation, 90);
  assert.equal(cfg.pages[0].crop.top, 45);
  assert.equal(cfg.pages[0].crop.left, 0);
  assert.equal(cfg.pages[1].rotation, 0);

  const reordered = reorderLetterPages(cfg.pages, 0, 1);
  assert.deepEqual(reordered.map((p) => p.id), ['p2', 'p1']);
});

test('bonus corner curated data includes all required games, lists, movies, and moods with safe URLs', () => {
  assert.deepEqual(
    ONLINE_GAMES.map((g) => g.name),
    ['Plato', 'Board Game Arena', 'Gartic Phone', 'Skribbl.io'],
  );
  ONLINE_GAMES.forEach((g) => {
    assert.ok(sanitizeExternalHttpsUrl(g.url).startsWith('https://'));
  });
  assert.equal(sanitizeExternalHttpsUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalHttpsUrl('http://insecure.example.com'), '');

  assert.equal(QUESTIONS_50.length, 50);
  assert.equal(VIRTUAL_DATE_IDEAS_30.length, 30);
  assert.equal(MISS_YOU_IDEAS_20.length, 20);
  assert.equal(CHALLENGE_30_DAYS.length, 30);

  assert.equal(filterMoviesByCategory(MOVIES, 'All').length, MOVIES.length);
  assert.equal(filterMoviesByCategory(MOVIES, 'Hindi Romance').length, 3);
  assert.equal(filterMoviesByCategory(MOVIES, 'Romantic').length, 2);
  MOVIES.forEach((m) => {
    assert.ok(sanitizeExternalHttpsUrl(m.searchUrl).startsWith('https://'));
  });

  const pick = pickRandomItem(MOVIES, MOVIES[0].id, () => 0);
  assert.notEqual(pick.id, MOVIES[0].id);

  assert.equal(ACTIVITY_MOODS.length, 6);
  ACTIVITY_MOODS.forEach((mood) => {
    assert.ok(COUPLE_ACTIVITIES.some((a) => a.mood === mood.id), `Missing activity for mood ${mood.id}`);
  });

  const bc = normalizeBonusCornerConfig({ enabled: true });
  assert.equal(bc.title, 'Still Together, Miles Apart');
});

test('frontend wiring enforces safe links, no innerHTML, and migration 015 exists with rollback', async () => {
  const [hwSrc, bcSrc, indexHtml, editorSrc, appSrc, upSql, downSql] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/handwritten-letter.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/bonus-corner.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/index.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/editor.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../database/migrations/015_handwritten_letters_retention.up.sql', import.meta.url), 'utf8'),
    fs.readFile(new URL('../database/migrations/015_handwritten_letters_retention.down.sql', import.meta.url), 'utf8'),
  ]);

  assert.doesNotMatch(hwSrc, /\.innerHTML\s*=/);
  assert.doesNotMatch(bcSrc, /\.innerHTML\s*=/);
  assert.match(bcSrc, /noopener noreferrer nofollow/);
  assert.match(hwSrc, /handwritten\.uploadBtn/);
  assert.match(hwSrc, /handwritten\.openLetter/);
  assert.match(indexHtml, /id="handwritten-letter-mount"/);
  assert.match(indexHtml, /id="bonus-corner-mount"/);
  assert.match(editorSrc, /createHandwrittenLetterEditorSection/);
  const editorDomSrc = await fs.readFile(new URL('../../frontend/js/editor/dom.js', import.meta.url), 'utf8');
  assert.match(`${editorSrc}\n${editorDomSrc}`, /id: "bonus-corner"/);
  assert.match(appSrc, /renderHandwrittenLetterReader/);
  assert.match(appSrc, /initBonusCorner/);
  assert.match(upSql, /media_purpose/);
  assert.match(upSql, /'documents'/);
  assert.match(downSql, /DROP COLUMN media_purpose/);
});
