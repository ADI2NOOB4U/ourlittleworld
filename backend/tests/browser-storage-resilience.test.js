import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { saveDraftToStorage, deleteDraftFromStorage } from '../../frontend/js/storage.js';

function withMockLocalStorage(impl, fn) {
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: impl });
  try {
    return fn();
  } finally {
    if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
    else delete globalThis.localStorage;
  }
}

test('saveDraftToStorage and deleteDraftFromStorage handle normal, SecurityError, QuotaExceededError, and missing API', () => {
  // 1. Normal behavior
  const map = new Map();
  const okStore = {
    setItem: (k, v) => map.set(k, v),
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    removeItem: (k) => map.delete(k),
  };
  withMockLocalStorage(okStore, () => {
    const res = saveDraftToStorage('draft:site-1', { title: 'My World' });
    assert.equal(res.ok, true);
    assert.equal(res.error, '');
    assert.ok(JSON.parse(map.get('draft:site-1')).metadata.updatedAt);
    assert.equal(deleteDraftFromStorage('draft:site-1'), true);
    assert.equal(map.has('draft:site-1'), false);
  });

  // 2. QuotaExceededError reports honest failure message
  withMockLocalStorage({
    setItem: () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; },
    removeItem: () => { const e = new Error('denied'); e.name = 'SecurityError'; throw e; },
  }, () => {
    const res = saveDraftToStorage('draft:site-2', { title: 'Big' });
    assert.equal(res.ok, false);
    assert.match(res.error, /full/i);
    assert.equal(deleteDraftFromStorage('draft:site-2'), false);
  });

  // 3. SecurityError reports honest unavailable message
  withMockLocalStorage({
    setItem: () => { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; },
  }, () => {
    const res = saveDraftToStorage('draft:site-3', { title: 'Private' });
    assert.equal(res.ok, false);
    assert.match(res.error, /unavailable/i);
  });

  // 4. Missing localStorage API does not throw
  withMockLocalStorage(undefined, () => {
    const res = saveDraftToStorage('draft:site-4', { title: 'No Storage' });
    assert.equal(res.ok, false);
    assert.equal(deleteDraftFromStorage('draft:site-4'), false);
  });
});

test('auth.js and app.js have zero unguarded direct localStorage/sessionStorage calls', async () => {
  const [authSrc, appSrc] = await Promise.all([
    fs.readFile(new URL('../../frontend/js/auth.js', import.meta.url), 'utf8'),
    fs.readFile(new URL('../../frontend/js/app.js', import.meta.url), 'utf8'),
  ]);

  assert.match(authSrc, /function safeSessionGet\(/);
  assert.match(authSrc, /function safeSessionSet\(/);
  assert.match(authSrc, /function safeSessionRemove\(/);
  assert.match(authSrc, /function safeLocalSet\(/);
  assert.match(authSrc, /inMemorySession/);
  // Only the single safe helper wrappers should touch raw storage APIs
  const sessionWrites = authSrc.match(/sessionStorage\.(setItem|removeItem)\(/g) || [];
  const localWrites = authSrc.match(/localStorage\.setItem\(/g) || [];
  assert.equal(sessionWrites.length, 2, `Expected only safeSessionSet/safeSessionRemove, found ${sessionWrites.length}`);
  assert.equal(localWrites.length, 1, `Expected only safeLocalSet, found ${localWrites.length}`);

  assert.match(appSrc, /try \{\s*entered = sessionStorage\.getItem\(SESSION_KEY\) === "true";/);
  assert.match(appSrc, /try \{ sessionStorage\.setItem\(SESSION_KEY, "true"\); \} catch \{\}/);
});
