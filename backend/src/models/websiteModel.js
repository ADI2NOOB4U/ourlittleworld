import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { dbPool } from '../config/database.js';
import { syncPublishedTracks } from './trackModel.js';
import { syncPublishedPageAssignments } from './trackAssignmentModel.js';
import { syncPublishedPhotos } from './photoModel.js';
import { revokeWebsiteMediaVisibility, setMediaVisibility } from './mediaModel.js';

function collectConfigMediaIds(cfg) {
  const ids = [];
  if (!cfg || typeof cfg !== 'object') return ids;
  (cfg.story?.entries || []).forEach((e) => { if (e?.photoId) ids.push(e.photoId); });
  (cfg.memories?.items || []).forEach((m) => {
    if (m?.mediaId) ids.push(m.mediaId);
    if (m?.originalMediaId) ids.push(m.originalMediaId);
    if (m?.variants?.thumb) ids.push(m.variants.thumb);
    if (m?.variants?.tablet) ids.push(m.variants.tablet);
    if (m?.variants?.desktop) ids.push(m.variants.desktop);
  });
  const overlay = cfg.memories?.photoMode?.overlay;
  if (overlay?.mainMediaId) ids.push(overlay.mainMediaId);
  if (overlay?.overlayMediaId) ids.push(overlay.overlayMediaId);
  (cfg.memories?.photoMode?.customLayers || []).forEach((layer) => { if (layer?.mediaId) ids.push(layer.mediaId); });
  (cfg.playlist?.tracks || []).forEach((t) => {
    if (t?.mediaId) ids.push(t.mediaId);
    if (t?.coverMediaId) ids.push(t.coverMediaId);
  });
  return [...new Set(ids)];
}

async function assertConfigMediaOwnership(websiteId, ownerId, cfg) {
  const ids = collectConfigMediaIds(cfg);
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  const [rows] = await dbPool.execute(
    `SELECT id FROM website_media WHERE website_id = ? AND owner_id = ? AND id IN (${placeholders})`,
    [websiteId, ownerId, ...ids],
  );
  if (rows.length !== ids.length) {
    const error = new Error('Website configuration references media that does not belong to this website.');
    error.status = 400;
    error.code = 'INVALID_MEDIA_REFERENCE';
    throw error;
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const storageRoot = path.resolve(__dirname, '../../storage');
const EARLIEST_IMAGE_EXPIRY_SQL = `(SELECT MIN(DATE_ADD(m.created_at, INTERVAL 10 DAY))
  FROM website_media m
  WHERE m.website_id = websites.id
    AND m.owner_id = websites.owner_id
    AND m.category = 'images'
    AND (m.media_purpose IS NULL OR m.media_purpose NOT IN ('handwritten_letter', 'voice_note'))
 ) AS earliest_image_expiry`;
const LEGACY_IMAGE_EXPIRY_SQL = `(SELECT MIN(DATE_ADD(m.created_at, INTERVAL 10 DAY))
  FROM website_media m
  WHERE m.website_id = websites.id
    AND m.owner_id = websites.owner_id
    AND m.category = 'images'
 ) AS earliest_image_expiry`;

function isMissingDeletionStateError(error) {
  const databaseMessage = String(error?.sqlMessage || error?.message || '');
  return error?.code === 'ER_BAD_FIELD_ERROR' && databaseMessage.includes('deletion_state');
}

function isMissingDeletionJobsTableError(error) {
  return error?.code === 'ER_NO_SUCH_TABLE' || error?.code === 'ER_BAD_TABLE_ERROR';
}

function stripDeletionStateFilter(sql) {
  return sql.replace(/\s+AND\s+deletion_state\s*=\s*'active'/gi, '');
}

async function executeWithDeletionStateFallback(sql, params) {
  try {
    return await dbPool.execute(sql, params);
  } catch (error) {
    if (isMissingDeletionStateError(error) && /\bAND\s+deletion_state\s*=\s*'active'/i.test(sql)) {
      return dbPool.execute(stripDeletionStateFilter(sql), params);
    }
    throw error;
  }
}

async function executeWebsiteRead(sql, params) {
  let compatibleSql = sql;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await dbPool.execute(compatibleSql, params);
    } catch (error) {
      const databaseMessage = String(error?.sqlMessage || error?.message || '');
      if (error?.code !== 'ER_BAD_FIELD_ERROR') throw error;

      if (databaseMessage.includes('m.media_purpose') && compatibleSql.includes(EARLIEST_IMAGE_EXPIRY_SQL)) {
        // Migration 015 adds media_purpose. Preserve website reads on an older
        // schema and treat legacy image rows as expiring media.
        compatibleSql = compatibleSql.replace(EARLIEST_IMAGE_EXPIRY_SQL, LEGACY_IMAGE_EXPIRY_SQL);
        continue;
      }

      if (isMissingDeletionStateError(error) && /\bFROM\s+websites\b/i.test(compatibleSql)) {
        let nextSql = compatibleSql;
        if (/,\s*deletion_state(?=\s*,)/i.test(nextSql)) {
          // Migration 016 adds deletion_state. A pre-016 website has no pending
          // deletion marker, so synthesize the active state for read-only views.
          nextSql = nextSql.replace(/,\s*deletion_state(?=\s*,)/i, ", 'active' AS deletion_state");
        }
        if (/\bAND\s+deletion_state\s*=\s*'active'/i.test(nextSql)) {
          nextSql = stripDeletionStateFilter(nextSql);
        }
        if (nextSql !== compatibleSql) {
          compatibleSql = nextSql;
          continue;
        }
      }

      throw error;
    }
  }
  throw new Error('Website query compatibility retries were exhausted.');
}

const FORBIDDEN_DEFAULT_PASSCODES = new Set(['ourlittleworld']);

function normalizePasscodeKey(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '');
}

function getLegacyPreviewPassword(rawConfig) {
  const parsed = rawConfig
    ? (typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig)
    : {};
  const password = parsed?.password;
  if (!password?.enabled || typeof password.placeholder !== 'string') return '';
  const trimmed = password.placeholder.trim();
  if (!trimmed || FORBIDDEN_DEFAULT_PASSCODES.has(normalizePasscodeKey(trimmed))) return '';
  return trimmed;
}

export async function createWebsite({ ownerId, title = 'Untitled website', draftConfig = null }) {
  const id = crypto.randomUUID();
  await assertConfigMediaOwnership(id, ownerId, draftConfig);
  const legacyPassword = getLegacyPreviewPassword(draftConfig);
  const passwordHash = legacyPassword ? await bcrypt.hash(legacyPassword, 10) : null;
  const passwordHint = legacyPassword && typeof draftConfig?.entry?.hint === 'string'
    ? draftConfig.entry.hint.trim().slice(0, 255)
    : null;
  const cleanDraft = draftConfig
    ? sanitizePublishedConfig(draftConfig, { passwordEnabled: Boolean(passwordHash), passwordHint: passwordHint || '' })
    : null;
  await dbPool.execute(
    `INSERT INTO websites
      (id, owner_id, title, status, draft_config, preview_password_hash, preview_password_enabled, preview_password_hint)
     VALUES (?, ?, ?, 'draft', CAST(? AS JSON), ?, ?, ?)`,
    [id, ownerId, title, cleanDraft ? JSON.stringify(cleanDraft) : null, passwordHash, passwordHash ? 1 : 0, passwordHint],
  );
  return findWebsiteByOwner(id, ownerId);
}

export async function findWebsiteByOwner(id, ownerId) {
  const [rows] = await executeWebsiteRead(
    `SELECT id, owner_id, title, slug, status, draft_config, published_config,
            preview_password_enabled, preview_password_hint,
            (preview_password_hash IS NOT NULL AND preview_password_hash <> '') AS has_preview_password,
            published_at, created_at, updated_at, ${EARLIEST_IMAGE_EXPIRY_SQL}
     FROM websites
     WHERE id = ? AND owner_id = ? AND deletion_state = 'active'
     LIMIT 1`,
    [id, ownerId],
  );
  const website = rows[0] || null;
  if (!website) return null;
  const passwordEnabled = Number(website.preview_password_enabled) === 1 && Boolean(website.has_preview_password);
  if (website.draft_config) {
    website.draft_config = sanitizePublishedConfig(website.draft_config, {
      passwordEnabled,
      passwordHint: website.preview_password_hint || '',
    });
  }
  if (website.published_config) {
    website.published_config = sanitizePublishedConfig(website.published_config, {
      passwordEnabled,
      passwordHint: website.preview_password_hint || '',
    });
  }
  return website;
}

export async function listWebsitesByOwner(ownerId) {
  const [rows] = await executeWebsiteRead(
    `SELECT id, owner_id, title, slug, status,
            preview_password_enabled, preview_password_hint,
            (preview_password_hash IS NOT NULL AND preview_password_hash <> '') AS has_preview_password,
            published_at, created_at, updated_at, deletion_state, ${EARLIEST_IMAGE_EXPIRY_SQL}
     FROM websites
     WHERE owner_id = ?
     ORDER BY updated_at DESC`,
    [ownerId],
  );
  let jobs = [];
  try {
    const [jobRows] = await dbPool.execute(
      `SELECT website_id AS id, owner_id, title, NULL AS slug, 'draft' AS status,
              0 AS preview_password_enabled, NULL AS preview_password_hint, 0 AS has_preview_password,
              NULL AS published_at, created_at, created_at AS updated_at, 'pending' AS deletion_state,
              NULL AS earliest_image_expiry
       FROM website_deletion_jobs WHERE owner_id = ?`,
      [ownerId],
    );
    jobs = Array.isArray(jobRows) ? jobRows : [];
  } catch (error) {
    // Keep dashboard listing available while migration 016 is pending.
    if (error.code !== 'ER_NO_SUCH_TABLE' && error.code !== 'ER_BAD_TABLE_ERROR') throw error;
  }
  return [...jobs, ...rows].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export async function updateWebsiteByOwner(id, ownerId, updates) {
  if (updates.expectedUpdatedAt) {
    const current = await findWebsiteByOwner(id, ownerId);
    if (!current) return null;
    const expectedMs = Date.parse(updates.expectedUpdatedAt);
    const currentMs = Date.parse(current.updated_at);
    if (Number.isFinite(expectedMs) && Number.isFinite(currentMs) && currentMs > expectedMs + 1000) {
      return { conflict: true, website: current };
    }
  }

  let draftConfig = updates.draftConfig;
  let passwordUpdate = null;
  if (draftConfig !== undefined) {
    const [rows] = await executeWithDeletionStateFallback(
      `SELECT preview_password_hash, preview_password_enabled, preview_password_hint
       FROM websites WHERE id = ? AND owner_id = ? AND deletion_state = 'active' LIMIT 1`,
      [id, ownerId],
    );
    const current = rows[0];
    if (!current) return null;
    await assertConfigMediaOwnership(id, ownerId, draftConfig);

    const legacyPassword = getLegacyPreviewPassword(draftConfig);
    const passwordEnabled = legacyPassword
      ? true
      : Number(current.preview_password_enabled) === 1 && Boolean(current.preview_password_hash);
    const passwordHint = legacyPassword && typeof draftConfig?.entry?.hint === 'string'
      ? draftConfig.entry.hint.trim().slice(0, 255)
      : current.preview_password_hint || '';
    draftConfig = sanitizePublishedConfig(draftConfig, { passwordEnabled, passwordHint });

    if (legacyPassword) {
      passwordUpdate = {
        preview_password_hash: await bcrypt.hash(legacyPassword, 10),
        preview_password_enabled: 1,
        preview_password_hint: passwordHint || null,
      };
    }
  }

  const allowed = {
    title: updates.title,
    draft_config: draftConfig === undefined ? undefined : JSON.stringify(draftConfig),
    ...passwordUpdate,
  };
  const assignments = [];
  const params = [];

  for (const [column, value] of Object.entries(allowed)) {
    if (value !== undefined) {
      assignments.push(column === 'draft_config' ? 'draft_config = CAST(? AS JSON)' : `${column} = ?`);
      params.push(value);
    }
  }
  if (!assignments.length) return findWebsiteByOwner(id, ownerId);

  params.push(id, ownerId);
  const [result] = await executeWithDeletionStateFallback(
    `UPDATE websites SET ${assignments.join(', ')} WHERE id = ? AND owner_id = ? AND deletion_state = 'active'`,
    params,
  );
  return result.affectedRows === 1 ? findWebsiteByOwner(id, ownerId) : null;
}

export async function deleteWebsiteByOwner(id, ownerId) {
  const [result] = await dbPool.execute(
    'DELETE FROM websites WHERE id = ? AND owner_id = ?',
    [id, ownerId],
  );
  return result.affectedRows === 1;
}

// Deletion spans MySQL and object storage, so it cannot be one transaction.
// Persist the pending state first; repeated calls can safely resume idempotent
// object removal, and normal website queries exclude the pending row.
export async function markWebsitePendingDeletion(id, ownerId) {
  let result;
  try {
    [result] = await dbPool.execute(
      `UPDATE websites SET deletion_state = 'pending'
       WHERE id = ? AND owner_id = ? AND deletion_state IN ('active', 'pending')`,
      [id, ownerId],
    );
  } catch (error) {
    if (!isMissingDeletionStateError(error)) throw error;
    const [rows] = await dbPool.execute('SELECT id FROM websites WHERE id = ? AND owner_id = ? LIMIT 1', [id, ownerId]);
    return rows.length > 0;
  }
  if (result.affectedRows) return true;
  const [rows] = await dbPool.execute('SELECT id FROM websites WHERE id = ? AND owner_id = ? LIMIT 1', [id, ownerId]);
  return rows.length > 0;
}

export async function findWebsiteDeletionJobByOwner(id, ownerId) {
  try {
    const [rows] = await dbPool.execute(
      'SELECT website_id, owner_id, title, storage_keys, created_at FROM website_deletion_jobs WHERE website_id = ? AND owner_id = ? LIMIT 1',
      [id, ownerId],
    );
    const job = rows[0] || null;
    if (job && typeof job.storage_keys === 'string') job.storage_keys = JSON.parse(job.storage_keys);
    return job;
  } catch (error) {
    if (isMissingDeletionJobsTableError(error)) return null;
    throw error;
  }
}

export async function finalizeWebsiteDeletion(id, ownerId, storageKeys) {
  const connection = await dbPool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT title FROM websites WHERE id = ? AND owner_id = ? AND deletion_state = 'pending' FOR UPDATE`,
      [id, ownerId],
    );
    if (!rows.length) {
      await connection.rollback();
      return findWebsiteDeletionJobByOwner(id, ownerId);
    }
    const title = String(rows[0].title || 'Untitled website').slice(0, 120);
    await connection.execute(
      `INSERT INTO website_deletion_jobs (website_id, owner_id, title, storage_keys)
       VALUES (?, ?, ?, CAST(? AS JSON))
       ON DUPLICATE KEY UPDATE title = VALUES(title), storage_keys = VALUES(storage_keys)`,
      [id, ownerId, title, JSON.stringify(storageKeys)],
    );
    const [result] = await connection.execute(
      `DELETE FROM websites WHERE id = ? AND owner_id = ? AND deletion_state = 'pending'`,
      [id, ownerId],
    );
    if (result.affectedRows !== 1) throw new Error('Website deletion could not be finalized.');
    await connection.commit();
    return { website_id: id, owner_id: ownerId, title, storage_keys: storageKeys };
  } catch (error) {
    await connection.rollback().catch(() => {});
    if (isMissingDeletionStateError(error) || isMissingDeletionJobsTableError(error)) {
      const [rows] = await dbPool.execute(
        'SELECT title FROM websites WHERE id = ? AND owner_id = ? LIMIT 1',
        [id, ownerId],
      );
      if (!rows.length) return null;
      return {
        website_id: id,
        owner_id: ownerId,
        title: String(rows[0].title || 'Untitled website').slice(0, 120),
        storage_keys: storageKeys,
        legacy_schema: true,
      };
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function completeWebsiteDeletionJob(id, ownerId) {
  try {
    const [result] = await dbPool.execute(
      'DELETE FROM website_deletion_jobs WHERE website_id = ? AND owner_id = ?',
      [id, ownerId],
    );
    return result.affectedRows > 0;
  } catch (error) {
    if (isMissingDeletionJobsTableError(error)) return false;
    throw error;
  }
}

export async function websiteExistsByOwner(id, ownerId) {
  const [rows] = await dbPool.execute('SELECT id FROM websites WHERE id = ? AND owner_id = ? LIMIT 1', [id, ownerId]);
  return rows.length > 0;
}

export async function websiteHasExternalMediaReferences(id, ownerId) {
  const [rows] = await dbPool.execute(
    `SELECT 1 AS found FROM website_media own
     WHERE own.website_id = ? AND own.owner_id = ? AND own.storage_key IS NOT NULL
       AND (
         EXISTS (SELECT 1 FROM website_media m WHERE m.website_id <> own.website_id AND m.storage_key = own.storage_key)
         OR EXISTS (
           SELECT 1 FROM websites w
           WHERE w.id <> own.website_id AND (
             (w.draft_config IS NOT NULL AND JSON_SEARCH(w.draft_config, 'one', own.id) IS NOT NULL)
             OR (w.published_config IS NOT NULL AND JSON_SEARCH(w.published_config, 'one', own.id) IS NOT NULL)
           )
         )
         OR EXISTS (SELECT 1 FROM website_tracks t WHERE t.website_id <> own.website_id AND (t.audio_media_id = own.id OR t.cover_media_id = own.id))
         OR EXISTS (SELECT 1 FROM website_photos p WHERE p.website_id <> own.website_id AND (p.original_media_id = own.id OR JSON_SEARCH(p.variants_json, 'one', own.id) IS NOT NULL))
       ) LIMIT 1`,
    [id, ownerId],
  );
  return rows.length > 0;
}

export async function duplicateWebsiteByOwner(id, ownerId) {
  const source = await findWebsiteByOwner(id, ownerId);
  if (!source) return null;
  const newId = crypto.randomUUID();
  let draftConfig = source.draft_config
    ? (typeof source.draft_config === 'string' ? JSON.parse(source.draft_config) : source.draft_config)
    : null;

  await dbPool.execute(
    `INSERT INTO websites
      (id, owner_id, title, status, draft_config)
     VALUES (?, ?, ?, 'draft', CAST(? AS JSON))`,
    [newId, ownerId, `${source.title || 'Untitled website'} (Copy)`.slice(0, 120), draftConfig ? JSON.stringify(draftConfig) : null],
  );

  const [mediaRows] = await dbPool.execute(
    'SELECT id, category, original_name, mime_type, size_bytes, storage_key FROM website_media WHERE website_id = ? AND owner_id = ?',
    [id, ownerId],
  );
  const idMap = new Map();
  for (const media of mediaRows) {
    const newMediaId = crypto.randomUUID();
    const extension = path.extname(media.storage_key);
    const category = ['images', 'music', 'voice-notes', 'videos'].includes(media.category) ? media.category : 'images';
    const newStorageKey = `${category}/${ownerId}/${crypto.randomUUID()}${extension}`;
    await fs.mkdir(path.dirname(path.resolve(storageRoot, newStorageKey)), { recursive: true });
    await fs.copyFile(path.resolve(storageRoot, media.storage_key), path.resolve(storageRoot, newStorageKey));
    await dbPool.execute(
      `INSERT INTO website_media
        (id, website_id, owner_id, category, original_name, mime_type, size_bytes, storage_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [newMediaId, newId, ownerId, media.category, media.original_name, media.mime_type, media.size_bytes, newStorageKey],
    );
    idMap.set(media.id, newMediaId);
  }

  if (draftConfig && idMap.size) {
    draftConfig = remapMediaIds(draftConfig, idMap);
  }

  await dbPool.execute(
    'UPDATE websites SET draft_config = CAST(? AS JSON) WHERE id = ? AND owner_id = ?',
    [draftConfig ? JSON.stringify(draftConfig) : null, newId, ownerId],
  );
  return findWebsiteByOwner(newId, ownerId);
}

export function sanitizePublishedConfig(rawConfig, { passwordEnabled = false, passwordHint = '' } = {}) {
  const parsed = rawConfig
    ? (typeof rawConfig === 'string' ? JSON.parse(rawConfig) : structuredClone(rawConfig))
    : {};
  if (parsed && typeof parsed === 'object') {
    if (parsed.password && typeof parsed.password === 'object') {
      delete parsed.password.placeholder;
      parsed.password.enabled = Boolean(passwordEnabled);
    }
    if (parsed.guestAccess && typeof parsed.guestAccess === 'object') {
      parsed.guestAccess = {
        enabled: Boolean(parsed.guestAccess.enabled && parsed.guestAccess.code),
        showToVisitors: false,
        code: '',
      };
    }
    if (parsed.entry && typeof parsed.entry === 'object' && passwordHint) {
      parsed.entry.hint = passwordHint;
    }
    if (parsed.justUs && typeof parsed.justUs === 'object') {
      const ju = parsed.justUs;
      const enabled = Boolean(parsed.features?.justUs === true && ju.enabled === true);
      const ageConfirmed = ju.creatorAgeConfirmed === true;
      const rawLevels = ju.levels && typeof ju.levels === 'object' ? ju.levels : {};
      const flirty = enabled && rawLevels.flirty === true;
      const spicy = enabled && rawLevels.spicy === true && ageConfirmed;
      const allowedLevels = new Set(['sweet']);
      if (flirty) allowedLevels.add('flirty');
      if (spicy) allowedLevels.add('spicy');
      delete ju.privateNotes;
      parsed.justUs = {
        ...ju,
        enabled,
        creatorAgeConfirmed: Boolean(spicy && ageConfirmed),
        levels: {
          sweet: rawLevels.sweet !== false,
          flirty,
          spicy,
        },
        openWhenNotes: Array.isArray(ju.openWhenNotes)
          ? ju.openWhenNotes
            .filter((n) => n && typeof n === 'object' && n.isPrivate !== true && allowedLevels.has(n.level || 'sweet'))
            .map(({ isPrivate, ...rest }) => rest)
          : [],
        loveNotes: Array.isArray(ju.loveNotes)
          ? ju.loveNotes.filter((n) => n && typeof n === 'object' && allowedLevels.has(n.level || 'sweet'))
          : [],
        coupons: Array.isArray(ju.coupons)
          ? ju.coupons.filter((c) => c && typeof c === 'object' && allowedLevels.has(c.level || 'sweet'))
          : [],
      };
    }
  }
  return parsed;
}

export function generateGuestCode(excludedCode = '') {
  const excluded = String(excludedCode || '').trim().toUpperCase();
  let code = '';
  do {
    code = `GUEST-${crypto.randomInt(1000, 10000)}`;
  } while (code === excluded);
  return code;
}

export function getGuestAccessFromConfig(rawConfig) {
  try {
    const parsed = rawConfig
      ? (typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig)
      : {};
    const ga = parsed?.guestAccess;
    if (ga && typeof ga === 'object') {
      return {
        enabled: Boolean(ga.enabled && ga.code),
        showToVisitors: Boolean(ga.showToVisitors === true),
        code: typeof ga.code === 'string' ? ga.code.trim().toUpperCase() : '',
      };
    }
  } catch {
    // Ignore malformed JSON
  }
  return { enabled: false, showToVisitors: false, code: '' };
}

export async function setWebsiteGuestAccessByOwner(id, ownerId, { enabled, regenerate = false, showToVisitors = undefined }) {
  const [rows] = await executeWithDeletionStateFallback(
    "SELECT id, draft_config, published_config FROM websites WHERE id = ? AND owner_id = ? AND deletion_state = 'active' LIMIT 1",
    [id, ownerId],
  );
  const existing = rows[0];
  if (!existing) return null;

  const current = getGuestAccessFromConfig(existing.draft_config);
  let nextCode = current.code;
  if (enabled && (regenerate || !current.enabled || !nextCode)) {
    nextCode = generateGuestCode(current.code);
  }
  const nextShow = enabled
    ? (showToVisitors !== undefined ? Boolean(showToVisitors) : Boolean(current.showToVisitors))
    : false;
  const nextGuest = { enabled: Boolean(enabled), showToVisitors: nextShow, code: nextCode };

  const patchConfig = (raw) => {
    const obj = raw ? (typeof raw === 'string' ? JSON.parse(raw) : structuredClone(raw)) : {};
    obj.guestAccess = nextGuest;
    return obj;
  };

  const draft = patchConfig(existing.draft_config);
  const published = existing.published_config ? patchConfig(existing.published_config) : null;

  await executeWithDeletionStateFallback(
    `UPDATE websites
     SET draft_config = CAST(? AS JSON),
         published_config = ${published ? 'CAST(? AS JSON)' : 'NULL'}
     WHERE id = ? AND owner_id = ? AND deletion_state = 'active'`,
    published
      ? [JSON.stringify(draft), JSON.stringify(published), id, ownerId]
      : [JSON.stringify(draft), id, ownerId],
  );
  return { website: await findWebsiteByOwner(id, ownerId), guestAccess: nextGuest };
}

export async function setWebsitePreviewPasswordByOwner(id, ownerId, { enabled, password, hint }) {
  const [rows] = await executeWithDeletionStateFallback(
    "SELECT id, preview_password_hash, preview_password_hint, draft_config, published_config FROM websites WHERE id = ? AND owner_id = ? AND deletion_state = 'active' LIMIT 1",
    [id, ownerId],
  );
  const existing = rows[0];
  if (!existing) return null;

  let nextHash = existing.preview_password_hash;
  if (enabled && typeof password === 'string' && password.trim()) {
    nextHash = await bcrypt.hash(password.trim(), 10);
  }
  const nextEnabled = enabled && Boolean(nextHash) ? 1 : 0;
  const nextHint = typeof hint === 'string' ? hint.trim().slice(0, 255) : existing.preview_password_hint;

  // Strip any legacy plaintext password from draft_config & published_config
  const draft = sanitizePublishedConfig(existing.draft_config, { passwordEnabled: Boolean(nextEnabled), passwordHint: nextHint || '' });
  const published = existing.published_config
    ? sanitizePublishedConfig(existing.published_config, { passwordEnabled: Boolean(nextEnabled), passwordHint: nextHint || '' })
    : null;

  await executeWithDeletionStateFallback(
    `UPDATE websites
     SET preview_password_hash = ?,
         preview_password_enabled = ?,
         preview_password_hint = ?,
         draft_config = CAST(? AS JSON),
         published_config = ${published ? 'CAST(? AS JSON)' : 'NULL'}
     WHERE id = ? AND owner_id = ? AND deletion_state = 'active'`,
    published
      ? [nextHash, nextEnabled, nextHint || null, JSON.stringify(draft), JSON.stringify(published), id, ownerId]
      : [nextHash, nextEnabled, nextHint || null, JSON.stringify(draft), id, ownerId],
  );
  return findWebsiteByOwner(id, ownerId);
}

export async function publishWebsiteByOwner(id, ownerId) {
  const website = await findWebsiteByOwner(id, ownerId);
  if (!website) return null;
  const slug = website.slug || `${slugify(website.title)}-${crypto.randomBytes(4).toString('hex')}`;

  // Migrate any legacy plaintext password from draft_config on publish
  const [draftRows] = await executeWithDeletionStateFallback(
    "SELECT draft_config FROM websites WHERE id = ? AND owner_id = ? AND deletion_state = 'active' LIMIT 1",
    [id, ownerId],
  );
  const rawDraft = draftRows[0]?.draft_config
    ? (typeof draftRows[0].draft_config === 'string' ? JSON.parse(draftRows[0].draft_config) : draftRows[0].draft_config)
    : {};
  let pwEnabled = Number(website.preview_password_enabled) === 1 && Boolean(website.has_preview_password);
  let pwHint = website.preview_password_hint || '';
  const legacyPassword = getLegacyPreviewPassword(rawDraft);
  if (!website.has_preview_password && legacyPassword) {
    const legacyHash = await bcrypt.hash(legacyPassword, 10);
    pwEnabled = true;
    pwHint = rawDraft?.entry?.hint || pwHint;
    await executeWithDeletionStateFallback(
      "UPDATE websites SET preview_password_hash = ?, preview_password_enabled = 1, preview_password_hint = ? WHERE id = ? AND owner_id = ? AND deletion_state = 'active'",
      [legacyHash, pwHint || null, id, ownerId],
    );
  }

  const cleanDraft = sanitizePublishedConfig(rawDraft, { passwordEnabled: pwEnabled, passwordHint: pwHint });
  const cleanPublished = sanitizePublishedConfig(rawDraft, { passwordEnabled: pwEnabled, passwordHint: pwHint });
  await executeWithDeletionStateFallback(
    `UPDATE websites
     SET slug = ?, status = 'published', draft_config = CAST(? AS JSON),
         published_config = CAST(? AS JSON), published_at = CURRENT_TIMESTAMP(3)
     WHERE id = ? AND owner_id = ? AND deletion_state = 'active'`,
    [slug, JSON.stringify(cleanDraft), JSON.stringify(cleanPublished), id, ownerId],
  );
  await syncPublishedTracks(id, ownerId, true);
  await syncPublishedPageAssignments(id, ownerId, true);
  await syncPublishedPhotos(id, ownerId, true);
  await setMediaVisibility(collectConfigMediaIds(cleanPublished), id, ownerId, 'published');
  return findWebsiteByOwner(id, ownerId);
}

export async function unpublishWebsiteByOwner(id, ownerId) {
  const [result] = await executeWithDeletionStateFallback(
    `UPDATE websites
     SET status = 'draft', published_config = NULL, published_at = NULL
     WHERE id = ? AND owner_id = ? AND deletion_state = 'active'`,
    [id, ownerId],
  );
  if (result.affectedRows !== 1) return null;
  await syncPublishedTracks(id, ownerId, false);
  await syncPublishedPageAssignments(id, ownerId, false);
  await syncPublishedPhotos(id, ownerId, false);
  await revokeWebsiteMediaVisibility(id, ownerId);
  return findWebsiteByOwner(id, ownerId);
}

export async function findPublishedWebsiteBySlug(slug) {
  const [rows] = await executeWithDeletionStateFallback(
    `SELECT id, title, slug, published_config,
            preview_password_hash, preview_password_enabled, preview_password_hint,
            published_at, updated_at
     FROM websites
     WHERE slug = ? AND status = 'published' AND deletion_state = 'active' AND published_config IS NOT NULL
     LIMIT 1`,
    [slug],
  );
  const site = rows[0] || null;
  if (!site) return null;

  // Transparently migrate legacy plaintext password if still stored in published_config
  const parsed = typeof site.published_config === 'string' ? JSON.parse(site.published_config) : site.published_config;
  if (!site.preview_password_hash && parsed?.password?.enabled && parsed?.password?.placeholder) {
    const legacyHash = await bcrypt.hash(String(parsed.password.placeholder).trim(), 10);
    const hint = parsed?.entry?.hint || site.preview_password_hint || null;
    const clean = sanitizePublishedConfig(parsed, { passwordEnabled: true, passwordHint: hint || '' });
    await dbPool.execute(
      `UPDATE websites
       SET preview_password_hash = ?, preview_password_enabled = 1, preview_password_hint = ?,
           published_config = CAST(? AS JSON)
       WHERE id = ?`,
      [legacyHash, hint, JSON.stringify(clean), site.id],
    );
    site.preview_password_hash = legacyHash;
    site.preview_password_enabled = 1;
    site.preview_password_hint = hint;
    site.published_config = clean;
  }
  return site;
}

function remapMediaIds(value, idMap) {
  if (Array.isArray(value)) return value.map((item) => remapMediaIds(item, idMap));
  if (!value || typeof value !== 'object') return value;
  const result = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = typeof item === 'string' && idMap.has(item) ? idMap.get(item) : remapMediaIds(item, idMap);
  }
  return result;
}

function slugify(value) {
  return String(value || 'our-little-world')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'our-little-world';
}
