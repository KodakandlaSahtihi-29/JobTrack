import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Always load backend/.env regardless of the current working directory.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const DEFAULT_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

export const parseOrigins = (raw) => {
  if (!raw || typeof raw !== 'string') {
    return [];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const resolveCorsOrigins = ({
  nodeEnv = 'development',
  rawCorsOrigin = '',
  warn = console.warn,
} = {}) => {
  const isProd = nodeEnv === 'production';
  const configured = Array.isArray(rawCorsOrigin)
    ? rawCorsOrigin.map((o) => String(o).trim()).filter(Boolean)
    : parseOrigins(rawCorsOrigin);

  if (!isProd) {
    return configured.length > 0 ? configured : [...DEFAULT_DEV_ORIGINS];
  }

  const withoutWildcard = configured.filter((origin) => origin !== '*');
  if (configured.includes('*')) {
    warn('[JobTrack] Security warning: Wildcard CORS origin "*" is ignored in production.');
  }
  if (withoutWildcard.length === 0) {
    warn(
      '[JobTrack] CORS warning: CORS_ORIGIN is not configured with explicit origins for production. Cross-origin browser requests will be blocked.'
    );
  }
  return withoutWildcard;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const rawCorsOrigin = process.env.CORS_ORIGIN || '';

export const env = {
  nodeEnv,
  port: Number.parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGODB_URI || process.env.MONGO_URI || '',
  rawCorsOrigin,
  clientOrigins: resolveCorsOrigins({ nodeEnv, rawCorsOrigin }),
};

export const hasMongoUri = () => Boolean(env.mongoUri && env.mongoUri.trim().length > 0);
