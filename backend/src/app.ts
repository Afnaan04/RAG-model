import express, { Application, NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { appConfig } from './config/app.config';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware';
import { generalLimiter } from './middlewares/rate-limit.middleware';
import { successResponse } from './utils/response';
import documentRoutes from './routes/document.routes';
import chatRoutes from './routes/chat.routes';
import settingsRoutes from './routes/settings.routes';
import logger from './logger';
import { APP_CONSTANTS } from './constants';

/**
 * Express application factory.
 * Wires up all middleware, routes, and error handlers.
 */
export function createApp(): Application {
  const app = express();
  app.set("trust proxy", 1);

  // ─── Security ──────────────────────────────────────────────────────────────
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", 'https://*.hf.space'],
        },
      },
    }),
  );

  app.use(
    cors({
      origin: process.env.FRONTEND_URL
        ? appConfig.frontend.url
        : appConfig.server.isProduction
          ? true
          : appConfig.frontend.url,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    }),
  );

  // ─── Request Parsing ───────────────────────────────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ─── Logging ───────────────────────────────────────────────────────────────
  const morganFormat = appConfig.server.isProduction ? 'combined' : 'dev';
  app.use(
    morgan(morganFormat, {
      stream: { write: (msg) => logger.http(msg.trim()) },
      skip: (req) => req.url === '/health',
    }),
  );

  // ─── Rate Limiting ─────────────────────────────────────────────────────────
  app.use(APP_CONSTANTS.API_PREFIX, generalLimiter);

  // ─── Health Check ──────────────────────────────────────────────────────────
  app.get('/health', (_req: Request, res: Response) => {
    res.json(
      successResponse({
        status: 'ok',
        app: APP_CONSTANTS.APP_NAME,
        version: APP_CONSTANTS.APP_VERSION,
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: appConfig.server.nodeEnv,
      }),
    );
  });

  // ─── API Routes ────────────────────────────────────────────────────────────
  app.use(`${APP_CONSTANTS.API_PREFIX}/documents`, documentRoutes);
  app.use(`${APP_CONSTANTS.API_PREFIX}/chat`, chatRoutes);
  app.use(`${APP_CONSTANTS.API_PREFIX}/settings`, settingsRoutes);

  // ─── Static Frontend (Single-Container / Hugging Face Spaces Production) ──
  const frontendDistCandidates = [
    path.resolve(process.cwd(), '../frontend/dist'),
    path.resolve(__dirname, '../../../frontend/dist'),
  ];
  const frontendDistPath = frontendDistCandidates.find((dir) =>
    fs.existsSync(path.join(dir, 'index.html')),
  );

  if (frontendDistPath) {
    app.use(express.static(frontendDistPath));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith(APP_CONSTANTS.API_PREFIX) || req.path === '/health') {
        next();
        return;
      }
      res.sendFile(path.join(frontendDistPath, 'index.html'));
    });
  }

  // ─── 404 & Global Error Handler ────────────────────────────────────────────
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
