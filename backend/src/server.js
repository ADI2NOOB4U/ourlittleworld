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
import { verifyCsrf } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

assertProductionSecrets();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Origin not allowed'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
}));
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());
app.use(verifyCsrf);

app.get('/api/health', async (req, res) => {
  const health = { status: 'ok', mysql: 'unknown', redis: 'unknown' };
  try { await checkDatabase(); health.mysql = 'ok'; } catch { health.mysql = 'unavailable'; health.status = 'degraded'; }
  try { await checkRedis(); health.redis = 'ok'; } catch { health.redis = 'unavailable'; health.status = 'degraded'; }
  res.status(health.status === 'ok' ? 200 : 503).json(health);
});

app.use('/api/auth', authRoutes);
app.use(notFound);
app.use(errorHandler);

const server = app.listen(env.port, () => {
  console.log(`Our Little World backend listening on http://127.0.0.1:${env.port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
