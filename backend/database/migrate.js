import { createHash } from 'node:crypto';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { acquireFileLock } from './migrationLock.js';
import { buildMysqlTlsOptions } from '../src/config/mysqlTls.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function buildMigrationConnectionOptions(mysqlConfig = process.env) {
  const options = {
    host: mysqlConfig.MYSQL_HOST || '127.0.0.1',
    port: Number(mysqlConfig.MYSQL_PORT || 3306),
    database: mysqlConfig.MYSQL_DATABASE || 'our_little_world',
    user: mysqlConfig.MYSQL_USER || 'our_little_world',
    password: mysqlConfig.MYSQL_PASSWORD || '',
    multipleStatements: true,
    allowPublicKeyRetrieval: true,
  };
  const ssl = buildMysqlTlsOptions({
    enabled: mysqlConfig.MYSQL_SSL === 'true',
    caPath: mysqlConfig.MYSQL_SSL_CA,
  });
  if (ssl) options.ssl = ssl;
  return options;
}

export function splitMigrationStatements(sql) {
  const statements = [];
  let start = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote) {
      if (char === '\\' && quote !== '`') {
        index += 1;
      } else if (char === quote) {
        if (next === quote) index += 1;
        else quote = null;
      }
      continue;
    }

    if (char === '/' && next === '*') {
      blockComment = true;
      index += 1;
    } else if (char === '#' || (char === '-' && next === '-' && (!sql[index + 2] || /\s/.test(sql[index + 2])))) {
      lineComment = true;
      if (char === '-') index += 1;
    } else if (char === '\'' || char === '"' || char === '`') {
      quote = char;
    } else if (char === ';') {
      const statement = sql.slice(start, index).trim();
      if (statement) statements.push(statement);
      start = index + 1;
    }
  }

  if (quote || blockComment) throw new Error('Migration SQL contains an unterminated quote or block comment.');
  const finalStatement = sql.slice(start).trim();
  if (finalStatement) statements.push(finalStatement);
  return statements;
}

export async function executeMigrationStatements(connection, id, sql, label = 'Migration') {
  const statements = splitMigrationStatements(sql);
  for (let index = 0; index < statements.length; index += 1) {
    const statement = statements[index];
    try {
      await connection.query(statement);
    } catch (cause) {
      const summary = statement.replace(/\s+/g, ' ').slice(0, 180);
      throw new Error(
        `${label} ${id} failed at statement ${index + 1}/${statements.length}: ${summary}`,
        { cause },
      );
    }
  }
}

export async function applyMigration(connection, id, sql) {
  let transactionStarted = false;
  let phase = 'starting its transaction';
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    phase = 'executing migration SQL';
    await executeMigrationStatements(connection, id, sql);
    phase = 'recording schema_migrations';
    await connection.execute('INSERT INTO schema_migrations (id) VALUES (?)', [id]);
    phase = 'committing the migration record';
    await connection.commit();
  } catch (cause) {
    let rollbackError;
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (error) {
        rollbackError = error;
      }
    }

    const failure = new Error(
      transactionStarted
        ? `Migration ${id} failed while ${phase}${cause.message ? `: ${cause.message}` : ''}. A rollback was attempted, but TiDB/MySQL DDL may already have committed and cannot be rolled back; the database may be partially migrated. Inspect the schema and schema_migrations before retrying; no automatic repair was performed.${rollbackError ? ' The rollback attempt also failed.' : ''}`
        : `Migration ${id} could not start its transaction; no migration SQL was submitted.`,
      { cause },
    );
    if (rollbackError) failure.rollbackError = rollbackError;
    throw failure;
  }
}

export async function rollbackMigration(connection, id, sql) {
  try {
    await executeMigrationStatements(connection, id, sql, 'Down migration');
    await connection.execute('DELETE FROM schema_migrations WHERE id = ?', [id]);
  } catch (cause) {
    throw new Error(
      `Down migration ${id} failed${cause.message ? `: ${cause.message}` : ''}. TiDB/MySQL DDL may already have committed and cannot be rolled back; the database may be partially rolled back. Inspect the schema and schema_migrations before retrying; no automatic repair was performed.`,
      { cause },
    );
  }
}

export async function assertWebsiteDeletionRollbackSafe(connection) {
  const [rows] = await connection.execute('SELECT COUNT(*) AS pending_jobs FROM website_deletion_jobs');
  const pendingJobs = Number(rows[0]?.pending_jobs || 0);
  if (pendingJobs > 0) {
    throw new Error(
      `Cannot roll back migration 016 while ${pendingJobs} website deletion job(s) still need storage cleanup. Retry those deletions before rolling back.`,
    );
  }
}

export async function assertLoginActivityRollbackSafe(connection) {
  const [events] = await connection.execute('SELECT COUNT(*) AS event_count FROM login_activity');
  const [users] = await connection.execute('SELECT COUNT(*) AS last_login_count FROM users WHERE last_login_at IS NOT NULL');
  const eventCount = Number(events[0]?.event_count || 0);
  const lastLoginCount = Number(users[0]?.last_login_count || 0);
  if (eventCount > 0 || lastLoginCount > 0) {
    throw new Error(
      `Cannot roll back migration 012 because it would erase ${eventCount} login activity event(s) and ${lastLoginCount} last-login timestamp(s). Preserve or export this history before rolling back.`,
    );
  }
}

function migrationLockPath() {
  const checkoutKey = createHash('sha256').update(path.resolve(__dirname)).digest('hex').slice(0, 16);
  return path.join(os.tmpdir(), `ourlittleworld-migrate-${checkoutKey}.lock`);
}

export async function runMigrationCommand(action = 'up') {
  if (action !== 'up' && action !== 'down') {
    throw new Error(`Unknown migration action: ${action}`);
  }

  const releaseLock = await acquireFileLock(migrationLockPath());
  let connection;
  try {
    connection = await mysql.createConnection(buildMigrationConnectionOptions());
    await connection.execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(255) NOT NULL PRIMARY KEY,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    const migrationDir = path.join(__dirname, 'migrations');
    const files = (await fs.readdir(migrationDir)).sort();

    if (action === 'down') {
      const applied = await connection.execute('SELECT id FROM schema_migrations ORDER BY id DESC LIMIT 1');
      const latest = applied[0][0]?.id;
      if (!latest) {
        console.log('No migrations to roll back.');
        return;
      }
      const downFile = files.find((file) => file.startsWith(latest) && file.endsWith('.down.sql'));
      if (!downFile) throw new Error(`Rollback file missing for ${latest}`);
      const sql = await fs.readFile(path.join(migrationDir, downFile), 'utf8');
      if (latest === '016_website_deletion_state') {
        await assertWebsiteDeletionRollbackSafe(connection);
      }
      if (latest === '012_login_activity') {
        await assertLoginActivityRollbackSafe(connection);
      }
      await rollbackMigration(connection, latest, sql);
      console.log(`Rolled back ${latest}`);
    } else {
      const [appliedRows] = await connection.execute('SELECT id FROM schema_migrations');
      const applied = new Set(appliedRows.map((row) => row.id));
      for (const file of files.filter((name) => name.endsWith('.up.sql'))) {
        const id = file.replace(/\.up\.sql$/, '');
        if (applied.has(id)) continue;
        const sql = await fs.readFile(path.join(migrationDir, file), 'utf8');
        await applyMigration(connection, id, sql);
        console.log(`Migrated ${id}`);
      }
    }
  } finally {
    try {
      if (connection) await connection.end();
    } finally {
      await releaseLock();
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  dotenv.config();
  runMigrationCommand(process.argv[2] || 'up').catch((error) => {
    console.error(`Migration command failed: ${error.message}`);
    if (error.cause?.code) console.error(`Database error code: ${error.cause.code}`);
    if (error.rollbackError?.code) console.error(`Rollback error code: ${error.rollbackError.code}`);
    process.exitCode = 1;
  });
}
