import path from 'node:path';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import crypto from 'node:crypto';

export const MAX_MEDIA_BYTES = Number(process.env.MAX_MEDIA_BYTES || 25 * 1024 * 1024);
export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
export const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/webm',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
]);
export const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
export const ALLOWED_DOCUMENT_TYPES = new Set(['application/pdf']);

export function computeSha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

/**
 * Inspect actual binary magic bytes rather than trusting filename or Content-Type header.
 */
export function detectRealMediaType(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 4) return null;

  // Images
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return 'image/png';
  }
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
      && bytes.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }

  // Audio
  if (bytes.subarray(0, 3).toString('ascii') === 'ID3') return 'audio/mpeg';
  // MPEG frame sync (11 bits set: 0xFF 0xE0..0xFF, valid layer != 00)
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) !== 0x00) {
    return 'audio/mpeg';
  }
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
      && bytes.subarray(8, 12).toString('ascii') === 'WAVE') {
    return 'audio/wav';
  }
  if (bytes.subarray(0, 4).toString('ascii') === 'OggS') return 'audio/ogg';

  // MP4 / M4A / MOV container ('ftyp' at byte 4)
  if (bytes.length >= 12 && bytes.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = bytes.subarray(8, 12).toString('ascii');
    if (brand.startsWith('M4A') || brand.startsWith('M4B')) return 'audio/mp4';
    if (brand.startsWith('qt')) return 'video/quicktime';
    return 'video/mp4';
  }

  // WebM (EBML header)
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'video/webm';
  }

  // PDF document (%PDF-)
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  return null;
}

export const inspectMediaMime = detectRealMediaType;

export function validateMediaFile({ mimeType, extension, size, bytes = null }) {
  if (!Number.isFinite(size) || size <= 0 || size > MAX_MEDIA_BYTES) return 'INVALID_SIZE';
  const normalizedExtension = extension.toLowerCase().replace(/^\./, '');
  const allowed = {
    'jpg': ALLOWED_IMAGE_TYPES,
    'jpeg': ALLOWED_IMAGE_TYPES,
    'png': ALLOWED_IMAGE_TYPES,
    'webp': ALLOWED_IMAGE_TYPES,
    'mp3': ALLOWED_AUDIO_TYPES,
    'm4a': ALLOWED_AUDIO_TYPES,
    'ogg': ALLOWED_AUDIO_TYPES,
    'wav': ALLOWED_AUDIO_TYPES,
    'mp4': new Set([...ALLOWED_VIDEO_TYPES, 'audio/mp4']),
    'webm': new Set([...ALLOWED_VIDEO_TYPES, ...ALLOWED_AUDIO_TYPES]),
    'mov': ALLOWED_VIDEO_TYPES,
    'pdf': ALLOWED_DOCUMENT_TYPES,
  }[normalizedExtension];
  if (!allowed || !allowed.has(mimeType)) return 'INVALID_TYPE';

  if (bytes) {
    const detected = detectRealMediaType(bytes);
    if (!detected) return 'INVALID_CONTENT';
    const isImageExt = ['jpg', 'jpeg', 'png', 'webp'].includes(normalizedExtension);
    const isAudioExt = ['mp3', 'm4a', 'ogg', 'wav'].includes(normalizedExtension);
    const isWebmAudio = normalizedExtension === 'webm' && ALLOWED_AUDIO_TYPES.has(mimeType);
    const isMp4Audio = normalizedExtension === 'mp4' && mimeType === 'audio/mp4';
    const isDocExt = normalizedExtension === 'pdf';
    if (isImageExt && !ALLOWED_IMAGE_TYPES.has(detected)) return 'INVALID_CONTENT';
    if (isAudioExt && !ALLOWED_AUDIO_TYPES.has(detected) && !(normalizedExtension === 'm4a' && detected === 'video/mp4')) {
      return 'INVALID_CONTENT';
    }
    if (isWebmAudio && detected !== 'video/webm') return 'INVALID_CONTENT';
    if (isMp4Audio && detected !== 'video/mp4' && detected !== 'audio/mp4') return 'INVALID_CONTENT';
    if (isDocExt && !ALLOWED_DOCUMENT_TYPES.has(detected)) return 'INVALID_CONTENT';
  }
  return null;
}

export function createStorageKey(category, userId, originalName, { isVariant = false } = {}) {
  const extension = path.extname(originalName).toLowerCase() || '.bin';
  const bucket = isVariant ? `${category}/variants` : category;
  return `${bucket}/${userId}/${crypto.randomUUID()}${extension}`;
}

export async function ensureStorageDirectories(rootDir) {
  await Promise.all([
    'images',
    'images/variants',
    'music',
    'music/variants',
    'voice-notes',
    'videos',
    'documents',
  ].map((name) => fs.mkdir(path.join(rootDir, name), { recursive: true })));
}

export class LocalMediaStorageAdapter {
  constructor(rootDir) { this.rootDir = rootDir; }
  resolveSafe(relativePath) {
    const target = path.resolve(this.rootDir, relativePath);
    if (!target.startsWith(path.resolve(this.rootDir) + path.sep)) {
      throw new Error('Unsafe storage path');
    }
    return target;
  }
  async put(relativePath, bytes) {
    const destination = this.resolveSafe(relativePath);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, bytes, { flag: 'wx', mode: 0o600 });
    return relativePath;
  }
  async get(relativePath) {
    return fs.readFile(this.resolveSafe(relativePath));
  }
  async stat(relativePath) {
    return fs.stat(this.resolveSafe(relativePath));
  }
  openReadStream(relativePath, options = {}) {
    return createReadStream(this.resolveSafe(relativePath), options);
  }
  async remove(relativePath) {
    const target = this.resolveSafe(relativePath);
    await fs.unlink(target).catch((error) => { if (error.code !== 'ENOENT') throw error; });
  }
}

/**
 * Private S3-compatible / Backblaze B2 / Cloudflare R2 storage adapter.
 * Accepts an injected S3 client (or dynamically imports @aws-sdk/client-s3 when configured).
 * Never exposes permanent object URLs or internal storage keys to clients.
 */
export class R2MediaStorageAdapter {
  constructor({
    bucket,
    endpoint,
    region = 'auto',
    accessKeyId,
    secretAccessKey,
    forcePathStyle = false,
    client = null,
    commands = null,
    presigner = null,
  }) {
    if (!bucket) throw new Error('Storage bucket is required for S3/R2/B2 storage');
    if (!endpoint) throw new Error('Storage endpoint is required for S3/R2/B2 storage');
    this.bucket = bucket;
    this.endpoint = String(endpoint || '').replace(/\/+$/, '');
    this.region = String(region || 'auto').trim() || 'auto';
    this.accessKeyId = accessKeyId;
    this.secretAccessKey = secretAccessKey;
    this.forcePathStyle = Boolean(forcePathStyle);
    this._client = client;
    this._commands = commands;
    this._presigner = presigner;
  }

  validateKey(key) {
    const safe = String(key || '');
    if (!safe || safe.includes('..') || safe.startsWith('/') || safe.startsWith('\\')) {
      throw new Error('Unsafe storage key');
    }
    return safe;
  }

  async _ensureClient() {
    if (this._client && this._commands) return { client: this._client, commands: this._commands };
    const sdk = await import('@aws-sdk/client-s3');
    this._commands = {
      PutObjectCommand: sdk.PutObjectCommand,
      GetObjectCommand: sdk.GetObjectCommand,
      HeadObjectCommand: sdk.HeadObjectCommand,
      DeleteObjectCommand: sdk.DeleteObjectCommand,
    };
    this._client = new sdk.S3Client({
      region: this.region,
      endpoint: this.endpoint,
      forcePathStyle: this.forcePathStyle,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey,
      },
    });
    return { client: this._client, commands: this._commands };
  }

  async put(storageKey, bytes, contentType = 'application/octet-stream') {
    const Key = this.validateKey(storageKey);
    const { client, commands } = await this._ensureClient();
    await client.send(new commands.PutObjectCommand({
      Bucket: this.bucket,
      Key,
      Body: bytes,
      ContentType: contentType,
    }));
    return Key;
  }

  async get(storageKey) {
    const Key = this.validateKey(storageKey);
    const { client, commands } = await this._ensureClient();
    const res = await client.send(new commands.GetObjectCommand({ Bucket: this.bucket, Key }));
    if (Buffer.isBuffer(res.Body)) return res.Body;
    if (res.Body?.transformToByteArray) {
      return Buffer.from(await res.Body.transformToByteArray());
    }
    const chunks = [];
    for await (const chunk of res.Body) chunks.push(chunk);
    return Buffer.concat(chunks);
  }

  async stat(storageKey) {
    const Key = this.validateKey(storageKey);
    const { client, commands } = await this._ensureClient();
    const res = await client.send(new commands.HeadObjectCommand({ Bucket: this.bucket, Key }));
    return { size: Number(res.ContentLength || 0) };
  }

  async openReadStreamAsync(storageKey, options = {}) {
    const Key = this.validateKey(storageKey);
    const { client, commands } = await this._ensureClient();
    const params = { Bucket: this.bucket, Key };
    if (options.start !== undefined && options.end !== undefined) {
      params.Range = `bytes=${options.start}-${options.end}`;
    } else if (options.start !== undefined) {
      params.Range = `bytes=${options.start}-`;
    }
    const res = await client.send(new commands.GetObjectCommand(params));
    return res.Body;
  }

  async getPresignedUrl(storageKey, { expiresIn = 300 } = {}) {
    const Key = this.validateKey(storageKey);
    const { client, commands } = await this._ensureClient();
    const ttl = Math.min(3600, Math.max(60, Math.round(Number(expiresIn) || 300)));
    const signer = this._presigner || (await import('@aws-sdk/s3-request-presigner')).getSignedUrl;
    const command = new commands.GetObjectCommand({ Bucket: this.bucket, Key });
    return signer(client, command, { expiresIn: ttl });
  }

  async remove(storageKey) {
    const Key = this.validateKey(storageKey);
    const { client, commands } = await this._ensureClient();
    await client.send(new commands.DeleteObjectCommand({ Bucket: this.bucket, Key })).catch((err) => {
      if (err?.name !== 'NoSuchKey' && err?.name !== 'NotFound' && err?.$metadata?.httpStatusCode !== 404) {
        throw err;
      }
    });
  }
}

export const S3MediaStorageAdapter = R2MediaStorageAdapter;

export function isTestStorageIsolationActive() {
  return process.env.NODE_ENV === 'test' || process.env.OLW_TEST_MODE === '1';
}

export function assertSafeTestStorageConfig(storageConfig) {
  const driver = String(storageConfig?.driver || 'local').toLowerCase();
  if (isTestStorageIsolationActive() && driver !== 'local' && storageConfig?.allowRemoteInTest !== true) {
    const err = new Error(`Refusing remote storage driver "${driver}" during automated tests.`);
    err.code = 'REMOTE_STORAGE_BLOCKED_IN_TEST';
    throw err;
  }
}

export function createMediaStorageAdapter(storageConfig, rootDir) {
  const driver = String(storageConfig?.driver || 'local').toLowerCase();
  if (isTestStorageIsolationActive() && driver !== 'local' && storageConfig?.allowRemoteInTest !== true) {
    return new LocalMediaStorageAdapter(rootDir);
  }
  if (driver === 's3' || driver === 'b2') {
    const s3 = storageConfig.s3 || {};
    return new S3MediaStorageAdapter({
      bucket: s3.bucket,
      endpoint: s3.endpoint,
      region: s3.region,
      accessKeyId: s3.accessKeyId,
      secretAccessKey: s3.secretAccessKey,
      forcePathStyle: true,
    });
  }
  if (driver === 'r2') {
    const r2 = storageConfig.r2 || {};
    const endpoint = r2.endpoint || (r2.accountId ? `https://${r2.accountId}.r2.cloudflarestorage.com` : '');
    return new R2MediaStorageAdapter({
      bucket: r2.bucket,
      endpoint,
      region: 'auto',
      accessKeyId: r2.accessKeyId,
      secretAccessKey: r2.secretAccessKey,
    });
  }
  return new LocalMediaStorageAdapter(rootDir);
}
