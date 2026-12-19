import { createApp } from './app.js';
import {
  connectWithRetry,
  disconnectDB,
  getDbState,
  isAuthError,
} from './config/db.js';
import { env, hasMongoUri } from './config/env.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const startServer = async () => {
  const app = createApp({ getDbState });
  let isShuttingDown = false;

  const server = app.listen(env.port, () => {
    console.log(`[JobTrack] API server listening on http://localhost:${env.port}`);
    console.log(`[JobTrack] Health check available at http://localhost:${env.port}/api/health`);
  });

  const shutdown = (signal, exitCode = 0) => {
    if (isShuttingDown) {
      console.log(`[JobTrack] Shutdown already in progress (ignoring ${signal}).`);
      return;
    }
    isShuttingDown = true;

    console.log(`\n[JobTrack] Received ${signal}. Closing server gracefully...`);

    const forceTimer = setTimeout(() => {
      console.error(
        `[JobTrack] Graceful shutdown timed out after ${SHUTDOWN_TIMEOUT_MS}ms. Forcing exit.`
      );
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        console.error('[JobTrack] Error while closing HTTP server:', closeErr.message);
      }
      try {
        await disconnectDB();
        console.log('[JobTrack] MongoDB connection closed.');
        clearTimeout(forceTimer);
        process.exit(closeErr ? 1 : exitCode);
      } catch (err) {
        console.error('[JobTrack] Error while disconnecting MongoDB:', err.message);
        clearTimeout(forceTimer);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('unhandledRejection', (reason) => {
    console.error('[JobTrack] Unhandled promise rejection:', reason);
  });
  process.on('uncaughtException', (error) => {
    console.error('[JobTrack] Uncaught exception:', error);
    shutdown('uncaughtException', 1);
  });

  if (!hasMongoUri()) {
    console.error(
      '[JobTrack] Database not connected: MONGODB_URI (or MONGO_URI) is not set in backend/.env.'
    );
    return;
  }

  try {
    await connectWithRetry(env.mongoUri, {
      maxRetries: 3,
      baseDelayMs: 2000,
    });
    console.log('[JobTrack] Connected to MongoDB successfully.');
  } catch (error) {
    console.error('[JobTrack] Failed to connect to MongoDB:', error.message);
    if (isAuthError(error)) {
      console.error(
        '[JobTrack] Hint: Check your MongoDB Atlas username/password in backend/.env (remove any angle brackets <...> around the password and URL-encode special characters).'
      );
    } else if (/Could not connect to any servers|whitelist/i.test(error.message || '')) {
      console.error(
        '[JobTrack] Hint: Allow your current IP address in MongoDB Atlas -> Network Access.'
      );
    }
    console.error(
      '[JobTrack] Server remains online in degraded mode returning HTTP 503 for database endpoints until MongoDB configuration is fixed and the server is restarted.'
    );
  }
};

startServer();
