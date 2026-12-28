import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  reportTidbMigrationError,
  runTidbMigration,
} from './migrate-tidb.js';

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runTidbMigration('rehearsal').catch(reportTidbMigrationError);
}
