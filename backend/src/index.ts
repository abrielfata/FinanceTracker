import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { errorHandler } from './middleware/errorHandler';

// Routes
import authRoutes from './routes/auth';
import transaksiRoutes from './routes/transaksi';
import tagihanRoutes from './routes/tagihan';
import budgetRoutes from './routes/budget';
import dashboardRoutes from './routes/dashboard';
import notificationRoutes from './routes/notifications';
import userRoutes from './routes/user';
import savingGoalsRoutes from './routes/savingGoals';
import cronRoutes from './routes/cron';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

// Build explicit CORS allowlist from FRONTEND_URL (supports comma-separated origins)
const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set<string>(configuredOrigins);
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
}

// Allow Vercel preview/deployment URLs scoped strictly to this FiTrack Vercel project
const PROJECT_VERCEL_ORIGIN_REGEX = /^https:\/\/fitrack(?:-[a-z0-9-]+)?-fates-projects-6b260efc\.vercel\.app$/;

// Allow broad Vercel previews ONLY when explicitly opted in or when FRONTEND_URL is not yet configured
const allowVercelFallback =
  process.env.ALLOW_VERCEL_PREVIEWS === 'true' ||
  (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0);

if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
  console.warn('⚠️ FRONTEND_URL is not set; falling back to .vercel.app CORS check. Set FRONTEND_URL in production!');
}

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const normalized = origin.replace(/\/$/, '');
      if (allowedOrigins.has(normalized) || PROJECT_VERCEL_ORIGIN_REGEX.test(normalized)) {
        return callback(null, true);
      }

      if (allowVercelFallback && normalized.startsWith('https://') && normalized.endsWith('.vercel.app')) {
        return callback(null, true);
      }

      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    exposedHeaders: ['Retry-After', 'RateLimit-Reset', 'RateLimit-Remaining'],
    optionsSuccessStatus: 204,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/transaksi', transaksiRoutes);
app.use('/api/tagihan', tagihanRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/saving-goals', savingGoalsRoutes);
app.use('/api/cron', cronRoutes);

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Start ────────────────────────────────────────────────────────────────────
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`✅ FiTrack API running on http://localhost:${PORT}`);
  });
}

export default app;
