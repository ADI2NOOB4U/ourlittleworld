import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { buildMysqlTlsOptions } from '../src/config/mysqlTls.js';
import { loadTidbMigrationConfig } from './tidb-migration-config.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadTidbRehearsalConnectionConfig(options = {}) {
  return loadTidbMigrationConfig({ ...options, target: 'rehearsal' });
}

export async function runTidbRehearsalConnectionTest({
  loadConfig = loadTidbRehearsalConnectionConfig,
  createConnection = mysql.createConnection,
  logger = console,
} = {}) {
  const config = await loadConfig();
  const connection = await createConnection({
    host: config.MYSQL_HOST,
    port: Number(config.MYSQL_PORT),
    database: config.MYSQL_DATABASE,
    user: config.MYSQL_USER,
    password: config.MYSQL_PASSWORD,
    ssl: buildMysqlTlsOptions({
      enabled: config.MYSQL_SSL === 'true',
      caPath: config.MYSQL_SSL_CA,
    }, backendDir),
  });

  try {
    const [rows] = await connection.query(
      'SELECT VERSION() AS version, DATABASE() AS databaseName, CURRENT_USER() AS currentUser',
    );
    const [tables] = await connection.query('SHOW TABLES');
    const result = rows[0];
    logger.log('TiDB rehearsal connection successful.');
    logger.log(`Version: ${result.version}`);
    logger.log(`Database: ${result.databaseName}`);
    logger.log(`Current user: ${result.currentUser}`);
    logger.log(`Tables: ${tables.length}`);
  } finally {
    await connection.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runTidbRehearsalConnectionTest().catch((error) => {
    console.error(`TiDB rehearsal connection test failed (${error.code || error.name || 'Error'}).`);
    if (!error.code && error.message) console.error(error.message);
    process.exitCode = 1;
  });
}
