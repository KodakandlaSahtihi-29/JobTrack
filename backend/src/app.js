import cors from 'cors';
import express from 'express';
import { getDbState as defaultGetDbState } from './config/db.js';
import { env, resolveCorsOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { Application as DefaultApplication } from './models/Application.js';
import { createApplicationRouter } from './routes/applicationRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';

export const createApp = ({
  ApplicationModel = DefaultApplication,
  getDbState = defaultGetDbState,
  allowedOrigins,
  nodeEnv = env.nodeEnv,
} = {}) => {
  const app = express();
  const effectiveOrigins = resolveCorsOrigins({
    nodeEnv,
    rawCorsOrigin: allowedOrigins !== undefined ? allowedOrigins : env.rawCorsOrigin,
    warn: allowedOrigins !== undefined ? () => {} : console.warn,
  });

  app.disable('x-powered-by');

  // Lightweight security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // CORS configuration (wildcards disallowed in production)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (nodeEnv !== 'production' && effectiveOrigins.includes('*')) {
          return callback(null, true);
        }
        if (effectiveOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      name: 'JobTrack API',
      version: '1.0.0',
      endpoints: {
        health: '/api/health',
        applications: '/api/applications',
        stats: '/api/applications/stats',
      },
    });
  });

  app.use('/api/health', createHealthRouter(getDbState));

  // Fail fast with a clear JSON 503 if MongoDB is disconnected instead of
  // hanging on Mongoose buffering or crashing the HTTP server.
  app.use('/api/applications', (_req, res, next) => {
    const db = getDbState();
    if (!db.connected) {
      return res.status(503).json({
        error:
          db.error ||
          'Database is currently disconnected. Verify MongoDB Atlas connectivity and backend/.env configuration.',
        database: {
          state: db.state,
          connected: false,
        },
      });
    }
    return next();
  });

  app.use('/api/applications', createApplicationRouter(ApplicationModel));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
