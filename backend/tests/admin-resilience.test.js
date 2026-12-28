import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { listAdminUsers, listLoginActivity } from '../src/models/loginActivityModel.js';
import { listAdminAudit } from '../src/models/adminMediaModel.js';

test('listAdminUsers falls back cleanly when last_login_at column is missing (pre-migration 012)', async () => {
  const mockDb = {
    async execute(sql) {
      if (sql.includes('SELECT COUNT(*)')) return [[{ total: 1 }]];
      if (sql.includes('last_login_at')) {
        const err = new Error("Unknown column 'last_login_at' in 'field list'");
        err.code = 'ER_BAD_FIELD_ERROR';
        throw err;
      }
      return [[{
        id: 'u-1',
        username: 'Alex',
        email: 'alex@example.com',
        auth_provider: 'password',
        email_verified: 1,
        account_status: 'active',
        created_at: '2026-12-01T00:00:00.000Z',
      }]];
    },
  };
  const res = await listAdminUsers({ db: mockDb });
  assert.equal(res.migrationPending, true);
  assert.equal(res.users.length, 1);
  assert.equal(res.users[0].id, 'u-1');
  assert.equal(res.users[0].lastLoginAt, null);
});

test('listLoginActivity and listAdminAudit return safe 503 MIGRATION_PENDING without leaking SQL', async () => {
  const missingTableDb = {
    async execute() {
      const err = new Error("Table 'our_little_world.missing' doesn't exist");
      err.code = 'ER_NO_SUCH_TABLE';
      throw err;
    },
  };

  await assert.rejects(
    () => listLoginActivity({ db: missingTableDb }),
    (err) => err.status === 503 && err.code === 'MIGRATION_PENDING' && !/SELECT|Table/i.test(err.message),
  );
  await assert.rejects(
    () => listAdminAudit({ db: missingTableDb }),
    (err) => err.status === 503 && err.code === 'MIGRATION_PENDING' && !/SELECT|Table/i.test(err.message),
  );
});

test('admin.html uses Promise.allSettled and displays section-level migration-pending message', async () => {
  const adminHtml = await fs.readFile(new URL('../../frontend/admin.html', import.meta.url), 'utf8');
  assert.match(adminHtml, /Promise\.allSettled\(\[loadUsers\(\), loadActivity\(\), loadMedia\(\), loadAudit\(\)\]\)/);
  assert.match(adminHtml, /This section requires a pending database migration\./);
  assert.match(adminHtml, /renderPanelError\('#adm-activity-body'/);
  assert.match(adminHtml, /renderPanelError\('#adm-audit-body'/);
});
