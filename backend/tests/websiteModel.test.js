import test from 'node:test';
import assert from 'node:assert/strict';
import { generateGuestCode, sanitizePublishedConfig } from '../src/models/websiteModel.js';

test('published config never contains a plaintext private passcode', () => {
  const config = sanitizePublishedConfig({
    password: { enabled: true, placeholder: 'private-passcode' },
    guestAccess: { enabled: true, code: 'GUEST-1234' },
  }, { passwordEnabled: true });

  assert.equal(config.password.enabled, true);
  assert.equal(config.password.placeholder, undefined);
  assert.equal(config.guestAccess.code, 'GUEST-1234');
});

test('regenerated guest passcodes differ from the active code', () => {
  const nextCode = generateGuestCode('GUEST-1234');
  assert.match(nextCode, /^GUEST-\d{4}$/);
  assert.notEqual(nextCode, 'GUEST-1234');
});
