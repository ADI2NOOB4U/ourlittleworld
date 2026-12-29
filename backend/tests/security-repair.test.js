import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parseByteRange } from '../src/controllers/mediaController.js';
import { createSession, destroySession, getSession, revokeAllUserSessions } from '../src/services/sessionService.js';

test('parseByteRange handles standard, open-ended, suffix, invalid, and unsatisfiable ranges', () => {
  assert.deepEqual(parseByteRange('bytes=0-499', 1000), { start: 0, end: 499 });
  assert.deepEqual(parseByteRange('bytes=500-', 1000), { start: 500, end: 999 });
  assert.deepEqual(parseByteRange('bytes=-500', 1000), { start: 500, end: 999 });
  assert.deepEqual(parseByteRange('bytes=-2000', 1000), { start: 0, end: 999 });
  assert.equal(parseByteRange('bytes=-', 1000), null);
  assert.equal(parseByteRange('bytes=-0', 1000), null);
  assert.equal(parseByteRange('bytes=1000-', 1000), null);
  assert.equal(parseByteRange('bytes=500-200', 1000), null);
  assert.equal(parseByteRange('invalid', 1000), null);
});

test('revokeAllUserSessions deletes every tracked session key for the account', async () => {
  const deleted = [];
  const store = new Map([['user-sessions:u1', ['sid-a', 'sid-b']]]);
  const mockRedis = {
    ping: async () => 'PONG',
    smembers: async (key) => store.get(key) || [],
    del: async (...keys) => { deleted.push(...keys); },
  };
  const count = await revokeAllUserSessions('u1', mockRedis);
  assert.equal(count, 2);
  assert.deepEqual(deleted, ['session:sid-a', 'session:sid-b', 'user-sessions:u1']);
});

test('session create, refresh, and destroy batch Redis writes without per-operation PINGs', async () => {
  const batches = [];
  let storedSession;
  let sessionKey;
  const client = {
    async get(key) {
      assert.equal(key, sessionKey);
      return JSON.stringify(storedSession);
    },
    multi() {
      const commands = [];
      const transaction = {
        set: (...args) => { commands.push(['set', ...args]); return transaction; },
        sadd: (...args) => { commands.push(['sadd', ...args]); return transaction; },
        expire: (...args) => { commands.push(['expire', ...args]); return transaction; },
        del: (...args) => { commands.push(['del', ...args]); return transaction; },
        srem: (...args) => { commands.push(['srem', ...args]); return transaction; },
        async exec() { batches.push(commands); return commands.map(() => [null, 'OK']); },
      };
      return transaction;
    },
  };

  sessionKey = `session:${await createSession({ id: 'u1', username: 'Alex', email: 'alex@example.com' }, client)}`;
  assert.equal(batches[0].length, 3);
  assert.deepEqual(batches[0].map(([command]) => command), ['set', 'sadd', 'expire']);
  storedSession = JSON.parse(batches[0][0][2]);

  const refreshed = await getSession(sessionKey.slice('session:'.length), client);
  assert.equal(refreshed.userId, 'u1');
  assert.deepEqual(batches[1].map(([command]) => command), ['set', 'expire']);

  await destroySession(sessionKey.slice('session:'.length), client);
  assert.deepEqual(batches[2].map(([command]) => command), ['del', 'srem']);
});

test('server enforces 100kb global JSON limit and scopes larger limits after requireAuth', async () => {
  const [serverSrc, routesSrc, verifySrc, mediaCtrlSrc] = await Promise.all([
    fs.readFile(new URL('../src/server.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/routes/websiteRoutes.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/services/verificationService.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../src/controllers/mediaController.js', import.meta.url), 'utf8'),
  ]);
  assert.match(serverSrc, /express\.json\(\{\s*limit:\s*'100kb'\s*\}\)/);
  assert.doesNotMatch(serverSrc, /express\.json\(\{\s*limit:\s*'40mb'\s*\}\)/);
  assert.match(routesSrc, /websiteRoutes\.post\('\/:id\/media',\s*express\.json\(\{\s*limit:\s*'40mb'\s*\}\)/);
  assert.match(verifySrc, /await revokeAllUserSessions\(record\.user_id\)/);
  assert.match(mediaCtrlSrc, /'private, no-store'/);
  assert.doesNotMatch(mediaCtrlSrc, /immutable/);
});

test('404.html uses root-relative paths and _headers defines security headers preserving Turnstile/Google', async () => {
  const [notFoundHtml, headersTxt, ciYaml, buildScript] = await Promise.all([
    fs.readFile(new URL('../../frontend/404.html', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/_headers', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../scripts/build-dist.mjs', import.meta.url), 'utf8'),
  ]);
  assert.match(notFoundHtml, /href="\/css\/base\.css"/);
  assert.match(notFoundHtml, /href="\/css\/platform\.css"/);
  assert.match(notFoundHtml, /href="\/assets\/icons\/favicon\.svg"/);
  assert.match(notFoundHtml, /href="\/"/);
  assert.match(headersTxt, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headersTxt, /Referrer-Policy:/);
  assert.match(headersTxt, /challenges\.cloudflare\.com/);
  assert.match(headersTxt, /accounts\.google\.com/);
  assert.match(ciYaml, /npm test/);
  assert.match(buildScript, /assets\/screenshots/);
});
