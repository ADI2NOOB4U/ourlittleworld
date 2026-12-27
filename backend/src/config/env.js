import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:8765',
  allowedOrigins: (process.env.ALLOWED_FRONTEND_ORIGINS || 'http://127.0.0.1:8765,http://localhost:8765')
    .split(',').map((value) => value.trim()).filter(Boolean),
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || 'our_little_world',
    user: process.env.MYSQL_USER || 'our_little_world',
    password: process.env.MYSQL_PASSWORD || '',
  },
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  sessionSecret: process.env.SESSION_SECRET || 'development-only-change-this-secret',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'olw_session',
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 1209600),
  csrfCookieName: process.env.CSRF_COOKIE_NAME || 'olw_csrf',
  loginRateWindowSeconds: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS || 900),
  loginRateMax: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10),
};

export function assertProductionSecrets() {
  if (env.nodeEnv === 'production' && env.sessionSecret === 'development-only-change-this-secret') {
    throw new Error('SESSION_SECRET must be configured in production');
  }
}
