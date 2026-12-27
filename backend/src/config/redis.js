import Redis from 'ioredis';
import { env } from './env.js';

export const redis = new Redis({
  host: env.redis.host,
  port: env.redis.port,
  password: env.redis.password,
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
});

redis.on('error', () => {});

export async function checkRedis() {
  if (redis.status === 'wait') await redis.connect();
  await redis.ping();
}
