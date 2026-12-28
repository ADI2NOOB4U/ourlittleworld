import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { acquireFileLock } from '../database/migrationLock.js';
import { splitMigrationStatements } from '../database/migrate.js';
import { loadTidbConnectionConfig } from '../scripts/test-tidb-connection.js';
import {
  loadTidbRehearsalConnectionConfig,
  runTidbRehearsalConnectionTest,
} from '../scripts/test-tidb-rehearsal-connection.js';
import {
  applyTidbMigrationEnvironment,
  loadTidbMigrationConfig,
} from '../scripts/tidb-migration-config.js';

const migrationsDir = new URL('../database/migrations/', import.meta.url);

async function createConfigFixture(t, overrides = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-tidb-config-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'certs'));
  await fs.writeFile(
    path.join(root, 'certs', 'ca.pem'),
    tls.rootCertificates[0],
  );

  const values = {
    MYSQL_HOST: 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',
    MYSQL_PORT: '4000',
    MYSQL_DATABASE: 'our_little_world',
    MYSQL_USER: 'unit.test',
    MYSQL_PASSWORD: 'unit-test-only',
    MYSQL_SSL: 'true',
    MYSQL_SSL_CA: 'certs/ca.pem',
    ...overrides,
  };
  const configPath = path.join(root, '.env.tidb.local');
  const writeConfig = async (nextValues) => {
    await fs.writeFile(configPath, Object.entries(nextValues)
      .map(([key, value]) => `${key}=${value}`)
      .join('\n'));
  };
  await writeConfig(values);
  return { root, configPath, values, writeConfig };
}

async function readMigration(name) {
  return fs.readFile(new URL(name, migrationsDir), 'utf8');
}

test('TiDB config reads only its explicit env file and resolves the CA from the backend root', async (t) => {
  const fixture = await createConfigFixture(t);
  await fs.writeFile(path.join(fixture.root, '.env'), 'MYSQL_HOST=local.mysql.invalid\n');

  const config = await loadTidbMigrationConfig({
    configPath: fixture.configPath,
    configRoot: fixture.root,
  });
  assert.equal(config.MYSQL_HOST, 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com');
  assert.equal(config.MYSQL_PORT, '4000');
  assert.equal(config.MYSQL_DATABASE, 'our_little_world');
  assert.equal(config.MYSQL_SSL, 'true');
  assert.equal(config.MYSQL_SSL_CA, path.join(fixture.root, 'certs', 'ca.pem'));

  const childEnvironment = { MYSQL_HOST: 'inherited-local-host', MYSQL_PASSWORD: 'inherited-only' };
  applyTidbMigrationEnvironment(config, childEnvironment);
  assert.equal(childEnvironment.MYSQL_HOST, config.MYSQL_HOST);
  assert.equal(childEnvironment.MYSQL_PASSWORD, config.MYSQL_PASSWORD);
  assert.equal(childEnvironment.MYSQL_DATABASE, 'our_little_world');
  assert.equal(childEnvironment.MYSQL_SSL, 'true');
});

test('TiDB connection test reads only its explicit production config and rejects inherited fallbacks', async (t) => {
  const fixture = await createConfigFixture(t);
  await fs.writeFile(path.join(fixture.root, '.env'), 'MYSQL_HOST=localhost\nMYSQL_DATABASE=sys\n');
  await fs.writeFile(
    path.join(fixture.root, '.env.tidb.rehearsal.local'),
    'MYSQL_HOST=localhost\nMYSQL_DATABASE=our_little_world_rehearsal\n',
  );

  const envValues = {
    MYSQL_HOST: process.env.MYSQL_HOST,
    MYSQL_PORT: process.env.MYSQL_PORT,
    MYSQL_DATABASE: process.env.MYSQL_DATABASE,
    MYSQL_USER: process.env.MYSQL_USER,
    MYSQL_PASSWORD: process.env.MYSQL_PASSWORD,
    MYSQL_SSL: process.env.MYSQL_SSL,
    MYSQL_SSL_CA: process.env.MYSQL_SSL_CA,
  };
  Object.assign(process.env, {
    MYSQL_HOST: 'localhost',
    MYSQL_PORT: '3306',
    MYSQL_DATABASE: 'sys',
    MYSQL_USER: 'inherited-user',
    MYSQL_PASSWORD: 'inherited-password',
    MYSQL_SSL: 'false',
    MYSQL_SSL_CA: 'missing-inherited-ca.pem',
  });
  try {
    const config = await loadTidbConnectionConfig({
      configPath: fixture.configPath,
      configRoot: fixture.root,
      target: 'rehearsal',
    });
    assert.equal(config.MYSQL_HOST, fixture.values.MYSQL_HOST);
    assert.equal(config.MYSQL_PORT, '4000');
    assert.equal(config.MYSQL_DATABASE, 'our_little_world');
    assert.equal(config.MYSQL_USER, fixture.values.MYSQL_USER);
    assert.equal(config.MYSQL_PASSWORD, fixture.values.MYSQL_PASSWORD);
    assert.equal(config.MYSQL_SSL, 'true');

    await fs.rename(fixture.configPath, `${fixture.configPath}.held`);
    await assert.rejects(
      loadTidbConnectionConfig({ configRoot: fixture.root }),
      /Required backend\/\.env\.tidb\.local could not be read/,
    );
  } finally {
    for (const [key, value] of Object.entries(envValues)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('TiDB config fails closed for an unexpected host or database', async (t) => {
  const fixture = await createConfigFixture(t);
  for (const [overrides, message] of [
    [{ MYSQL_HOST: 'localhost' }, /MYSQL_HOST does not match/],
    [{ MYSQL_DATABASE: 'sys' }, /MYSQL_DATABASE must be our_little_world/],
    [{ MYSQL_PORT: '3306' }, /MYSQL_PORT must be 4000/],
  ]) {
    await fixture.writeConfig({ ...fixture.values, ...overrides });
    await assert.rejects(
      loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
      message,
    );
  }
});

test('TiDB connection test rejects unsafe host, port, database, credentials, TLS and CA inputs', async (t) => {
  const fixture = await createConfigFixture(t);
  const unsafeConfigs = [
    [{ MYSQL_HOST: 'localhost' }, /approved TiDB host/],
    [{ MYSQL_PORT: '3306' }, /MYSQL_PORT must be 4000/],
    [{ MYSQL_DATABASE: 'sys' }, /MYSQL_DATABASE must be our_little_world/],
    [{ MYSQL_DATABASE: 'our_little_world_rehearsal' }, /MYSQL_DATABASE must be our_little_world/],
    [{ MYSQL_USER: '' }, /missing:.*MYSQL_USER/],
    [{ MYSQL_PASSWORD: '' }, /missing:.*MYSQL_PASSWORD/],
    [{ MYSQL_SSL: 'false' }, /MYSQL_SSL must be true/],
    [{ MYSQL_SSL_CA: '' }, /missing:.*MYSQL_SSL_CA/],
    [{ MYSQL_SSL_CA: 'certs/missing.pem' }, /MYSQL_SSL_CA could not be read/],
    [{ MYSQL_SSL_CA: 'certs/missing.pem' }, /MYSQL_SSL_CA could not be read/],
  ];
  for (const [overrides, message] of unsafeConfigs) {
    await fixture.writeConfig({ ...fixture.values, ...overrides });
    await assert.rejects(
      loadTidbConnectionConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
      message,
    );
  }

  await fs.writeFile(
    path.join(fixture.root, 'certs', 'ca.pem'),
    '-----BEGIN CERTIFICATE-----\nmalformed\n-----END CERTIFICATE-----\n',
  );
  await fixture.writeConfig(fixture.values);
  await assert.rejects(
    loadTidbConnectionConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
    /Configured MYSQL_SSL_CA contains a malformed PEM certificate/,
  );
});

test('TiDB rehearsal connection test reads only its exact config and rejects unsafe targets', async (t) => {
  const fixture = await createConfigFixture(t);
  const rehearsalPath = path.join(fixture.root, '.env.tidb.rehearsal.local');
  const rehearsalValues = {
    ...fixture.values,
    MYSQL_DATABASE: 'our_little_world_rehearsal',
    MYSQL_USER: 'rehearsal.test',
    MYSQL_PASSWORD: 'rehearsal-unit-test-only',
  };
  const writeRehearsalConfig = async (values) => {
    await fs.writeFile(
      rehearsalPath,
      Object.entries(values).map(([key, value]) => `${key}=${value}`).join('\n'),
    );
  };
  await fs.writeFile(path.join(fixture.root, '.env'), 'MYSQL_HOST=localhost\nMYSQL_DATABASE=sys\n');
  await fixture.writeConfig({ ...fixture.values, MYSQL_DATABASE: 'our_little_world' });
  await writeRehearsalConfig(rehearsalValues);

  const envKeys = [
    'MYSQL_HOST',
    'MYSQL_PORT',
    'MYSQL_DATABASE',
    'MYSQL_USER',
    'MYSQL_PASSWORD',
    'MYSQL_SSL',
    'MYSQL_SSL_CA',
  ];
  const savedEnvironment = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  Object.assign(process.env, {
    MYSQL_HOST: 'localhost',
    MYSQL_PORT: '3306',
    MYSQL_DATABASE: 'our_little_world',
    MYSQL_USER: 'inherited-user',
    MYSQL_PASSWORD: 'inherited-password',
    MYSQL_SSL: 'false',
    MYSQL_SSL_CA: 'missing-inherited-ca.pem',
  });

  try {
    const config = await loadTidbRehearsalConnectionConfig({ configRoot: fixture.root });
    assert.equal(config.MYSQL_HOST, fixture.values.MYSQL_HOST);
    assert.equal(config.MYSQL_PORT, '4000');
    assert.equal(config.MYSQL_DATABASE, 'our_little_world_rehearsal');
    assert.equal(config.MYSQL_USER, rehearsalValues.MYSQL_USER);
    assert.equal(config.MYSQL_PASSWORD, rehearsalValues.MYSQL_PASSWORD);
    assert.equal(config.MYSQL_SSL, 'true');

    for (const [overrides, message] of [
      [{ MYSQL_HOST: 'localhost' }, /approved TiDB host/],
      [{ MYSQL_PORT: '3306' }, /MYSQL_PORT must be 4000/],
      [{ MYSQL_DATABASE: 'our_little_world' }, /MYSQL_DATABASE must be our_little_world_rehearsal/],
      [{ MYSQL_DATABASE: 'sys' }, /MYSQL_DATABASE must be our_little_world_rehearsal/],
      [{ MYSQL_USER: '' }, /missing:.*MYSQL_USER/],
      [{ MYSQL_PASSWORD: '' }, /missing:.*MYSQL_PASSWORD/],
      [{ MYSQL_SSL: 'false' }, /MYSQL_SSL must be true/],
      [{ MYSQL_SSL_CA: '' }, /missing:.*MYSQL_SSL_CA/],
      [{ MYSQL_SSL_CA: 'certs/missing.pem' }, /MYSQL_SSL_CA could not be read/],
    ]) {
      await writeRehearsalConfig({ ...rehearsalValues, ...overrides });
      await assert.rejects(
        loadTidbRehearsalConnectionConfig({ configRoot: fixture.root }),
        message,
      );
    }

    await fs.writeFile(
      path.join(fixture.root, 'certs', 'ca.pem'),
      '-----BEGIN CERTIFICATE-----\nmalformed\n-----END CERTIFICATE-----\n',
    );
    await writeRehearsalConfig(rehearsalValues);
    await assert.rejects(
      loadTidbRehearsalConnectionConfig({ configRoot: fixture.root }),
      /Configured MYSQL_SSL_CA contains a malformed PEM certificate/,
    );

    await fs.rename(rehearsalPath, `${rehearsalPath}.held`);
    await assert.rejects(
      loadTidbRehearsalConnectionConfig({ configRoot: fixture.root }),
      /Required backend\/\.env\.tidb\.rehearsal\.local could not be read/,
    );
  } finally {
    for (const [key, value] of Object.entries(savedEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('TiDB rehearsal connection test performs only read-only checks and closes cleanly', async (t) => {
  const fixture = await createConfigFixture(t);
  const rehearsalValues = {
    ...fixture.values,
    MYSQL_DATABASE: 'our_little_world_rehearsal',
  };
  const rehearsalPath = path.join(fixture.root, '.env.tidb.rehearsal.local');
  await fs.writeFile(
    rehearsalPath,
    Object.entries(rehearsalValues).map(([key, value]) => `${key}=${value}`).join('\n'),
  );
  const config = await loadTidbRehearsalConnectionConfig({ configRoot: fixture.root });

  const queries = [];
  const logs = [];
  let closed = false;
  let connectionOptions;
  await runTidbRehearsalConnectionTest({
    loadConfig: async () => config,
    createConnection: async (options) => {
      connectionOptions = options;
      return {
        async query(sql) {
          queries.push(sql);
          if (sql.startsWith('SELECT ')) {
            return [[{
              version: 'TiDB test version',
              databaseName: 'our_little_world_rehearsal',
              currentUser: 'rehearsal.test',
            }]];
          }
          return [[{ Tables_in_our_little_world_rehearsal: 'schema_migrations' }]];
        },
        async end() {
          closed = true;
        },
      };
    },
    logger: { log: (message) => logs.push(message) },
  });

  assert.equal(connectionOptions.host, fixture.values.MYSQL_HOST);
  assert.equal(connectionOptions.port, 4000);
  assert.equal(connectionOptions.database, 'our_little_world_rehearsal');
  assert.equal(connectionOptions.ssl.minVersion, 'TLSv1.2');
  assert.equal(connectionOptions.ssl.rejectUnauthorized, true);
  assert.deepEqual(queries, [
    'SELECT VERSION() AS version, DATABASE() AS databaseName, CURRENT_USER() AS currentUser',
    'SHOW TABLES',
  ]);
  assert.equal(closed, true);
  assert.ok(logs.includes('Tables: 1'));
  assert.ok(logs.every((message) => !message.includes(rehearsalValues.MYSQL_PASSWORD)));
});

test('production and rehearsal configs cannot target each other and use separate env files', async (t) => {
  const fixture = await createConfigFixture(t);
  const productionConfig = { ...fixture.values, MYSQL_DATABASE: 'our_little_world' };
  const rehearsalConfig = { ...fixture.values, MYSQL_DATABASE: 'our_little_world_rehearsal' };
  await fs.writeFile(path.join(fixture.root, '.env'), 'MYSQL_HOST=localhost\n');
  await fixture.writeConfig(productionConfig);
  await assert.rejects(
    loadTidbMigrationConfig({ target: 'rehearsal', configRoot: fixture.root }),
    /Required backend\/\.env\.tidb\.rehearsal\.local could not be read/,
  );
  await fs.writeFile(
    path.join(fixture.root, '.env.tidb.rehearsal.local'),
    Object.entries(rehearsalConfig).map(([key, value]) => `${key}=${value}`).join('\n'),
  );

  const production = await loadTidbMigrationConfig({
    target: 'production',
    configRoot: fixture.root,
  });
  const rehearsal = await loadTidbMigrationConfig({
    target: 'rehearsal',
    configRoot: fixture.root,
  });
  assert.equal(production.MYSQL_DATABASE, 'our_little_world');
  assert.equal(rehearsal.MYSQL_DATABASE, 'our_little_world_rehearsal');

  await fixture.writeConfig(rehearsalConfig);
  await assert.rejects(
    loadTidbMigrationConfig({ target: 'production', configRoot: fixture.root }),
    /MYSQL_DATABASE must be our_little_world/,
  );
  await fs.writeFile(
    path.join(fixture.root, '.env.tidb.rehearsal.local'),
    Object.entries(productionConfig).map(([key, value]) => `${key}=${value}`).join('\n'),
  );
  await assert.rejects(
    loadTidbMigrationConfig({ target: 'rehearsal', configRoot: fixture.root }),
    /MYSQL_DATABASE must be our_little_world_rehearsal/,
  );

  for (const database of ['our_little_world', 'sys']) {
    await fs.writeFile(
      path.join(fixture.root, '.env.tidb.rehearsal.local'),
      Object.entries({ ...rehearsalConfig, MYSQL_DATABASE: database })
        .map(([key, value]) => `${key}=${value}`)
        .join('\n'),
    );
    await assert.rejects(
      loadTidbMigrationConfig({ target: 'rehearsal', configRoot: fixture.root }),
      /MYSQL_DATABASE must be our_little_world_rehearsal/,
    );
  }

  for (const target of ['production', 'rehearsal']) {
    await assert.rejects(
      loadTidbMigrationConfig({
        target: 'unknown',
        configPath: fixture.configPath,
        configRoot: fixture.root,
      }),
      /target must be production or rehearsal/,
    );
  }
});

test('TiDB config rejects missing TLS, CA configuration, CA files, and password env fallback', async (t) => {
  const fixture = await createConfigFixture(t);
  const withoutTls = { ...fixture.values };
  delete withoutTls.MYSQL_SSL;
  await fixture.writeConfig(withoutTls);
  await assert.rejects(
    loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
    /missing:.*MYSQL_SSL/,
  );

  await fixture.writeConfig({ ...fixture.values, MYSQL_SSL: 'false' });
  await assert.rejects(
    loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
    /MYSQL_SSL must be true/,
  );

  await fixture.writeConfig({ ...fixture.values, MYSQL_SSL_CA: '' });
  await assert.rejects(
    loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
    /missing:.*MYSQL_SSL_CA/,
  );

  await fixture.writeConfig({ ...fixture.values, MYSQL_SSL_CA: 'certs/missing.pem' });
  await assert.rejects(
    loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
    /MYSQL_SSL_CA could not be read/,
  );

  await fs.writeFile(
    path.join(fixture.root, 'certs', 'ca.pem'),
    '-----BEGIN CERTIFICATE-----\nnot-a-valid-certificate\n-----END CERTIFICATE-----\n',
  );
  await fixture.writeConfig(fixture.values);
  await assert.rejects(
    loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
    /Configured MYSQL_SSL_CA contains a malformed PEM certificate/,
  );

  const oldPassword = process.env.MYSQL_PASSWORD;
  process.env.MYSQL_PASSWORD = 'must-not-fallback';
  try {
    const withoutPassword = { ...fixture.values };
    delete withoutPassword.MYSQL_PASSWORD;
    await fixture.writeConfig(withoutPassword);
    await assert.rejects(
      loadTidbMigrationConfig({ configPath: fixture.configPath, configRoot: fixture.root }),
      /missing:.*MYSQL_PASSWORD/,
    );
  } finally {
    if (oldPassword === undefined) delete process.env.MYSQL_PASSWORD;
    else process.env.MYSQL_PASSWORD = oldPassword;
  }
});

test('local migration npm commands still use the existing .env-loading entry point', async () => {
  const packageJson = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(packageJson.scripts['db:migrate'], 'node database/migrate.js up');
  assert.equal(packageJson.scripts['db:rollback'], 'node database/migrate.js down');
  assert.equal(packageJson.scripts['db:migrate:tidb'], 'node scripts/migrate-tidb.js');
  assert.equal(packageJson.scripts['db:test-tidb'], 'node scripts/test-tidb-connection.js');
  assert.equal(
    packageJson.scripts['db:test-tidb:rehearsal'],
    'node scripts/test-tidb-rehearsal-connection.js',
  );
  assert.equal(
    packageJson.scripts['db:migrate:tidb:rehearsal'],
    'node scripts/migrate-tidb-rehearsal.js',
  );

  const source = await fs.readFile(new URL('../database/migrate.js', import.meta.url), 'utf8');
  assert.match(source, /dotenv\.config\(\)/);
  const connectionTest = await fs.readFile(new URL('../scripts/test-tidb-connection.js', import.meta.url), 'utf8');
  assert.match(connectionTest, /await loadTidbConnectionConfig\(\)[\s\S]*?mysql\.createConnection/);
  const rehearsalConnectionTest = await fs.readFile(
    new URL('../scripts/test-tidb-rehearsal-connection.js', import.meta.url),
    'utf8',
  );
  assert.match(rehearsalConnectionTest, /runTidbRehearsalConnectionTest\(\)/);
  assert.doesNotMatch(rehearsalConnectionTest, /runMigrationCommand|database\/migrate/);
  const productionCommand = await fs.readFile(new URL('../scripts/migrate-tidb.js', import.meta.url), 'utf8');
  const rehearsalCommand = await fs.readFile(
    new URL('../scripts/migrate-tidb-rehearsal.js', import.meta.url),
    'utf8',
  );
  assert.match(productionCommand, /runTidbMigration\('production'\)/);
  assert.match(rehearsalCommand, /runTidbMigration\('rehearsal'\)/);
});

test('migration lock excludes a concurrent runner and is released cleanly', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'olw-migrate-lock-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const lockPath = path.join(root, 'migration.lock');

  const release = await acquireFileLock(lockPath);
  await assert.rejects(acquireFileLock(lockPath), /Migration lock already exists/);
  await release();
  await assert.rejects(fs.access(lockPath), { code: 'ENOENT' });
});

test('009 adds preview columns in TiDB-valid order and drops them one at a time', async () => {
  const up = splitMigrationStatements(await readMigration('009_website_preview_password.up.sql'));
  const addStatements = up.filter((statement) => /ALTER TABLE websites/i.test(statement));
  const additions = addStatements.map((statement) => {
    const match = statement.match(/ADD COLUMN\s+(\w+).*?\bAFTER\s+(\w+)/is);
    assert.ok(match, `Expected one positioned column addition: ${statement}`);
    return match.slice(1);
  });
  assert.deepEqual(additions, [
    ['preview_password_hash', 'published_config'],
    ['preview_password_enabled', 'preview_password_hash'],
    ['preview_password_hint', 'preview_password_enabled'],
  ]);

  const down = splitMigrationStatements(await readMigration('009_website_preview_password.down.sql'));
  assert.deepEqual(
    down.map((statement) => statement.match(/DROP COLUMN\s+(\w+)/i)?.[1]),
    ['preview_password_hint', 'preview_password_enabled', 'preview_password_hash'],
  );
});

test('010 adds media columns before indexes and dependent tables, then reverses dependencies safely', async () => {
  const up = splitMigrationStatements(await readMigration('010_media_music_photo_infrastructure.up.sql'));
  const mediaStatements = up.filter((statement) => /ALTER TABLE website_media/i.test(statement));
  const columns = mediaStatements
    .map((statement) => statement.match(/ADD COLUMN\s+(\w+).*?\bAFTER\s+(\w+)/is)?.slice(1))
    .filter(Boolean);
  assert.deepEqual(columns, [
    ['checksum_sha256', 'size_bytes'],
    ['width', 'checksum_sha256'],
    ['height', 'width'],
    ['processing_status', 'height'],
    ['visibility', 'processing_status'],
    ['is_variant', 'visibility'],
    ['parent_media_id', 'is_variant'],
  ]);
  assert.ok(mediaStatements.filter((statement) => /ADD KEY/i.test(statement)).length === 3);
  const tracksIndex = up.findIndex((statement) => /CREATE TABLE IF NOT EXISTS website_tracks/i.test(statement));
  const photosIndex = up.findIndex((statement) => /CREATE TABLE IF NOT EXISTS website_photos/i.test(statement));
  assert.ok(up.indexOf(mediaStatements.at(-1)) < tracksIndex);
  assert.ok(tracksIndex < photosIndex);

  const down = splitMigrationStatements(await readMigration('010_media_music_photo_infrastructure.down.sql'));
  const alterStatements = down.filter((statement) => /ALTER TABLE website_media/i.test(statement));
  assert.deepEqual(
    alterStatements.map((statement) => statement.match(/DROP (?:INDEX|COLUMN)\s+(\w+)/i)?.[1]),
    [
      'idx_media_checksum',
      'idx_media_owner_visibility',
      'idx_media_website_category',
      'parent_media_id',
      'is_variant',
      'visibility',
      'processing_status',
      'height',
      'width',
      'checksum_sha256',
    ],
  );
  assert.ok(down.indexOf(alterStatements.at(-1)) < down.findIndex((statement) => /DROP TABLE IF EXISTS website_photos/i.test(statement)));
  assert.ok(down.findIndex((statement) => /DROP TABLE IF EXISTS website_photos/i.test(statement))
    < down.findIndex((statement) => /DROP TABLE IF EXISTS website_tracks/i.test(statement)));
});

test('006 down removes child tables before individually dropping user columns', async () => {
  const down = splitMigrationStatements(await readMigration('006_auth_upgrade.down.sql'));
  assert.match(down[0], /DROP TABLE IF EXISTS password_reset_codes/i);
  assert.match(down[1], /DROP TABLE IF EXISTS email_verification_codes/i);
  assert.deepEqual(
    down.slice(2).map((statement) => statement.match(/DROP (?:INDEX|COLUMN)\s+(\w+)/i)?.[1]),
    ['uq_users_google_subject', 'verified_at', 'auth_provider', 'google_subject'],
  );
});

test('007 and 008 never blindly mark unverified users as verified or legacy', async () => {
  for (const name of [
    '007_legacy_account_verification.up.sql',
    '008_distinguish_grandfathered_accounts.up.sql',
  ]) {
    const sql = await readMigration(name);
    const updateClause = sql.match(/\bUPDATE\s+users\s+SET\b([\s\S]*?)\bWHERE\b/i);
    assert.ok(updateClause, `${name} UPDATE must be scoped with a WHERE clause`);
    assert.doesNotMatch(updateClause[1], /email_verified\s*=\s*1/i, `${name} must not force email_verified=1 in SET`);
    assert.doesNotMatch(updateClause[1], /legacy_account\s*=\s*1/i, `${name} must not force legacy_account=1 in SET`);
  }
});
