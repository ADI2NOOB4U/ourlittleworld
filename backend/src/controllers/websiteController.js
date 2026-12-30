import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createWebsite,
  completeWebsiteDeletionJob,
  deleteWebsiteByOwner,
  finalizeWebsiteDeletion,
  findWebsiteDeletionJobByOwner,
  markWebsitePendingDeletion,
  websiteHasExternalMediaReferences,
  duplicateWebsiteByOwner,
  findPublishedWebsiteBySlug,
  findWebsiteByOwner,
  getGuestAccessFromConfig,
  listWebsitesByOwner,
  publishWebsiteByOwner,
  sanitizePublishedConfig,
  setWebsiteGuestAccessByOwner,
  setWebsitePreviewPasswordByOwner,
  unpublishWebsiteByOwner,
  updateWebsiteByOwner,
} from '../models/websiteModel.js';
import {
  consumeInviteAttempt,
  consumeDailyInviteAttempt,
  consumePreviewUnlockAttempt,
  getPreviewUnlockCount,
  resetPreviewUnlockCount,
} from '../services/rateLimitService.js';
import { listWebsiteMediaKeysByOwner } from '../models/mediaModel.js';
import { createMediaStorageAdapter } from '../services/mediaStorageService.js';
import { verifyTurnstileToken } from '../services/turnstileService.js';
import { sendEmail, recipientInvitationEmail } from '../services/emailService.js';
import { env } from '../config/env.js';
import {
  issuePreviewUnlock,
  previewUnlockCookieOptions,
  revokeWebsiteUnlocks,
  unlockCookieName,
} from '../services/previewUnlockService.js';

const storageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../storage');

function websiteNotFound(res) {
  return res.status(404).json({ error: 'WEBSITE_NOT_FOUND', message: 'Website not found' });
}

export async function listWebsites(req, res, next) {
  try {
    res.json({ websites: await listWebsitesByOwner(req.user.id) });
  } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try {
    const website = await createWebsite({
      ownerId: req.user.id,
      title: req.validatedBody.title,
      draftConfig: req.validatedBody.draftConfig,
    });
    res.status(201).json({ website });
  } catch (error) { next(error); }
}

export async function getOne(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    res.json({ website });
  } catch (error) { next(error); }
}

export async function update(req, res, next) {
  try {
    const result = await updateWebsiteByOwner(req.params.id, req.user.id, {
      title: req.validatedBody.title,
      draftConfig: req.validatedBody.draftConfig,
      expectedUpdatedAt: req.validatedBody.expectedUpdatedAt,
    });
    if (!result) return websiteNotFound(res);
    if (result.conflict) {
      return res.status(409).json({
        error: 'DRAFT_CONFLICT',
        message: 'This draft was updated in another tab or session. Reload to avoid overwriting newer changes.',
        website: result.website,
      });
    }
    res.json({ website: result });
  } catch (error) { next(error); }
}

export async function duplicate(req, res, next) {
  try {
    const website = await duplicateWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    res.status(201).json({ website });
  } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) {
      return res.status(400).json({ error: 'INVALID_WEBSITE_ID', message: 'Website ID is invalid' });
    }
    let job = await findWebsiteDeletionJobByOwner(req.params.id, req.user.id);
    if (!job) {
      const owned = await findWebsiteByOwner(req.params.id, req.user.id);
      if (!owned) {
        const pending = await markWebsitePendingDeletion(req.params.id, req.user.id);
        if (!pending) return websiteNotFound(res);
      }
      if (await websiteHasExternalMediaReferences(req.params.id, req.user.id)) {
        return res.status(409).json({ error: 'WEBSITE_MEDIA_SHARED', message: 'This website has media referenced by another website. Remove those references before deleting it.' });
      }
      await markWebsitePendingDeletion(req.params.id, req.user.id);
      const mediaKeys = await listWebsiteMediaKeysByOwner(req.params.id, req.user.id);
      job = await finalizeWebsiteDeletion(req.params.id, req.user.id, mediaKeys);
      if (!job) return websiteNotFound(res);
    }
    const storage = createMediaStorageAdapter(env.storage, storageRoot);
    for (const key of job.storage_keys) {
      try {
        await storage.remove(key);
      } catch (cause) {
        const error = new Error('Website media cleanup failed; the website record was kept so deletion can be retried.');
        error.status = 503;
        error.code = 'WEBSITE_MEDIA_CLEANUP_FAILED';
        error.cause = cause;
        throw error;
      }
    }
    if (job.legacy_schema) {
      await deleteWebsiteByOwner(req.params.id, req.user.id);
    } else {
      await completeWebsiteDeletionJob(req.params.id, req.user.id);
    }
    await revokeWebsiteUnlocks(req.params.id).catch(() => {});
    res.status(204).end();
  } catch (error) { next(error); }
}

export async function sendInvitation(req, res, next) {
  try {
    const website = await findWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    if (website.status !== 'published' || !website.slug) {
      return res.status(400).json({
        error: 'WEBSITE_NOT_PUBLISHED',
        message: 'Publish your website before sending an email invitation.',
      });
    }

    const { recipientEmail, message, includePasscode, passcode } = req.body || {};
    const email = String(recipientEmail || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Enter a valid recipient email address.' });
    }
    const cleanMessage = String(message || '').trim().slice(0, 1200);
    const cleanPasscode = includePasscode && typeof passcode === 'string'
      ? passcode.trim().slice(0, 120)
      : '';

    const rate = await consumeInviteAttempt(req.user.id, website.id);
    if (!rate.allowed) {
      res.set('Retry-After', String(rate.retryAfter));
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many invitations sent recently. Please wait a few minutes before trying again.',
      });
    }

    const dailyRate = await consumeDailyInviteAttempt(req.user.id);
    if (!dailyRate.allowed) {
      res.set('Retry-After', String(dailyRate.retryAfter));
      return res.status(429).json({
        error: 'DAILY_INVITE_LIMIT',
        message: 'Daily invitation limit reached (20 per day). Please try again tomorrow.',
      });
    }

    const shareUrl = new URL('/', env.frontendUrl);
    shareUrl.searchParams.set('public', website.slug);

    const payload = recipientInvitationEmail({
      websiteTitle: website.title,
      message: cleanMessage,
      url: shareUrl.toString(),
      passcode: cleanPasscode,
    });

    const result = await sendEmail({ to: email, subject: payload.subject, html: payload.html });
    if (result.development) {
      return res.status(200).json({
        delivered: false,
        development: true,
        reason: 'EMAIL_DEV_MODE',
        message: 'Live email sending is paused in development mode (EMAIL_DEV_MODE=true). Use your mail app fallback below.',
        shareUrl: shareUrl.toString(),
      });
    }
    return res.json({
      delivered: true,
      development: false,
      remaining: rate.remaining,
      shareUrl: shareUrl.toString(),
    });
  } catch (error) {
    if (error.message === 'Email delivery failed' || error.message === 'Transactional email is not configured') {
      return res.status(502).json({
        error: 'EMAIL_DELIVERY_FAILED',
        message: 'Could not deliver the email right now. Use your mail app fallback below.',
      });
    }
    next(error);
  }
}

export async function publish(req, res, next) {
  try {
    const website = await publishWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    res.json({
      website,
      publicUrl: `/?public=${encodeURIComponent(website.slug)}`,
    });
  } catch (error) { next(error); }
}

export async function unpublish(req, res, next) {
  try {
    const website = await unpublishWebsiteByOwner(req.params.id, req.user.id);
    if (!website) return websiteNotFound(res);
    await revokeWebsiteUnlocks(req.params.id).catch(() => {});
    res.json({ website });
  } catch (error) { next(error); }
}

function publicGuestPayload(guestAccess) {
  const enabled = Boolean(guestAccess?.enabled && guestAccess?.code);
  return {
    enabled,
    showToVisitors: false,
    code: '',
  };
}

function buildLockedPublicConfig(cleanConfig, hint = '', guestAccess = { enabled: false, showToVisitors: false, code: '' }) {
  return {
    title: cleanConfig?.title || 'Our Little World',
    entry: {
      title: cleanConfig?.entry?.title || 'Our Little World',
      copy: cleanConfig?.entry?.copy || 'Somewhere only the two of us know.',
      button: cleanConfig?.entry?.button || 'Tap to begin',
      hint: hint || cleanConfig?.entry?.hint || '',
    },
    password: {
      enabled: true,
      label: cleanConfig?.password?.label || 'Our secret word',
      wrongMessage: cleanConfig?.password?.wrongMessage || 'Hmmmm... someone forgot our little secret?',
    },
    guestAccess: publicGuestPayload(guestAccess),
    theme: cleanConfig?.theme || { preset: 'deep-wine' },
    appearance: cleanConfig?.appearance || { preset: 'deep-wine' },
    features: {
      entryLock: true,
      music: cleanConfig?.features?.music !== false && cleanConfig?.playlist?.enabled !== false,
    },
  };
}

export async function setGuestAccess(req, res, next) {
  try {
    const { enabled, regenerate, showToVisitors } = req.body || {};
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'enabled flag is required' });
    }
    const result = await setWebsiteGuestAccessByOwner(req.params.id, req.user.id, {
      enabled,
      regenerate: Boolean(regenerate),
      showToVisitors: showToVisitors === undefined ? undefined : Boolean(showToVisitors),
    });
    if (!result) return websiteNotFound(res);
    await revokeWebsiteUnlocks(req.params.id).catch(() => {});
    return res.json({ website: result.website, guestAccess: result.guestAccess });
  } catch (error) { next(error); }
}

function timingSafeCodeMatch(candidate, expected) {
  if (!candidate || !expected) return false;
  const a = Buffer.from(candidate.trim().toUpperCase(), 'utf8');
  const b = Buffer.from(expected.trim().toUpperCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isDefaultDemoPasscode(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '') === 'ourlittleworld';
}

export async function setPreviewPassword(req, res, next) {
  try {
    const { enabled, password, hint } = req.body || {};
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'enabled flag is required' });
    }
    if (enabled && password !== undefined) {
      if (typeof password !== 'string' || password.trim().length > 120) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Password must be between 4 and 120 characters' });
      }
      const trimmed = password.trim();
      if (trimmed.length > 0 && trimmed.length < 4) {
        return res.status(400).json({ error: 'WEAK_PASSCODE', message: 'Passcode must be at least 4 characters long.' });
      }
      if (isDefaultDemoPasscode(trimmed)) {
        return res.status(400).json({ error: 'WEAK_PASSCODE', message: 'Choose a personal passcode instead of the default demo word.' });
      }
    }
    const website = await setWebsitePreviewPasswordByOwner(req.params.id, req.user.id, { enabled, password, hint });
    if (!website) return websiteNotFound(res);
    if (enabled && !website.has_preview_password) {
      return res.status(400).json({ error: 'PASSWORD_REQUIRED', message: 'Enter a secret word to enable password protection.' });
    }
    await revokeWebsiteUnlocks(req.params.id).catch(() => {});
    res.json({
      website,
      passwordProtected: Boolean(website.preview_password_enabled && website.has_preview_password),
      passwordHint: website.preview_password_hint || '',
    });
  } catch (error) { next(error); }
}

export async function getPublic(req, res, next) {
  try {
    const website = await findPublishedWebsiteBySlug(req.params.slug);
    if (!website) {
      return res.status(404).json({ error: 'PUBLIC_WEBSITE_NOT_FOUND', message: 'This published website is unavailable' });
    }
    const passwordRequired = Boolean(website.preview_password_enabled && website.preview_password_hash);
    const cleanConfig = sanitizePublishedConfig(website.published_config, {
      passwordEnabled: passwordRequired,
      passwordHint: website.preview_password_hint || '',
    });
    const ipKey = (req.ip || '').replace(/[^a-zA-Z0-9:.]/g, '_');
    const failures = passwordRequired ? await getPreviewUnlockCount(website.slug, ipKey) : 0;
    const guestAccess = getGuestAccessFromConfig(website.published_config);

    res.json({
      website: {
        title: website.title,
        slug: website.slug,
        passwordRequired,
        passwordHint: website.preview_password_hint || '',
        guestAccess: publicGuestPayload(guestAccess),
        captchaRequired: failures >= 3,
        config: passwordRequired ? buildLockedPublicConfig(cleanConfig, website.preview_password_hint || '', guestAccess) : cleanConfig,
        publishedAt: website.published_at,
      },
    });
  } catch (error) { next(error); }
}

export async function unlockPublic(req, res, next) {
  try {
    const website = await findPublishedWebsiteBySlug(req.params.slug);
    if (!website) {
      return res.status(404).json({ error: 'PUBLIC_WEBSITE_NOT_FOUND', message: 'This published website is unavailable' });
    }
    const passwordRequired = Boolean(website.preview_password_enabled && website.preview_password_hash);
    if (!passwordRequired) {
      const cleanConfig = sanitizePublishedConfig(website.published_config, { passwordEnabled: false });
      return res.json({ unlocked: true, config: cleanConfig });
    }

    const ipKey = (req.ip || '').replace(/[^a-zA-Z0-9:.]/g, '_');
    const limit = await consumePreviewUnlockAttempt(website.slug, ipKey);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return res.status(429).json({
        error: 'RATE_LIMITED',
        captchaRequired: true,
        message: 'Too many attempts. Please wait a few minutes and try again.',
      });
    }

    if (limit.captchaRequired) {
      const captcha = await verifyTurnstileToken({
        token: req.body?.turnstileToken || req.headers['x-turnstile-token'],
        remoteIp: req.ip || '',
      });
      if (!captcha.ok) {
        return res.status(400).json({
          error: captcha.code || 'CAPTCHA_REQUIRED',
          captchaRequired: true,
          message: 'Please complete the security check before trying again.',
        });
      }
    }

    const candidate = String(req.body?.password || '').trim();
    const privateMatched = candidate
      && !isDefaultDemoPasscode(candidate)
      && await bcrypt.compare(candidate, website.preview_password_hash);
    const guestAccess = getGuestAccessFromConfig(website.published_config);
    const guestMatched = !privateMatched && guestAccess.enabled && timingSafeCodeMatch(candidate, guestAccess.code);
    if (!privateMatched && !guestMatched) {
      return res.status(401).json({
        error: 'INVALID_PREVIEW_PASSWORD',
        captchaRequired: limit.count >= 2,
        message: 'Incorrect passcode. Please try again.',
      });
    }

    await resetPreviewUnlockCount(website.slug, ipKey);
    const unlockToken = await issuePreviewUnlock(website.id);
    res.cookie(unlockCookieName(website.id), unlockToken, previewUnlockCookieOptions());
    const cleanConfig = sanitizePublishedConfig(website.published_config, {
      passwordEnabled: true,
      passwordHint: website.preview_password_hint || '',
    });
    return res.json({ unlocked: true, accessType: privateMatched ? 'private' : 'guest', config: cleanConfig });
  } catch (error) { next(error); }
}
