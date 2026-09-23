import mongoose, { type Connection } from "mongoose";
import { getDb } from "@/db/connection";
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
function connectionOptions(uri?: string): mongoose.ConnectOptions {
  const isAtlas =
    Boolean(uri?.startsWith("mongodb+srv://")) ||
    Boolean(uri?.includes(".mongodb.net")) ||
    Boolean(uri && /[?&](tls|ssl)=true/i.test(uri));

  return {
    maxPoolSize: Number(process.env.DB_POOL_MAX ?? 10),
    minPoolSize: Number(process.env.DB_POOL_MIN ?? 0),
    maxIdleTimeMS: Number(process.env.DB_POOL_IDLE_TIMEOUT ?? 30_000),
    serverSelectionTimeoutMS: Number(process.env.DB_CONNECT_TIMEOUT ?? 10_000),
    socketTimeoutMS: Number(process.env.DB_SOCKET_TIMEOUT ?? 45_000),
    // IPv4/IPv6 compatibility — matches the native driver. Atlas AAAA routing is
    // unreliable on some networks, so default to IPv4.
    family: process.env.DB_FAMILY === "6" ? 6 : 4,
    // MongoDB Atlas requires TLS; local/in-memory MongoDB does not.
    tls: isAtlas,
    // Writes are acknowledged by a majority before returning, so an accepted
    // write survives a primary failover. Correctness over raw throughput.
    retryWrites: true,
    w: "majority",
    autoIndex: process.env.NODE_ENV !== "production",
  };
}

function attachListeners(connection: Connection): void {
  connection.on("connected", () => logger.info("mongo.connected", { host: connection.host }));
  connection.on("disconnected", () => {
    // The socket pool dropped. Discard the cached connection/promise so the
    // very next `connectMongo()` call performs a real (re)connect instead of
    // returning a stale, dead connection. Without this, Mongoose buffers every
    // query and fails with "buffering timed out after 10000ms".
    logger.warn("mongo.disconnected", { recovery: "next DB call will re-establish the connection" });
    resetCache(connection);
  });
  connection.on("reconnected", () => logger.info("mongo.reconnected"));
  connection.on("error", (error: Error) => {
    logger.error("mongo.error", { message: error.message });
    // Fatal socket/TLS errors leave a connection that can never serve queries.
    // Drop it so the next caller reconnects cleanly.
    resetCache(connection);
  });
}

/** Clears the shared connection state for the given (now stale) connection. */
function resetCache(connection: Connection): void {
  if (cache.conn === connection || cache.conn == null) cache.conn = null;
  cache.promise = null;
}

/**
 * Returns the shared connection, establishing (or re-establishing) it on demand.
 *
 * - Concurrent callers await the same in-flight promise, so a burst of requests
 *   during cold start cannot open duplicate connections.
 * - If the cached connection is not ready (readyState !== 1) - because it
 *   dropped or a reconnect failed - the cache is cleared and a fresh connect is
 *   attempted, so Mongoose queries are NEVER issued against a dead connection.
 */
export async function connectMongo(options: MongoConnectionOptions = {}): Promise<Connection> {
  // Fast path: already connected via our own cache.
  if (cache.conn && cache.conn.readyState === 1) return cache.conn;
  // Fast path: Mongoose's default connection is already up (e.g. opened
  // elsewhere via mongoose.connect). Cache and return it so every caller
  // awaits the same connection object.
  if (mongoose.connection.readyState === 1) {
    cache.conn = mongoose.connection;
    cache.promise = Promise.resolve(cache.conn);
    return cache.conn;
  }

  // Ensure the native MongoDB driver connection is established FIRST.
  // This coordinates with the repositories (which use the native driver)
  // so that there is a single source of truth for connection readiness.
  // getDb() returns a singleton promise - concurrent callers share it.
  if (!cache.promise) {
    const uri = resolveMongoUri(options.uri);
    mongoose.set("strictQuery", true);
    // Never silently buffer a query against a disconnected topology. Every
    // server-side code path calls connectMongo() first, so a query reaching
    // this layer without a live connection is a bug that must surface
    // immediately as a controlled error - never a 10s buffering timeout.
    mongoose.set("bufferCommands", false);
    mongoose.set("bufferTimeoutMS", 5_000);
    cache.promise = (async () => {
      // Establish the native driver connection first. This guarantees
      // that the connection to MongoDB Atlas is confirmed ready before
      // Mongoose attempts to open its own connection handle. Both share
      // the same URI and connect to the same cluster, so the Atlas-side
      // connection pool is warmed by the time Mongoose connects.
      await getDb();

      const instance = await mongoose.connect(uri, connectionOptions(uri));
      attachListeners(instance.connection);
      return instance.connection;
    })().catch((error: unknown) => {
      // Clear the cached promise so the next request retries instead of
      // permanently reusing a rejected connection attempt.
      cache.promise = null;
      const message = error instanceof Error ? error.message : "unknown connection error";
      logger.error("mongo.connect_failed", { message });
      throw new Error(`Database connection failed: ${message}`);
    });
  }

  const conn = await cache.promise;
  if (conn.readyState !== 1) {
    // connect() resolved but the underlying topology is still unusable (rare).
    // Drop the cache and surface a controlled error rather than letting
    // Mongoose buffer every query and time out.
    cache.conn = null;
    cache.promise = null;
    throw new Error("Database connection is not ready.");
  }
  cache.conn = conn;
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
const RETRYABLE_MESSAGES = ["Topology is closed", "Server selection timeout"];

function isRetryable(error: unknown): boolean {
  if (error instanceof mongoose.mongo.MongoNetworkError) return true;
  const labels = (error as { errorLabels?: string[] })?.errorLabels ?? [];
  if (labels.some((label) => RETRYABLE_LABELS.includes(label))) return true;
  const message = error instanceof Error ? error.message : "";
  return RETRYABLE_MESSAGES.some((msg) => message.includes(msg));
}

export async function withMongoRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === attempts - 1) throw error;
      // Re-establish the connection before retrying — a closed topology
      // would cause every attempt to fail without this.
      await connectMongo().catch(() => undefined);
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
