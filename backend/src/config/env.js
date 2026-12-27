import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:8765',
  allowedOrigins: (process.env.ALLOWED_FRONTEND_ORIGINS || 'http://127.0.0.1:8765,http://localhost:8765')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .concat(
      (process.env.NODE_ENV || 'development') === 'development'
        ? ['http://172.25.246.27:8765']
        : [],
    ),
  allowTryCloudflareTunnel: (process.env.NODE_ENV || 'development') === 'development'
    && process.env.ALLOW_TRYCLOUDFLARE_TUNNEL === 'true',
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || 'our_little_world',
    user: process.env.MYSQL_USER || 'our_little_world',
    password: process.env.MYSQL_PASSWORD || '',
    ssl: process.env.MYSQL_SSL === 'true',
  },
  redis: {
    url: process.env.REDIS_URL || '',
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  storage: {
    driver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
    r2: {
      accountId: process.env.R2_ACCOUNT_ID || '',
      endpoint: process.env.R2_ENDPOINT || '',
      bucket: process.env.R2_BUCKET || '',
      accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    },
  },
  sessionSecret: process.env.SESSION_SECRET || 'development-only-change-this-secret',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'olw_session',
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 1209600),
  csrfCookieName: process.env.CSRF_COOKIE_NAME || 'olw_csrf',
  loginRateWindowSeconds: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS || 900),
  loginRateMax: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10),
  feedbackRateWindowSeconds: Number(process.env.FEEDBACK_RATE_LIMIT_WINDOW_SECONDS || 3600),
  feedbackRateMax: Number(process.env.FEEDBACK_RATE_LIMIT_MAX || 5),
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },
  turnstile: {
    siteKey: process.env.TURNSTILE_SITE_KEY
      || (process.env.NODE_ENV !== 'production' ? '1x00000000000000000000AA' : ''),
    secretKey: process.env.TURNSTILE_SECRET_KEY
      || (process.env.NODE_ENV !== 'production' ? '1x0000000000000000000000000000000AA' : ''),
  },
  email: {
    provider: process.env.EMAIL_PROVIDER || 'resend',
    resendApiKey: process.env.RESEND_API_KEY || '',
    senderAddress: process.env.EMAIL_FROM || '',
  },
  localTestMode: process.env.NODE_ENV === 'development'
    && process.env.LOCAL_TEST_MODE === 'isolated',
  appUrl: process.env.APP_URL || 'http://127.0.0.1:3001',
  frontendUrl: process.env.FRONTEND_URL || process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:8765',
  emailDevMode: process.env.NODE_ENV === 'development'
    && process.env.LOCAL_TEST_MODE === 'isolated'
    && process.env.EMAIL_DEV_MODE === 'true',
};

export function assertProductionSecrets() {
  if (env.nodeEnv === 'production' && env.sessionSecret === 'development-only-change-this-secret') {
    throw new Error('SESSION_SECRET must be configured in production');
  }
  if (env.nodeEnv === 'production' && !env.email.resendApiKey) {
    throw new Error('RESEND_API_KEY must be configured in production');
  }
  if (env.nodeEnv === 'production' && !env.email.senderAddress) {
    throw new Error('EMAIL_FROM must be configured in production');
  }
}
