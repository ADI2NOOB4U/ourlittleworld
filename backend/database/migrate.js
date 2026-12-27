import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const action = process.argv[2] || 'up';

const connection = await mysql.createConnection({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  database: process.env.MYSQL_DATABASE || 'our_little_world',
  user: process.env.MYSQL_USER || 'our_little_world',
  password: process.env.MYSQL_PASSWORD || '',
  multipleStatements: true,
  allowPublicKeyRetrieval: true,
});

try {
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
      process.exit(0);
    }
    const downFile = files.find((file) => file.startsWith(latest) && file.endsWith('.down.sql'));
    if (!downFile) throw new Error(`Rollback file missing for ${latest}`);
    const sql = await fs.readFile(path.join(migrationDir, downFile), 'utf8');
    await connection.query(sql);
    await connection.execute('DELETE FROM schema_migrations WHERE id = ?', [latest]);
    console.log(`Rolled back ${latest}`);
  } else {
    const [appliedRows] = await connection.execute('SELECT id FROM schema_migrations');
    const applied = new Set(appliedRows.map((row) => row.id));
    for (const file of files.filter((name) => name.endsWith('.up.sql'))) {
      const id = file.replace(/\.up\.sql$/, '');
      if (applied.has(id)) continue;
      const sql = await fs.readFile(path.join(migrationDir, file), 'utf8');
      await connection.beginTransaction();
      try {
        await connection.query(sql);
        await connection.execute('INSERT INTO schema_migrations (id) VALUES (?)', [id]);
        await connection.commit();
        console.log(`Migrated ${id}`);
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    }
  }
} finally {
  await connection.end();
}
