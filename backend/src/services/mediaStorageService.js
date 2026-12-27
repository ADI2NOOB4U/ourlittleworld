import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';

export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_AUDIO_TYPES = new Set(['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav']);
export const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

export function validateMediaFile({ mimeType, extension, size }) {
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
    'mp4': ALLOWED_VIDEO_TYPES,
    'webm': ALLOWED_VIDEO_TYPES,
    'mov': ALLOWED_VIDEO_TYPES,
  }[normalizedExtension];
  if (!allowed || !allowed.has(mimeType)) return 'INVALID_TYPE';
  return null;
}

export function createStorageKey(category, userId, originalName) {
  const extension = path.extname(originalName).toLowerCase();
  return `${category}/${userId}/${crypto.randomUUID()}${extension}`;
}

export async function ensureStorageDirectories(rootDir) {
  await Promise.all(['images', 'music', 'voice-notes', 'videos'].map((name) => fs.mkdir(path.join(rootDir, name), { recursive: true })));
}

export class LocalMediaStorageAdapter {
  constructor(rootDir) { this.rootDir = rootDir; }
  async put(relativePath, bytes) {
    const destination = path.resolve(this.rootDir, relativePath);
    if (!destination.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Unsafe storage path');
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, bytes, { flag: 'wx', mode: 0o600 });
    return relativePath;
  }
  async get(relativePath) {
    const source = path.resolve(this.rootDir, relativePath);
    if (!source.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Unsafe storage path');
    return fs.readFile(source);
  }
  async remove(relativePath) {
    const target = path.resolve(this.rootDir, relativePath);
    if (!target.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Unsafe storage path');
    await fs.unlink(target).catch((error) => { if (error.code !== 'ENOENT') throw error; });
  }
}
