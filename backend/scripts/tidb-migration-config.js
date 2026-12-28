import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';
import { validateMysqlCaCertificate } from '../src/config/mysqlTls.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationTargets = Object.freeze({
  production: {
    database: 'our_little_world',
    envFile: '.env.tidb.local',
  },
  rehearsal: {
    database: 'our_little_world_rehearsal',
    envFile: '.env.tidb.rehearsal.local',
  },
});
const mysqlEnvironmentKeys = [
  'MYSQL_HOST',
  'MYSQL_PORT',
  'MYSQL_DATABASE',
  'MYSQL_USER',
  'MYSQL_PASSWORD',
  'MYSQL_SSL',
  'MYSQL_SSL_CA',
];

export async function loadTidbMigrationConfig({
  target = 'production',
  configPath,
  configRoot = backendDir,
} = {}) {
  const targetConfig = Object.hasOwn(migrationTargets, target) ? migrationTargets[target] : undefined;
  if (!targetConfig) {
    throw new Error('TiDB migration target must be production or rehearsal.');
  }

  const envPath = configPath || path.join(configRoot, targetConfig.envFile);
  let contents;
  try {
    contents = await fs.readFile(envPath, 'utf8');
  } catch (cause) {
    throw new Error(`Required backend/${targetConfig.envFile} could not be read.`, { cause });
  }

  const parsed = parse(contents);
  const requiredKeys = [
    'MYSQL_HOST',
    'MYSQL_PORT',
    'MYSQL_DATABASE',
    'MYSQL_USER',
    'MYSQL_PASSWORD',
    'MYSQL_SSL',
    'MYSQL_SSL_CA',
  ];
  const missingKeys = requiredKeys.filter((key) => !parsed[key]);
  if (missingKeys.length) {
    throw new Error(`TiDB configuration is missing: ${missingKeys.join(', ')}.`);
  }
  if (parsed.MYSQL_HOST !== 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com') {
    throw new Error('TiDB configuration refused: MYSQL_HOST does not match the approved TiDB host.');
  }
  if (Number(parsed.MYSQL_PORT) !== 4000) {
    throw new Error('TiDB configuration refused: MYSQL_PORT must be 4000.');
  }
  if (parsed.MYSQL_DATABASE !== targetConfig.database) {
    throw new Error(
      `TiDB ${target} configuration refused: MYSQL_DATABASE must be ${targetConfig.database}.`,
    );
  }
  if (parsed.MYSQL_SSL !== 'true') {
    throw new Error('TiDB configuration refused: MYSQL_SSL must be true.');
  }

  const caPath = path.resolve(configRoot, parsed.MYSQL_SSL_CA);
  let caContents;
  try {
    caContents = await fs.readFile(caPath, 'utf8');
  } catch (cause) {
    throw new Error('Configured MYSQL_SSL_CA could not be read.', { cause });
  }
  validateMysqlCaCertificate(caContents, 'Configured MYSQL_SSL_CA');

  return {
    MYSQL_HOST: parsed.MYSQL_HOST,
    MYSQL_PORT: '4000',
    MYSQL_DATABASE: parsed.MYSQL_DATABASE,
    MYSQL_USER: parsed.MYSQL_USER,
    MYSQL_PASSWORD: parsed.MYSQL_PASSWORD,
    MYSQL_SSL: 'true',
    MYSQL_SSL_CA: caPath,
  };
}

export function applyTidbMigrationEnvironment(config, target = process.env) {
  for (const key of mysqlEnvironmentKeys) target[key] = config[key];
}
