import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { buildMysqlTlsOptions } from '../src/config/mysqlTls.js';
import { loadTidbMigrationConfig } from './tidb-migration-config.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadTidbConnectionConfig(options = {}) {
  return loadTidbMigrationConfig({ ...options, target: 'production' });
}

async function testConnection() {
  const config = await loadTidbConnectionConfig();
  const connection = await mysql.createConnection({
    host: config.MYSQL_HOST,
    port: Number(config.MYSQL_PORT),
    database: config.MYSQL_DATABASE,
    user: config.MYSQL_USER,
    password: config.MYSQL_PASSWORD,
    ssl: buildMysqlTlsOptions({
      enabled: true,
      caPath: config.MYSQL_SSL_CA,
    }, backendDir),
  });

  try {
    const [rows] = await connection.query(
      'SELECT VERSION() AS version, DATABASE() AS databaseName, CURRENT_USER() AS currentUser',
    );
    const result = rows[0];
    console.log('TiDB connection successful.');
    console.log(`Version: ${result.version}`);
    console.log(`Database: ${result.databaseName}`);
    console.log(`Current user: ${result.currentUser}`);
  } finally {
    await connection.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  testConnection().catch((error) => {
    console.error(`TiDB connection test failed (${error.code || error.name || 'Error'}).`);
    if (!error.code && error.message) console.error(error.message);
    process.exitCode = 1;
  });
}
