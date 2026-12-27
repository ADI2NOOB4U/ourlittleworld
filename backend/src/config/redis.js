import Redis from 'ioredis';
import { env } from './env.js';

export function buildRedisClientArgs(redisConfig = env.redis) {
  const baseOptions = {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  };
  if (redisConfig.url) {
    const isTls = String(redisConfig.url).toLowerCase().startsWith('rediss://');
    return {
      url: redisConfig.url,
      options: isTls ? { ...baseOptions, tls: {} } : baseOptions,
    };
  }
  return {
    url: null,
    options: {
      ...baseOptions,
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password,
    },
  };
}

const redisArgs = buildRedisClientArgs(env.redis);
export const redis = redisArgs.url
  ? new Redis(redisArgs.url, redisArgs.options)
  : new Redis(redisArgs.options);

redis.on('error', () => {});

export async function checkRedis() {
  if (redis.status === 'wait') await redis.connect();
  await redis.ping();
}
