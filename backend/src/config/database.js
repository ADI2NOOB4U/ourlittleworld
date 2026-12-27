import mysql from 'mysql2/promise';
import { env } from './env.js';

export function buildPoolOptions(mysqlConfig = env.mysql) {
  const options = {
    host: mysqlConfig.host,
    port: mysqlConfig.port,
    database: mysqlConfig.database,
    user: mysqlConfig.user,
    password: mysqlConfig.password,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    namedPlaceholders: true,
    timezone: 'Z',
    decimalNumbers: true,
    allowPublicKeyRetrieval: true,
  };
  if (mysqlConfig.ssl) {
    options.ssl = {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
    };
  }
  return options;
}

export const dbPool = mysql.createPool(buildPoolOptions(env.mysql));

export async function checkDatabase() {
  const connection = await dbPool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}
