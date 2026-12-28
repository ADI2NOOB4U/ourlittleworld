import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const isolatedEnvDir = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-redis-readiness-test-'));
process.env.DOTENV_CONFIG_PATH = path.join(isolatedEnvDir, 'empty.env');
await fs.writeFile(process.env.DOTENV_CONFIG_PATH, '');
process.env.REDIS_URL = '';
process.env.REDIS_HOST = '127.0.0.1';
process.env.REDIS_PORT = '6380';
process.env.REDIS_PASSWORD = 'test-only-rehearsal-password';

const { checkRedis, closeRedis, getRedisErrorDetails, redis, redisRetryStrategy, buildRedisClientArgs } = await import('../src/config/redis.js');
const { startListeningAfterRedisReady } = await import('../src/services/serverStartup.js');

function createRedisClient({
  status = 'wait',
  connectError = null,
  pingResponse = 'PONG',
} = {}) {
  const client = new EventEmitter();
  client.status = status;
  client.connect = async () => {
    if (connectError) throw connectError;
    client.status = 'ready';
    client.emit('ready');
  };
  client.ping = async () => pingResponse;
  return client;
}

test('Redis readiness waits for connection and PING before startup can listen', async () => {
  const calls = [];
  const client = createRedisClient();
  const originalConnect = client.connect;
  client.connect = async () => {
    calls.push('connect');
    await originalConnect();
  };
  client.ping = async () => {
    calls.push('ping');
    return 'PONG';
  };

  const listener = {};
  const result = await startListeningAfterRedisReady({
    checkRedis: () => checkRedis(client),
    listen: () => {
      calls.push('listen');
      return listener;
    },
  });

  assert.equal(result, listener);
  assert.deepEqual(calls, ['connect', 'ping', 'listen']);
});

test('Redis readiness waits for an already-started connection', async () => {
  const client = createRedisClient({ status: 'connecting' });
  let connectCalled = false;
  client.connect = async () => { connectCalled = true; };
  const readiness = checkRedis(client);
  client.status = 'ready';
  client.emit('ready');

  await readiness;
  assert.equal(connectCalled, false);
});

test('Redis connection failure is sanitized and prevents listening', async () => {
  const client = createRedisClient({
    connectError: Object.assign(new Error('connect ECONNREFUSED secret-url-value'), { code: 'ECONNREFUSED' }),
  });
  let listenCalled = false;
  let startupError = null;

  const result = await startListeningAfterRedisReady({
    checkRedis: () => checkRedis(client),
    listen: () => { listenCalled = true; },
    onRedisError: (error) => { startupError = error; },
  });
  assert.equal(result, null);
  assert.equal(startupError.code, 'REDIS_CONNECTION_FAILED');
  assert.doesNotMatch(startupError.message, /secret-url-value/);
  assert.match(startupError.message, /Check that Redis is running/);
  assert.equal(listenCalled, false);
});

test('Redis authentication failure is actionable without exposing credentials', async () => {
  const client = createRedisClient({
    connectError: Object.assign(
      new Error('WRONGPASS redis://user:private-password@redis.example:6380'),
      { code: 'WRONGPASS' },
    ),
  });

  await assert.rejects(checkRedis(client), (error) => {
    assert.equal(error.code, 'REDIS_AUTH_FAILED');
    assert.match(error.message, /Check the Redis username and password/);
    assert.doesNotMatch(error.message, /private-password|redis:\/\//);
    return true;
  });
});

test('Redis PING failure prevents readiness', async () => {
  const client = createRedisClient({ status: 'ready', pingResponse: 'NOPE' });
  await assert.rejects(checkRedis(client), { code: 'REDIS_PING_FAILED' });
});

test('Redis error-event logging omits raw messages, URLs, and passwords', () => {
  const originalError = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args.join(' '));
  try {
    const error = new Error('WRONGPASS redis://user:private-password@redis.example:6380');
    error.name = 'ReplyError';
    redis.emit('error', error);
  } finally {
    console.error = originalError;
  }

  const output = logs.join('\n');
  assert.match(output, /REDIS_AUTH_FAILED/);
  assert.doesNotMatch(output, /private-password|redis:\/\//);
});

test('Redis error details classify DNS failures without echoing the hostname', () => {
  const details = getRedisErrorDetails(Object.assign(
    new Error('getaddrinfo ENOTFOUND private.redis.internal'),
    { code: 'ENOTFOUND' },
  ));
  assert.equal(details.code, 'REDIS_DNS_FAILED');
  assert.doesNotMatch(details.action, /private\.redis\.internal/);
});

test('concurrent checkRedis calls share one in-flight connect and PING', async () => {
  const client = createRedisClient();
  let connectCount = 0;
  let pingCount = 0;
  client.connect = async () => {
    connectCount += 1;
    await new Promise((r) => setTimeout(r, 25));
    client.status = 'ready';
    client.emit('ready');
  };
  client.ping = async () => {
    pingCount += 1;
    await new Promise((r) => setTimeout(r, 15));
    return 'PONG';
  };

  await Promise.all([checkRedis(client), checkRedis(client), checkRedis(client)]);
  assert.equal(connectCount, 1);
  assert.equal(pingCount, 1);
});

test('Redis config enforces commandTimeout, enableOfflineQueue=false, and bounded retryStrategy', () => {
  const args = buildRedisClientArgs({ url: '', host: '127.0.0.1', port: 6380, password: 'pw' });
  assert.equal(args.options.enableOfflineQueue, false);
  assert.equal(args.options.commandTimeout, 5000);
  assert.equal(typeof args.options.retryStrategy, 'function');
  assert.equal(redisRetryStrategy(1), 200);
  assert.equal(redisRetryStrategy(10), 5000);
  assert.equal(redisRetryStrategy(11), null);
});

test('closeRedis falls back to disconnect if quit rejects', async () => {
  const client = createRedisClient({ status: 'ready' });
  let disconnected = false;
  client.quit = async () => { throw new Error('broken pipe'); };
  client.disconnect = () => { disconnected = true; };
  await closeRedis(client);
  assert.equal(disconnected, true);
});

test('buildRedisClientArgs accepts Render internal, authenticated, and TLS URLs', () => {
  const internal = buildRedisClientArgs({ url: 'redis://red-abc123:6379' });
  assert.equal(internal.url, 'redis://red-abc123:6379');
  assert.equal(internal.options.tls, undefined);

  const authInternal = buildRedisClientArgs({ url: 'redis://default:secretpw@red-abc123:6379' });
  assert.equal(authInternal.url, 'redis://default:secretpw@red-abc123:6379');
  assert.equal(authInternal.options.tls, undefined);

  const extTls = buildRedisClientArgs({ url: '  rediss://user:secretpw@singapore-redis.render.com:6379  ' });
  assert.equal(extTls.url, 'rediss://user:secretpw@singapore-redis.render.com:6379');
  assert.deepEqual(extTls.options.tls, {});
});

test('buildRedisClientArgs rejects bare host:port, quoted URLs, unsupported protocols, missing host, invalid port, and prod localhost without leaking secrets', () => {
  const cases = [
    { url: 'red-abc123:6379', pattern: /must include the redis:\/\/ or rediss:\/\/ scheme/ },
    { url: '"redis://default:supersecret@red-abc123:6379"', pattern: /Remove surrounding quotes/ },
    { url: 'https://default:supersecret@red-abc123:6379', pattern: /must use the redis:\/\/ or rediss:\/\/ protocol/ },
    { url: 'redis://:supersecret@:6379', pattern: /malformed|missing a hostname/ },
    { url: 'redis://default:supersecret@red-abc123:99999', pattern: /malformed|port must be between 1 and 65535/ },
    { url: 'redis://127.0.0.1:6380', nodeEnv: 'production', pattern: /must not point to localhost in production/ },
  ];

  for (const c of cases) {
    assert.throws(
      () => buildRedisClientArgs({ url: c.url, nodeEnv: c.nodeEnv }),
      (error) => {
        assert.equal(error.code, 'REDIS_CONFIG_INVALID');
        assert.match(error.message, c.pattern);
        assert.doesNotMatch(error.message, /supersecret|red-abc123/);
        return true;
      },
    );
  }
});

after(async () => {
  redis.disconnect();
  await fs.rm(isolatedEnvDir, { recursive: true, force: true });
});
