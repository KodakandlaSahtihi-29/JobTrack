import { Router } from 'express';

export const createHealthRouter = (getDbState) => {
  const router = Router();

  router.get('/', (_req, res) => {
    const db = getDbState();
    const isHealthy = db.connected;

    const database = {
      state: db.state,
      connected: db.connected,
      ...(db.error ? { error: db.error } : {}),
    };

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'ok' : 'degraded',
      service: 'jobtrack-api',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database,
    });
  });

  return router;
};
