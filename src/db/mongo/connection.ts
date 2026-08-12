import mongoose, { type Connection } from "mongoose";
import { logger } from "@/lib/logger";

/**
 * Centralised MongoDB connection (Mongoose).
 *
 * ONE connection for the whole application, cached on `globalThis` so Next.js
 * hot reloads and serverless warm starts reuse the existing socket pool instead
 * of opening a new one per module. Nothing outside this file may call
 * `mongoose.connect`.
 *
 * Driver selection: the application runs on whichever engine is configured.
 * See `docs/DATABASE.md` for the Postgres/Mongo parity matrix.
 */

export interface MongoConnectionOptions {
  /** Overrides MONGODB_URI - used by the integration test harness. */
  uri?: string;
}

export interface MongoHealth {
  status: "up" | "down";
  latencyMs: number;
  readyState: number;
  host?: string;
  error?: string;
}

type GlobalWithMongo = typeof globalThis & {
  __fairhireMongo?: { conn: Connection | null; promise: Promise<Connection> | null };
};

const globalForMongo = globalThis as GlobalWithMongo;
const cache = globalForMongo.__fairhireMongo ?? { conn: null, promise: null };
globalForMongo.__fairhireMongo = cache;

/** Connection URI comes from the environment only - never hardcoded. */
export function resolveMongoUri(override?: string): string {
  const uri = override ?? process.env.MONGODB_URI ?? process.env.DATABASE_URL;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Supply it per environment (.env.local / .env.production); it must never be hardcoded.",
    );
  }
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new Error(`MONGODB_URI must be a mongodb:// or mongodb+srv:// connection string (received "${uri.slice(0, 12)}…").`);
  }
  return uri;
}

/**
 * Pool sizing and timeouts.
 * Atlas terminates idle sockets aggressively, so the pool is tuned to recycle
 * rather than hold connections open indefinitely.
 */
function connectionOptions(): mongoose.ConnectOptions {
  return {
    maxPoolSize: Number(process.env.DB_POOL_MAX ?? 10),
    minPoolSize: Number(process.env.DB_POOL_MIN ?? 0),
    maxIdleTimeMS: Number(process.env.DB_POOL_IDLE_TIMEOUT ?? 30_000),
    serverSelectionTimeoutMS: Number(process.env.DB_CONNECT_TIMEOUT ?? 10_000),
    socketTimeoutMS: Number(process.env.DB_SOCKET_TIMEOUT ?? 45_000),
    // Writes are acknowledged by a majority before returning, so an accepted
    // write survives a primary failover. Correctness over raw throughput.
    retryWrites: true,
    w: "majority",
    autoIndex: process.env.NODE_ENV !== "production",
  };
}

function attachListeners(connection: Connection): void {
  connection.on("connected", () => logger.info("mongo.connected", { host: connection.host }));
  connection.on("disconnected", () => logger.warn("mongo.disconnected", { recovery: "driver will reconnect automatically" }));
  connection.on("reconnected", () => logger.info("mongo.reconnected"));
  connection.on("error", (error: Error) => logger.error("mongo.error", { message: error.message }));
}

/**
 * Returns the shared connection, establishing it on first call.
 *
 * Concurrent callers await the same in-flight promise, so a burst of requests
 * during cold start cannot open duplicate connections.
 */
export async function connectMongo(options: MongoConnectionOptions = {}): Promise<Connection> {
  if (cache.conn && cache.conn.readyState === 1) return cache.conn;

  if (!cache.promise) {
    const uri = resolveMongoUri(options.uri);
    mongoose.set("strictQuery", true);
    cache.promise = mongoose
      .connect(uri, connectionOptions())
      .then((instance) => {
        attachListeners(instance.connection);
        return instance.connection;
      })
      .catch((error: unknown) => {
        // Clear the cached promise so the next request retries instead of
        // permanently reusing a rejected connection attempt.
        cache.promise = null;
        const message = error instanceof Error ? error.message : "unknown connection error";
        logger.error("mongo.connect_failed", { message });
        throw new Error(`Database connection failed: ${message}`);
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

/** Liveness probe used by /api/health. */
export async function checkMongoConnection(): Promise<MongoHealth> {
  const startedAt = Date.now();
  try {
    const connection = await connectMongo();
    await connection.db?.admin().command({ ping: 1 });
    return {
      status: "up",
      latencyMs: Date.now() - startedAt,
      readyState: connection.readyState,
      host: connection.host,
    };
  } catch (error) {
    return {
      status: "down",
      latencyMs: Date.now() - startedAt,
      readyState: mongoose.connection.readyState,
      error: error instanceof Error ? error.message : "unknown error",
    };
  }
}

/** Transient network faults worth retrying; a validation error is not. */
const RETRYABLE_LABELS = ["TransientTransactionError", "UnknownTransactionCommitResult"];

function isRetryable(error: unknown): boolean {
  if (error instanceof mongoose.mongo.MongoNetworkError) return true;
  const labels = (error as { errorLabels?: string[] })?.errorLabels ?? [];
  return labels.some((label) => RETRYABLE_LABELS.includes(label));
}

export async function withMongoRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === attempts - 1) throw error;
      const delay = 150 * 2 ** attempt;
      logger.warn("mongo.retry", { attempt: attempt + 1, delayMs: delay });
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

/**
 * Runs a unit of work inside a MongoDB transaction.
 *
 * Every write in the callback commits together or aborts together. Required by
 * the standard whenever more than one collection is touched, e.g.
 * "create user -> create candidate profile -> seed defaults".
 *
 * NOTE: transactions require a replica set or sharded cluster. Atlas provides
 * this by default; a bare standalone `mongod` does not.
 */
export async function withMongoTransaction<T>(work: (session: mongoose.ClientSession) => Promise<T>): Promise<T> {
  const connection = await connectMongo();
  const session = await connection.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

/** Graceful shutdown for SIGTERM handlers and test teardown. */
export async function disconnectMongo(): Promise<void> {
  if (cache.conn) {
    await mongoose.disconnect();
    cache.conn = null;
    cache.promise = null;
    logger.info("mongo.disconnected_gracefully");
  }
}
