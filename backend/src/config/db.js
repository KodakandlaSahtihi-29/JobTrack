import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let lastConnectionError = null;
let listenersRegistered = false;

export const isAuthError = (error) => {
  if (!error) return false;
  return (
    error.code === 8000 ||
    error.code === 18 ||
    /bad auth|authentication failed/i.test(error.message || '')
  );
};

export const isFatalConnectionError = (error) => {
  if (!error) return false;
  return (
    isAuthError(error) ||
    /Missing MongoDB connection string/i.test(error.message || '')
  );
};

export const sanitizeDbError = (error) => {
  if (!error) return null;
  if (isAuthError(error)) {
    return 'MongoDB authentication failed (code 8000). Verify the database username and password in backend/.env and remove any angle brackets (<...>) around the password.';
  }
  if (/Could not connect to any servers|whitelist/i.test(error.message || '')) {
    return 'Could not reach MongoDB Atlas. Verify your current IP address is allowed under Atlas Network Access and that the cluster is active.';
  }
  return error.message || 'Unable to connect to MongoDB.';
};

export const registerConnectionListeners = (connection = mongoose.connection) => {
  if (listenersRegistered && connection === mongoose.connection) {
    return;
  }

  connection.on('connected', () => {
    lastConnectionError = null;
    console.log('[JobTrack] MongoDB connection state: connected.');
  });

  connection.on('reconnected', () => {
    lastConnectionError = null;
    console.log('[JobTrack] MongoDB connection state: reconnected.');
  });

  connection.on('disconnected', () => {
    console.warn('[JobTrack] MongoDB connection state: disconnected.');
  });

  connection.on('error', (error) => {
    lastConnectionError = sanitizeDbError(error);
    console.error('[JobTrack] MongoDB connection error:', lastConnectionError);
  });

  if (connection === mongoose.connection) {
    listenersRegistered = true;
  }
};

export const getDbState = () => {
  const code = mongoose.connection.readyState;
  return {
    code,
    state: READY_STATE_LABELS[code] || 'unknown',
    connected: code === 1,
    ...(code !== 1 && lastConnectionError ? { error: lastConnectionError } : {}),
  };
};

export const connectDB = async (uri) => {
  if (!uri || !uri.trim()) {
    lastConnectionError =
      'Missing MongoDB connection string. Set MONGODB_URI (or MONGO_URI) in backend/.env.';
    throw new Error(lastConnectionError);
  }

  mongoose.set('strictQuery', true);
  registerConnectionListeners(mongoose.connection);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      autoIndex: true,
    });
    lastConnectionError = null;
    return mongoose.connection;
  } catch (error) {
    lastConnectionError = sanitizeDbError(error);
    throw error;
  }
};

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const connectWithRetry = async (
  uri,
  {
    maxRetries = 3,
    baseDelayMs = 2000,
    connectFn = connectDB,
    sleepFn = defaultSleep,
    logger = console,
  } = {}
) => {
  const totalAttempts = Math.max(1, maxRetries + 1);
  let lastError;

  for (let attempt = 1; attempt <= totalAttempts; attempt++) {
    try {
      return await connectFn(uri);
    } catch (error) {
      lastError = error;

      // Never retry non-transient configuration or authentication errors.
      if (isFatalConnectionError(error) || attempt === totalAttempts) {
        throw error;
      }

      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      logger.warn(
        `[JobTrack] MongoDB initial connection attempt ${attempt}/${totalAttempts} failed (${sanitizeDbError(error)}). Retrying in ${delayMs}ms...`
      );
      await sleepFn(delayMs);
    }
  }

  throw lastError;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
