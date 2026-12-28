import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '0.0.0.0',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:8765',
  allowedOrigins: Array.from(new Set(
    (process.env.ALLOWED_FRONTEND_ORIGINS || 'http://127.0.0.1:8765,http://localhost:8765')
      .split(',')
      .concat([process.env.FRONTEND_ORIGIN || '', process.env.FRONTEND_URL || ''])
      .map((value) => value.trim())
      .filter(Boolean)
      .concat(
        (process.env.NODE_ENV || 'development') === 'development'
          ? ['http://172.25.246.27:8765']
          : [],
      ),
  )),
  allowTryCloudflareTunnel: (process.env.NODE_ENV || 'development') === 'development'
    && process.env.ALLOW_TRYCLOUDFLARE_TUNNEL === 'true',
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || 'our_little_world',
    user: process.env.MYSQL_USER || 'our_little_world',
    password: process.env.MYSQL_PASSWORD || '',
    ssl: process.env.MYSQL_SSL === 'true',
    sslCa: process.env.MYSQL_SSL_CA || '',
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
    s3: {
      endpoint: process.env.S3_ENDPOINT || '',
      region: process.env.S3_REGION || '',
      bucket: process.env.S3_BUCKET || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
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
    localMockRequested: process.env.TURNSTILE_LOCAL_MOCK === 'true',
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
  adminEmails: (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};

export function assertProductionSecrets(config = env) {
  if (config.nodeEnv !== 'production') return;
  if (!config.sessionSecret || config.sessionSecret === 'development-only-change-this-secret') {
    throw new Error('SESSION_SECRET must be configured in production');
  }
  if (!config.email.resendApiKey) {
    throw new Error('RESEND_API_KEY must be configured in production');
  }
  if (!config.email.senderAddress) {
    throw new Error('EMAIL_FROM must be configured in production');
  }
  const redisHost = String(config.redis?.host || '').trim().toLowerCase();
  if (!config.redis?.url && (!redisHost || ['127.0.0.1', 'localhost', '::1'].includes(redisHost))) {
    throw new Error('REDIS_URL must be configured in production (localhost Redis is not allowed)');
  }
  if (config.redis?.url) {
    let parsed;
    try {
      parsed = new URL(config.redis.url);
    } catch {
      throw new Error('REDIS_URL is invalid in production');
    }
    if (['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname.toLowerCase())) {
      throw new Error('REDIS_URL must not point to localhost in production');
    }
  }
  if (config.storage.driver === 'r2') {
    const r2 = config.storage.r2 || {};
    const missing = [];
    if (!r2.bucket) missing.push('R2_BUCKET');
    if (!r2.accessKeyId) missing.push('R2_ACCESS_KEY_ID');
    if (!r2.secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY');
    if (!r2.endpoint && !r2.accountId) missing.push('R2_ACCOUNT_ID or R2_ENDPOINT');
    if (missing.length) {
      throw new Error(`R2 storage is enabled but missing required settings: ${missing.join(', ')}`);
    }
  }
  if (config.storage.driver === 's3' || config.storage.driver === 'b2') {
    const s3 = config.storage.s3 || {};
    const missing = [];
    if (!s3.endpoint) missing.push('S3_ENDPOINT');
    if (!s3.region) missing.push('S3_REGION');
    if (!s3.bucket) missing.push('S3_BUCKET');
    if (!s3.accessKeyId) missing.push('S3_ACCESS_KEY_ID');
    if (!s3.secretAccessKey) missing.push('S3_SECRET_ACCESS_KEY');
    if (missing.length) {
      throw new Error(`S3/B2 storage is enabled but missing required settings: ${missing.join(', ')}`);
    }
    let parsedEndpoint;
    try {
      parsedEndpoint = new URL(s3.endpoint);
    } catch {
      throw new Error('S3_ENDPOINT must be a valid HTTPS URL');
    }
    if (parsedEndpoint.protocol !== 'https:') {
      throw new Error('S3_ENDPOINT must use https://');
    }
  }
}
