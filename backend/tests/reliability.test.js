import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import {
  connectWithRetry,
  isAuthError,
  registerConnectionListeners,
  sanitizeDbError,
} from '../src/config/db.js';
import { DEFAULT_DEV_ORIGINS, resolveCorsOrigins } from '../src/config/env.js';

describe('Production CORS policy', () => {
  it('uses the default localhost allowlist in development when CORS_ORIGIN is unset', () => {
    const warnings = [];
    const origins = resolveCorsOrigins({
      nodeEnv: 'development',
      rawCorsOrigin: '',
      warn: (msg) => warnings.push(msg),
    });

    assert.deepEqual(origins, DEFAULT_DEV_ORIGINS);
    assert.equal(warnings.length, 0);
  });

  it('ignores wildcard "*" and warns in production when CORS_ORIGIN is missing or wildcard', () => {
    const missingWarnings = [];
    const missingOrigins = resolveCorsOrigins({
      nodeEnv: 'production',
      rawCorsOrigin: '',
      warn: (msg) => missingWarnings.push(msg),
    });
    assert.deepEqual(missingOrigins, []);
    assert.equal(missingWarnings.length, 1);

    const wildcardWarnings = [];
    const wildcardOrigins = resolveCorsOrigins({
      nodeEnv: 'production',
      rawCorsOrigin: '*, https://jobtrack.example.com',
      warn: (msg) => wildcardWarnings.push(msg),
    });
    assert.deepEqual(wildcardOrigins, ['https://jobtrack.example.com']);
    assert.equal(wildcardWarnings.length, 1);

    const onlyWildcardWarnings = [];
    const onlyWildcard = resolveCorsOrigins({
      nodeEnv: 'production',
      rawCorsOrigin: '*',
      warn: (msg) => onlyWildcardWarnings.push(msg),
    });
    assert.deepEqual(onlyWildcard, []);
    assert.equal(onlyWildcardWarnings.length, 2);
  });

  it('enforces explicit origins and rejects wildcard over HTTP in production mode', async () => {
    const app = createApp({
      nodeEnv: 'production',
      allowedOrigins: ['*', 'https://app.jobtrack.dev'],
      getDbState: () => ({ code: 1, state: 'connected', connected: true }),
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
      const allowedRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://app.jobtrack.dev' },
      });
      assert.equal(
        allowedRes.headers.get('access-control-allow-origin'),
        'https://app.jobtrack.dev'
      );

      const blockedRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('Database lifecycle and retry behavior', () => {
  it('detects authentication errors and sanitizes messages safely', () => {
    const err8000 = Object.assign(new Error('bad auth : authentication failed'), { code: 8000 });
    assert.equal(isAuthError(err8000), true);
    assert.match(sanitizeDbError(err8000), /authentication failed/i);

    const errNet = new Error('Could not connect to any servers in your MongoDB Atlas cluster');
    assert.equal(isAuthError(errNet), false);
    assert.match(sanitizeDbError(errNet), /Network Access/i);
  });

  it('never retries authentication failures or missing connection string', async () => {
    let authAttempts = 0;
    await assert.rejects(
      () =>
        connectWithRetry('mongodb+srv://redacted', {
          maxRetries: 3,
          baseDelayMs: 1,
          sleepFn: async () => {},
          logger: { warn() {} },
          connectFn: async () => {
            authAttempts++;
            throw Object.assign(new Error('bad auth : authentication failed'), { code: 8000 });
          },
        }),
      /bad auth/i
    );
    assert.equal(authAttempts, 1);

    let missingAttempts = 0;
    await assert.rejects(
      () =>
        connectWithRetry('', {
          maxRetries: 3,
          baseDelayMs: 1,
          sleepFn: async () => {},
          logger: { warn() {} },
          connectFn: async () => {
            missingAttempts++;
            throw new Error('Missing MongoDB connection string.');
          },
        }),
      /Missing MongoDB/i
    );
    assert.equal(missingAttempts, 1);
  });

  it('retries transient initial connection failures with bounded exponential backoff', async () => {
    let attempts = 0;
    const delays = [];

    const result = await connectWithRetry('mongodb+srv://redacted', {
      maxRetries: 3,
      baseDelayMs: 100,
      logger: { warn() {} },
      sleepFn: async (ms) => {
        delays.push(ms);
      },
      connectFn: async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('ETIMEDOUT transient network error');
        }
        return { connected: true };
      },
    });

    assert.deepEqual(result, { connected: true });
    assert.equal(attempts, 3);
    assert.deepEqual(delays, [100, 200]);
  });

  it('stops retrying after maxRetries + 1 attempts on persistent transient errors', async () => {
    let attempts = 0;
    const delays = [];

    await assert.rejects(
      () =>
        connectWithRetry('mongodb+srv://redacted', {
          maxRetries: 2,
          baseDelayMs: 50,
          logger: { warn() {} },
          sleepFn: async (ms) => {
            delays.push(ms);
          },
          connectFn: async () => {
            attempts++;
            throw new Error('ECONNRESET');
          },
        }),
      /ECONNRESET/
    );

    assert.equal(attempts, 3);
    assert.deepEqual(delays, [50, 100]);
  });

  it('registers listeners for connected, disconnected, reconnected, and error events', () => {
    const emitter = new EventEmitter();
    registerConnectionListeners(emitter);

    assert.equal(emitter.listenerCount('connected'), 1);
    assert.equal(emitter.listenerCount('disconnected'), 1);
    assert.equal(emitter.listenerCount('reconnected'), 1);
    assert.equal(emitter.listenerCount('error'), 1);
  });
});
