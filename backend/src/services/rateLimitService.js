import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

export async function consumeLoginAttempt(key) {
  await redis.ping();
  const redisKey = `ratelimit:login:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, env.loginRateWindowSeconds);
  const ttl = await redis.ttl(redisKey);
  return { allowed: count <= env.loginRateMax, remaining: Math.max(0, env.loginRateMax - count), retryAfter: ttl > 0 ? ttl : env.loginRateWindowSeconds };
}
