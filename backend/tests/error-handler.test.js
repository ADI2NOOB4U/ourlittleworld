import test from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../src/middleware/errorHandler.js';

test('missing database tables or columns return safe migration guidance', () => {
  for (const code of ['ER_BAD_FIELD_ERROR', 'ER_NO_SUCH_TABLE']) {
    let status = 200;
    let payload;
    const error = new Error('sensitive SQL details');
    error.code = code;

    errorHandler(error, {}, {
      headersSent: false,
      status(value) { status = value; return this; },
      json(value) { payload = value; return this; },
    }, () => {});

    assert.equal(status, 503);
    assert.equal(payload.error, 'MIGRATION_REQUIRED');
    assert.match(payload.message, /database schema is out of date/i);
    assert.doesNotMatch(payload.message, /sensitive SQL details/);
  }
});