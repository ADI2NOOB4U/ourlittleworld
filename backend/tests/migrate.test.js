import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import {
  assertLoginActivityRollbackSafe,
  assertWebsiteDeletionRollbackSafe,
  applyMigration,
  buildMigrationConnectionOptions,
  rollbackMigration,
  splitMigrationStatements,
} from '../database/migrate.js';
import { buildPoolOptions } from '../src/config/database.js';

test('migration and application MySQL connections use TLS 1.2+, strict verification, and the configured CA', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-mysql-ca-'));
  const caPath = path.join(dir, 'test-ca.pem');
  const ca = tls.rootCertificates[0];
  await fs.writeFile(caPath, ca);
  try {
    const secureMigration = buildMigrationConnectionOptions({
      MYSQL_HOST: 'db.example.test',
      MYSQL_PORT: '4000',
      MYSQL_SSL: 'true',
      MYSQL_SSL_CA: caPath,
    });
    assert.deepEqual(secureMigration.ssl, {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
      ca: Buffer.from(ca),
    });
    assert.equal(secureMigration.host, 'db.example.test');
    assert.equal(secureMigration.port, 4000);
    assert.equal(secureMigration.multipleStatements, true);

    const securePool = buildPoolOptions({
      host: 'db.example.test',
      port: 4000,
      database: 'sys',
      user: 'test-user',
      password: 'test-password',
      ssl: true,
      sslCa: caPath,
    });
    assert.deepEqual(securePool.ssl, secureMigration.ssl);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('local MySQL connections keep TLS disabled when MYSQL_SSL is false or unset', () => {
  for (const sslValue of ['false', undefined]) {
    const localMigration = buildMigrationConnectionOptions({ MYSQL_SSL: sslValue });
    assert.equal(localMigration.ssl, undefined);
    assert.equal(localMigration.host, '127.0.0.1');
    assert.equal(localMigration.multipleStatements, true);
  }

  const localPool = buildPoolOptions({
    host: '127.0.0.1',
    port: 3306,
    database: 'our_little_world',
    user: 'our_little_world',
    password: '',
    ssl: false,
  });
  assert.equal(localPool.ssl, undefined);
});

test('migration statement splitting respects quoted semicolons and comments', () => {
  assert.deepEqual(
    splitMigrationStatements("SELECT ';'; -- ignore ; here\nSELECT \"a; b\"; /* ; */ SELECT `c;d`;"),
    ["SELECT ';'", '-- ignore ; here\nSELECT "a; b"', '/* ; */ SELECT `c;d`'],
  );
});

test('failed migrations attempt rollback and report possible implicit DDL commits', async () => {
  const migrationError = new Error('SQL execution failed');
  const calls = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); },
    async query() { calls.push('query'); throw migrationError; },
    async execute() { calls.push('execute'); },
    async commit() { calls.push('commit'); },
    async rollback() { calls.push('rollback'); },
  };

  await assert.rejects(applyMigration(connection, '009_test', 'ALTER TABLE users ADD test INT'), (error) => {
    assert.match(error.message, /Migration 009_test failed at statement 1\/1/);
    assert.match(error.message, /TiDB\/MySQL DDL may already have committed/);
    assert.match(error.message, /no automatic repair was performed/);
    assert.equal(error.cause.cause, migrationError);
    return true;
  });
  assert.deepEqual(calls, ['begin', 'query', 'rollback']);
});

test('failed transaction startup does not submit migration SQL or attempt rollback', async () => {
  const transactionError = new Error('connection unavailable');
  const calls = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); throw transactionError; },
    async query() { calls.push('query'); },
    async execute() { calls.push('execute'); },
    async commit() { calls.push('commit'); },
    async rollback() { calls.push('rollback'); },
  };

  await assert.rejects(applyMigration(connection, '009_test', 'ALTER TABLE users ADD test INT'), (error) => {
    assert.match(error.message, /no migration SQL was submitted/);
    assert.equal(error.cause, transactionError);
    return true;
  });
  assert.deepEqual(calls, ['begin']);
});

test('failed rollback attempt is preserved alongside the migration failure', async () => {
  const migrationError = new Error('SQL execution failed');
  const rollbackError = new Error('connection lost during rollback');
  const connection = {
    async beginTransaction() {},
    async query() { throw migrationError; },
    async execute() {},
    async commit() {},
    async rollback() { throw rollbackError; },
  };

  await assert.rejects(applyMigration(connection, '009_test', 'ALTER TABLE users ADD test INT'), (error) => {
    assert.match(error.message, /rollback attempt also failed/);
    assert.equal(error.cause.cause, migrationError);
    assert.equal(error.rollbackError, rollbackError);
    return true;
  });
});

test('failed down migration reports partial-rollback risk and preserves the cause', async () => {
  const rollbackError = new Error('ALTER TABLE failed');
  const connection = {
    async query() { throw rollbackError; },
    async execute() {},
  };

  await assert.rejects(rollbackMigration(connection, '009_test', 'ALTER TABLE users DROP test'), (error) => {
    assert.match(error.message, /partially rolled back/);
    assert.match(error.message, /no automatic repair was performed/);
    assert.equal(error.cause.cause, rollbackError);
    return true;
  });
});

test('migration 016 rollback refuses to discard pending website storage cleanup jobs', async () => {
  await assert.rejects(
    assertWebsiteDeletionRollbackSafe({
      async execute(sql) {
        assert.match(sql, /COUNT\(\*\).*website_deletion_jobs/);
        return [[{ pending_jobs: 2 }], []];
      },
    }),
    /Cannot roll back migration 016 while 2 website deletion job\(s\).*Retry those deletions/,
  );
  await assertWebsiteDeletionRollbackSafe({
    async execute() { return [[{ pending_jobs: 0 }], []]; },
  });
});

test('migration 012 rollback refuses to erase login activity or last-login timestamps', async () => {
  let query = 0;
  await assert.rejects(
    assertLoginActivityRollbackSafe({
      async execute(sql) {
        query += 1;
        assert.match(sql, query === 1 ? /FROM login_activity/ : /last_login_at IS NOT NULL/);
        return [[query === 1 ? { event_count: 3 } : { last_login_count: 1 }], []];
      },
    }),
    /Cannot roll back migration 012.*3 login activity event\(s\).*1 last-login timestamp/,
  );
  await assertLoginActivityRollbackSafe({
    async execute() { return [[{ event_count: 0, last_login_count: 0 }], []]; },
  });
});
