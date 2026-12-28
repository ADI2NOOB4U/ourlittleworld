import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyTidbMigrationEnvironment,
  loadTidbMigrationConfig,
} from './tidb-migration-config.js';

export async function runTidbMigration(target) {
  const config = await loadTidbMigrationConfig({ target });
  applyTidbMigrationEnvironment(config);

  const { runMigrationCommand } = await import('../database/migrate.js');
  await runMigrationCommand('up');
}

export function reportTidbMigrationError(error) {
  console.error(`TiDB migration command failed: ${error.message}`);
  if (error.cause?.code) console.error(`Database error code: ${error.cause.code}`);
  if (error.rollbackError?.code) console.error(`Rollback error code: ${error.rollbackError.code}`);
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runTidbMigration('production').catch(reportTidbMigrationError);
}
