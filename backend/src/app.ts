import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { foodsRouter } from './modules/foods/foods.routes';
import { mealsRouter } from './modules/meals/meals.routes';
import { progressRouter } from './modules/progress/progress.routes';
import { recipesRouter } from './modules/recipes/recipes.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { usersRouter } from './modules/users/users.routes';
import { waterRouter } from './modules/water/water.routes';

export function createApp() {
  const app = express();
  const allowedOrigins = env.FRONTEND_URL.split(',').map((origin) =>
    origin.trim().replace(/\/+$/, ''),
  );

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'calsay-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/foods', foodsRouter);
  app.use('/api/meals', mealsRouter);
  app.use('/api/water', waterRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/progress', progressRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/recipes', recipesRouter);

  app.use(errorHandler);

  return app;
}
