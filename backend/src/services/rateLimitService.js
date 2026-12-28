import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

export async function isLoginBlocked(key) {
  await redis.ping();
  const redisKey = `ratelimit:login:${key}`;
  const count = Number((await redis.get(redisKey)) || 0);
  if (count < env.loginRateMax) return { allowed: true, remaining: env.loginRateMax - count, retryAfter: 0 };
  const ttl = await redis.ttl(redisKey);
  return { allowed: false, remaining: 0, retryAfter: ttl > 0 ? ttl : env.loginRateWindowSeconds };
}

export async function consumeLoginAttempt(key) {
  await redis.ping();
  const redisKey = `ratelimit:login:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, env.loginRateWindowSeconds);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= env.loginRateMax, remaining: Math.max(0, env.loginRateMax - count), retryAfter: ttl > 0 ? ttl : env.loginRateWindowSeconds };
}

export async function clearLoginFailures(key) {
  await redis.del(`ratelimit:login:${key}`).catch(() => {});
}

export async function consumeRegisterAttempt(ipKey) {
  await redis.ping();
  const windowSec = 900;
  const max = 5;
  const redisKey = `ratelimit:register:${ipKey}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= max, remaining: Math.max(0, max - count), retryAfter: ttl > 0 ? ttl : windowSec };
}

export async function consumeFeedbackAttempt(key) {
  await redis.ping();
  const redisKey = `ratelimit:feedback:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, env.feedbackRateWindowSeconds);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= env.feedbackRateMax, remaining: Math.max(0, env.feedbackRateMax - count), retryAfter: ttl > 0 ? ttl : env.feedbackRateWindowSeconds };
}

export async function consumeOtpAttempt(key) {
  await redis.ping();
  const windowSec = 900;
  const max = 5;
  const redisKey = `ratelimit:otp:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= max, remaining: Math.max(0, max - count), retryAfter: ttl > 0 ? ttl : windowSec };
}

export async function consumePasswordResetAttempt(key) {
  await redis.ping();
  const windowSec = 900;
  const max = 5;
  const redisKey = `ratelimit:pwreset:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= max, remaining: Math.max(0, max - count), retryAfter: ttl > 0 ? ttl : windowSec };
}

export async function consumePreviewUnlockAttempt(slug, ip) {
  await redis.ping();
  const windowSec = 900;
  const max = 12;
  const redisKey = `ratelimit:unlock:${slug}:${ip}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return {
    allowed: count <= max,
    count,
    captchaRequired: count >= 3,
    retryAfter: ttl > 0 ? ttl : windowSec,
  };
}

export async function getPreviewUnlockCount(slug, ip) {
  const val = await redis.get(`ratelimit:unlock:${slug}:${ip}`).catch(() => null);
  return Number(val || 0);
}

export async function resetPreviewUnlockCount(slug, ip) {
  await redis.del(`ratelimit:unlock:${slug}:${ip}`).catch(() => {});
}

export async function consumeInviteAttempt(userId, websiteId) {
  await redis.ping();
  const windowSec = 900;
  const max = 8;
  const redisKey = `ratelimit:invite:${userId}:${websiteId}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= max, remaining: Math.max(0, max - count), retryAfter: ttl > 0 ? ttl : windowSec };
}

export async function consumeDailyInviteAttempt(userId) {
  await redis.ping();
  const windowSec = 86400;
  const max = 20;
  const redisKey = `ratelimit:invite-daily:${userId}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= max, remaining: Math.max(0, max - count), retryAfter: ttl > 0 ? ttl : windowSec };
}
