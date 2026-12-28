import Redis from 'ioredis';
import { env } from './env.js';

const REDIS_READY_TIMEOUT_MS = 10_000;
const REDIS_COMMAND_TIMEOUT_MS = 5_000;
const REDIS_RECONNECT_MAX_DELAY_MS = 5_000;

export function redisRetryStrategy(times) {
  // Exponential backoff capped at 5s with a finite ceiling to avoid reconnect storms
  if (times > 10) return null;
  return Math.min(200 * (2 ** Math.max(0, times - 1)), REDIS_RECONNECT_MAX_DELAY_MS);
}

function redisConfigError(reason = 'Check REDIS_URL or REDIS_HOST and REDIS_PORT.') {
  return Object.assign(
    new Error(`Redis configuration is invalid. ${reason}`),
    { code: 'REDIS_CONFIG_INVALID' },
  );
}

export function buildRedisClientArgs(redisConfig = env.redis) {
  const baseOptions = {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    commandTimeout: REDIS_COMMAND_TIMEOUT_MS,
    retryStrategy: redisRetryStrategy,
  };
  if (redisConfig.url) {
    const rawUrl = String(redisConfig.url).trim();
    if (!rawUrl) {
      throw redisConfigError('REDIS_URL is empty.');
    }
    if ((rawUrl.startsWith('"') && rawUrl.endsWith('"')) || (rawUrl.startsWith("'") && rawUrl.endsWith("'"))) {
      throw redisConfigError('Remove surrounding quotes from REDIS_URL.');
    }
    if (!rawUrl.includes('://')) {
      throw redisConfigError('REDIS_URL must include the redis:// or rediss:// scheme (do not pass bare host:port).');
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      throw redisConfigError('REDIS_URL is malformed.');
    }
    if (!['redis:', 'rediss:'].includes(parsedUrl.protocol)) {
      throw redisConfigError('REDIS_URL must use the redis:// or rediss:// protocol.');
    }
    if (!parsedUrl.hostname) {
      throw redisConfigError('REDIS_URL is missing a hostname.');
    }
    if (parsedUrl.port) {
      const portNum = Number(parsedUrl.port);
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        throw redisConfigError('REDIS_URL port must be between 1 and 65535.');
      }
    }
    const isProduction = (redisConfig.nodeEnv || env.nodeEnv) === 'production';
    const hostLower = parsedUrl.hostname.toLowerCase();
    if (isProduction && ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(hostLower)) {
      throw redisConfigError('REDIS_URL must not point to localhost in production.');
    }
    const isTls = parsedUrl.protocol === 'rediss:';
    return {
      url: rawUrl,
      options: {
        ...baseOptions,
        connectTimeout: REDIS_READY_TIMEOUT_MS,
        ...(isTls ? { tls: {} } : {}),
      },
    };
  }
  if (
    typeof redisConfig.host !== 'string'
    || !redisConfig.host.trim()
    || !Number.isInteger(Number(redisConfig.port))
    || Number(redisConfig.port) < 1
    || Number(redisConfig.port) > 65535
  ) {
    throw redisConfigError();
  }
  return {
    url: null,
    options: {
      ...baseOptions,
      connectTimeout: REDIS_READY_TIMEOUT_MS,
      host: redisConfig.host,
      port: Number(redisConfig.port),
      password: redisConfig.password,
    },
  };
}

export function getRedisErrorDetails(error) {
  const code = String(error?.code || '').toUpperCase();
  const message = String(error?.message || '').toUpperCase();
  const canonicalActions = {
    REDIS_CONFIG_INVALID: 'Check REDIS_URL or REDIS_HOST and REDIS_PORT in the active local configuration.',
    REDIS_AUTH_FAILED: 'Check the Redis username and password in the active local configuration.',
    REDIS_DNS_FAILED: 'Check Redis hostname resolution and REDIS_URL or REDIS_HOST.',
    REDIS_CONNECTION_FAILED: 'Check that Redis is running and that its host and port are reachable.',
    REDIS_TIMEOUT: 'Check Redis reachability and authentication; startup readiness timed out.',
    REDIS_PING_FAILED: 'Redis connected but did not return PONG; check Redis service health and permissions.',
  };
  if (canonicalActions[code]) return { code, action: canonicalActions[code] };

  if (code === 'ERR_INVALID_URL') {
    return {
      code: 'REDIS_CONFIG_INVALID',
      action: 'Check REDIS_URL or REDIS_HOST and REDIS_PORT in the active local configuration.',
    };
  }
  if (code === 'WRONGPASS' || code === 'NOAUTH' || /\b(WRONGPASS|NOAUTH)\b/.test(message)) {
    return {
      code: 'REDIS_AUTH_FAILED',
      action: 'Check the Redis username and password in the active local configuration.',
    };
  }
  if (['ENOTFOUND', 'EAI_AGAIN', 'ENODATA'].includes(code)) {
    return {
      code: 'REDIS_DNS_FAILED',
      action: 'Check Redis hostname resolution and REDIS_URL or REDIS_HOST.',
    };
  }
  if (['ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH'].includes(code)) {
    return {
      code: 'REDIS_CONNECTION_FAILED',
      action: 'Check that Redis is running and that its host and port are reachable.',
    };
  }
  if (code === 'REDIS_CONNECTION_CLOSED') {
    return {
      code: 'REDIS_CONNECTION_FAILED',
      action: 'Redis closed the connection before becoming ready; check Redis service health.',
    };
  }
  if (code === 'ETIMEDOUT' || code === 'REDIS_READY_TIMEOUT') {
    return {
      code: 'REDIS_TIMEOUT',
      action: 'Check Redis reachability and authentication; startup readiness timed out.',
    };
  }
  if (code === 'REDIS_PING_FAILED') {
    return {
      code: 'REDIS_PING_FAILED',
      action: 'Redis connected but did not return PONG; check Redis service health and permissions.',
    };
  }
  return {
    code: 'REDIS_UNAVAILABLE',
    action: 'Check Redis service health and the active Redis connection settings.',
  };
}

function timeoutError(code, message) {
  return Object.assign(new Error(message), { code });
}

function waitForReady(client, timeoutMs) {
  if (client.status === 'ready') return Promise.resolve();

  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      client.removeListener('ready', onReady);
      client.removeListener('error', onError);
      client.removeListener('end', onEnd);
    };
    const finish = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onReady = () => finish();
    const onError = (error) => finish(error);
    const onEnd = () => finish(timeoutError('REDIS_CONNECTION_CLOSED', 'Redis connection closed before ready.'));
    const timer = setTimeout(
      () => finish(timeoutError('REDIS_READY_TIMEOUT', 'Redis connection readiness timed out.')),
      timeoutMs,
    );

    client.once('ready', onReady);
    client.once('error', onError);
    client.once('end', onEnd);
    if (client.status === 'ready') {
      finish();
      return;
    }
    if (client.status === 'wait' || client.status === 'end') {
      try {
        Promise.resolve(client.connect()).catch(finish);
      } catch (error) {
        finish(error);
      }
    }
  });
}

function withTimeout(promise, timeoutMs) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(timeoutError('REDIS_READY_TIMEOUT', 'Redis readiness check timed out.')),
        timeoutMs,
      );
    }),
  ]).finally(() => clearTimeout(timer));
}

function readinessError(error) {
  const details = getRedisErrorDetails(error);
  return Object.assign(
    new Error(`Redis readiness failed (${details.code}). ${details.action}`),
    { code: details.code },
  );
}

const redisArgs = buildRedisClientArgs(env.redis);
export const redis = redisArgs.url
  ? new Redis(redisArgs.url, redisArgs.options)
  : new Redis(redisArgs.options);

redis.on('error', (error) => {
  const details = getRedisErrorDetails(error);
  console.error(`Redis client error (${details.code}). ${details.action}`);
});

const inFlightChecks = new WeakMap();

export async function checkRedis(client = redis) {
  const existing = inFlightChecks.get(client);
  if (existing) return existing;

  const checkPromise = (async () => {
    try {
      await waitForReady(client, REDIS_READY_TIMEOUT_MS);
      const pong = await withTimeout(client.ping(), REDIS_READY_TIMEOUT_MS);
      if (pong !== 'PONG') {
        throw timeoutError('REDIS_PING_FAILED', 'Redis PING did not return PONG.');
      }
    } catch (error) {
      throw readinessError(error);
    }
  })().finally(() => {
    inFlightChecks.delete(client);
  });

  inFlightChecks.set(client, checkPromise);
  return checkPromise;
}

export async function closeRedis(client = redis) {
  try {
    if (client.status === 'ready' || client.status === 'connecting' || client.status === 'reconnecting') {
      await withTimeout(client.quit(), 3_000);
    } else {
      client.disconnect();
    }
  } catch {
    client.disconnect();
  }
}
