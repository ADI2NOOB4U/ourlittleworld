import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env, assertProductionSecrets } from './config/env.js';
import { checkDatabase } from './config/database.js';
import { checkRedis } from './config/redis.js';
import { authRoutes } from './routes/authRoutes.js';
import { feedbackRoutes } from './routes/feedbackRoutes.js';
import { websiteRoutes, publicWebsiteRoutes } from './routes/websiteRoutes.js';
import { mediaRoutes } from './routes/mediaRoutes.js';
import { publicMediaRoutes } from './routes/mediaRoutes.js';
import { verifyCsrf } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

assertProductionSecrets();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
      mediaSrc: ["'self'", 'blob:', 'https:'],
      connectSrc: ["'self'", 'https://accounts.google.com', 'https://challenges.cloudflare.com'],
      scriptSrc: ["'self'", 'https://accounts.google.com', 'https://challenges.cloudflare.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
    },
  },
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true);
    if (env.allowTryCloudflareTunnel && /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(origin)) {
      return callback(null, true);
    }
    callback(new Error('Origin not allowed'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
}));
app.use(express.json({ limit: '40mb' }));
app.use(cookieParser());
app.use(verifyCsrf);

app.get('/api/health', async (req, res) => {
  const health = { status: 'ok', mysql: 'unknown', redis: 'unknown' };
  try { await checkDatabase(); health.mysql = 'ok'; } catch { health.mysql = 'unavailable'; health.status = 'degraded'; }
  try { await checkRedis(); health.redis = 'ok'; } catch { health.redis = 'unavailable'; health.status = 'degraded'; }
  res.status(health.status === 'ok' ? 200 : 503).json(health);
});

app.use('/api/auth', authRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/public/media', publicMediaRoutes);
app.use('/api/public/websites', publicWebsiteRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use(notFound);
app.use(errorHandler);

const listenHost = process.env.HOST || (env.nodeEnv === 'development' ? '0.0.0.0' : '127.0.0.1');
const server = app.listen(env.port, listenHost, () => {
  console.log(`Our Little World backend listening on http://${listenHost}:${env.port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
