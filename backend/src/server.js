import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env, assertProductionSecrets } from './config/env.js';
import { checkDatabase, dbPool } from './config/database.js';
import { checkRedis, closeRedis, getRedisErrorDetails, redis } from './config/redis.js';
import { startListeningAfterRedisReady } from './services/serverStartup.js';
import { authRoutes } from './routes/authRoutes.js';
import { feedbackRoutes } from './routes/feedbackRoutes.js';
import { websiteRoutes, publicWebsiteRoutes } from './routes/websiteRoutes.js';
import { mediaRoutes } from './routes/mediaRoutes.js';
import { publicMediaRoutes } from './routes/mediaRoutes.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { consentRoutes } from './routes/consentRoutes.js';
import { startMediaRetentionScheduler } from './services/mediaRetentionService.js';
import { verifyCsrf } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

assertProductionSecrets();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 2);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      mediaSrc: ["'self'", 'blob:', 'https:'],
      connectSrc: ["'self'", 'http:', 'https:', 'https://accounts.google.com', 'https://challenges.cloudflare.com'],
      scriptSrc: ["'self'", 'https://accounts.google.com', 'https://challenges.cloudflare.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      frameSrc: ["'self'", 'https://accounts.google.com', 'https://challenges.cloudflare.com', 'https://www.youtube-nocookie.com', 'https://open.spotify.com'],
    },
  },
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true);
    if (env.allowTryCloudflareTunnel && /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(origin)) {
      return callback(null, true);
    }
    const corsError = new Error('Origin not allowed');
    corsError.status = 403;
    corsError.code = 'CORS_ORIGIN_DENIED';
    callback(corsError);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
}));
const defaultJsonParser = express.json({ limit: '100kb' });
function isScopedLargeJsonRoute(req) {
  if (req.method === 'POST' && req.path === '/api/websites') return true;
  if (req.method === 'PUT' && /^\/api\/websites\/[^/]+$/.test(req.path)) return true;
  if (req.method === 'POST' && /^\/api\/websites\/[^/]+\/media$/.test(req.path)) return true;
  return false;
}
app.use((req, res, next) => (isScopedLargeJsonRoute(req) ? next() : defaultJsonParser(req, res, next)));
app.use(cookieParser());
app.use(verifyCsrf);

async function buildHealthStatus() {
  const health = {
    status: 'ok',
    mysql: 'unknown',
    redis: 'unknown',
    storageDriver: env.storage.driver,
    rehearsalDatabase: env.mysql.database === 'our_little_world_rehearsal',
  };
  try { await checkDatabase(); health.mysql = 'ok'; } catch { health.mysql = 'unavailable'; health.status = 'degraded'; }
  try { await checkRedis(); health.redis = 'ok'; } catch { health.redis = 'unavailable'; health.status = 'degraded'; }
  return health;
}

app.get('/api/health', async (req, res) => {
  const health = await buildHealthStatus();
  res.status(health.status === 'ok' ? 200 : 503).json({ status: health.status });
});

app.get('/api/health/ready', async (req, res) => {
  const health = await buildHealthStatus();
  res.status(health.status === 'ok' ? 200 : 503).json({
    ready: health.status === 'ok',
    ...health,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/public/media', publicMediaRoutes);
app.use('/api/public/websites', publicWebsiteRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/consent', consentRoutes);
app.use(notFound);
app.use(errorHandler);

async function startServer() {
  const server = await startListeningAfterRedisReady({
    checkRedis,
    listen: () => app.listen(env.port, env.host, () => {
      console.log(`Our Little World backend listening on http://${env.host}:${env.port}`);
    }),
    onRedisError: (error) => {
      const details = getRedisErrorDetails(error);
      console.error(`Backend startup aborted. ${details.code}: ${details.action}`);
      redis.disconnect();
      process.exitCode = 1;
    },
  });
  if (!server) return;
  const retentionScheduler = startMediaRetentionScheduler();

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    retentionScheduler.stop();
    console.log(JSON.stringify({ level: 'info', event: 'shutdown_started', signal }));
    const forceExit = setTimeout(() => {
      console.error(JSON.stringify({ level: 'error', event: 'shutdown_timeout', signal }));
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async () => {
      try {
        await Promise.allSettled([
          closeRedis(redis),
          dbPool.end(),
        ]);
      } finally {
        clearTimeout(forceExit);
        console.log(JSON.stringify({ level: 'info', event: 'shutdown_complete', signal }));
        process.exit(0);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startServer();
}

export { app };
