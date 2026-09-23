import {
  MongoClient,
  type Db,
  type Collection,
  type ClientSession,
  type Document,
  type IndexDescription,
  type MongoClientOptions,
} from "mongodb";
import { logger } from "@/lib/logger";
import { COLLECTIONS } from "@/db/schema";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is not set. Provide it in .env.local or .env.production.");
}

const DB_NAME = process.env.MONGODB_DB_NAME ?? "fairhire";

const MONGO_OPTIONS: MongoClientOptions = {
  // Pool sizing. maxIdleTimeMS defaults to 0 so the driver does NOT cull idle
  // sockets itself: Atlas recycles sockets server-side and the driver reconnects
  // on demand. A tight idle timeout (e.g. 30s) used to drop the only warmed-up
  // monitor connection ~30s after startup, and the next auth call then failed
  // with a 500 while the pool re-established itself.
  maxPoolSize: Number(process.env.DB_POOL_MAX ?? 10),
  minPoolSize: Number(process.env.DB_POOL_MIN ?? 0),
  maxIdleTimeMS:
    process.env.DB_POOL_IDLE_TIMEOUT && Number(process.env.DB_POOL_IDLE_TIMEOUT) > 0
      ? Number(process.env.DB_POOL_IDLE_TIMEOUT)
      : 0,
  connectTimeoutMS: Number(process.env.DB_CONNECT_TIMEOUT ?? 30_000),
  socketTimeoutMS: Number(process.env.DB_SOCKET_TIMEOUT ?? 45_000),
  serverSelectionTimeoutMS: Number(process.env.DB_SELECTION_TIMEOUT ?? 30_000),
  // IPv4/IPv6 compatibility. Atlas AAAA routing is unreliable on some networks,
  // so we default to IPv4 and let an operator opt into IPv6 with DB_FAMILY=6.
  family: process.env.DB_FAMILY === "6" ? 6 : 4,
  // MongoDB Atlas requires TLS; local/in-memory MongoDB instances do not.
  tls:
    Boolean(MONGODB_URI?.startsWith("mongodb+srv://")) ||
    Boolean(MONGODB_URI?.includes(".mongodb.net")) ||
    Boolean(MONGODB_URI && /[?&](tls|ssl)=true/i.test(MONGODB_URI)),
  // Writes acknowledged by a majority ack before returning so an accepted write
  // survives a primary failover.
  retryWrites: true,
  w: "majority",
  // Responsive heartbeat so the driver detects a dead socket and reconnects
  // quickly instead of queuing requests against a stale monitor.
  heartbeatFrequencyMS: Number(process.env.DB_HEARTBEAT ?? 10_000),
  appName: process.env.APP_NAME ?? "FairHire",
};

/**
 * Normalises the connection string for the native driver.
 *
 * - `mongodb+srv://` URIs are passed through untouched: the driver resolves the
 *   SRV/TXT records itself, which is the authoritative source for the correct
 *   replica-set name and auth source on Atlas.
 * - Non-SRV seed lists are passed through, but any stale / hardcoded `replicaSet`
 *   query parameter is dropped so the driver auto-discovers the authoritative
 *   set name from the hello handshake, instead of rejecting the connection
 *   against an out-of-date value.
 *
 * Pure and synchronous: it never performs DNS lookups or shell commands at
 * import time (the previous nslookup hack blocked module evaluation and guessed
 * the replica-set name on fragile Windows-specific output parsing).
 */
function normalizeMongoUri(uri: string): string {
  if (!uri) return uri;
  if (uri.startsWith("mongodb+srv://")) return uri;

  try {
    const url = new URL(uri);
    if (url.searchParams.has("replicaSet")) url.searchParams.delete("replicaSet");
    return url.toString();
  } catch {
    return uri;
  }
}

// Normalised once at import. Pure string work only - no DNS, no child process.
const RESOLVED_MONGODB_URI = normalizeMongoUri(MONGODB_URI);

type GlobalMongo = typeof globalThis & {
  __fairhireMongoClient?: MongoClient;
  __fairhireMongoDb?: Db;
};

const globalForMongo = globalThis as GlobalMongo;

/**
 * Shared MongoDB Atlas client.
 * Reuses the same client during Next.js development hot reloads and production
 * warm starts.
 *
 * These are `let` (not `const`) so that `recreateClient()` can install a fresh
 * MongoClient when the driver's topology has been closed by a fatal network/TLS
 * error — in driver v7 the old client's `connect()` throws "Topology is closed"
 * instead of reopening, so a brand-new instance is the only recovery path.
 */
let mongoClient: MongoClient =
  globalForMongo.__fairhireMongoClient ?? new MongoClient(RESOLVED_MONGODB_URI, MONGO_OPTIONS);

if (process.env.NODE_ENV !== "production") {
  globalForMongo.__fairhireMongoClient = mongoClient;
}

/** MongoDB database instance. */
let db: Db = globalForMongo.__fairhireMongoDb ?? mongoClient.db(DB_NAME);

if (process.env.NODE_ENV !== "production") {
  globalForMongo.__fairhireMongoDb = db;
}

/**
 * Get a MongoDB collection.
 *
 * Example:
 * const users = getCollection<User>("users");
 */
export function getCollection<T extends Document = Document>(name: string): Collection<T> {
  return db.collection<T>(name);
}

export interface ConnectionHealth {
  status: "up" | "down";
  latencyMs: number;
  database: string;
  pool: { maxPoolSize: number; minPoolSize: number };
  error?: string;
}

/**
 * Creates a fresh MongoClient and Db when the current client's topology has been
 * closed by a fatal error. In MongoDB driver v7, calling `connect()` on a client
 * whose topology was closed (by a network/TLS failure, not a graceful `close()`)
 * throws "Topology is closed" instead of reopening — a brand-new instance is the
 * only recovery path.
 */
function recreateClient(): void {
  mongoClient = new MongoClient(RESOLVED_MONGODB_URI, MONGO_OPTIONS);
  db = mongoClient.db(DB_NAME);
  if (process.env.NODE_ENV !== "production") {
    globalForMongo.__fairhireMongoClient = mongoClient;
    globalForMongo.__fairhireMongoDb = db;
  }
}

/**
 * Connect to MongoDB Atlas. Also ensures the application indexes exist so the
 * dev/test flows work out of the box; failures are logged, never fatal.
 *
 * If the topology has been closed by a fatal error, `recreateClient()` builds a
 * fresh MongoClient so the connection can actually recover — `connect()` on the
 * stale client would throw "Topology is closed".
 */
let indexesEnsured: Promise<void> | null = null;

export async function connectDatabase(): Promise<Db> {
  try {
    await mongoClient.connect();
    await db.command({ ping: 1 });
    logger.info("mongodb.connected", { database: DB_NAME });
    return db;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown MongoDB error";

    // The topology was closed by a fatal error. `connect()` on the stale
    // client will not reopen it — spin up a fresh MongoClient and retry.
    if (message.includes("Topology is closed") || message.includes("Server selection")) {
      logger.warn("mongo.recreating_closed_client", { database: DB_NAME, reason: message });
      recreateClient();
      try {
        await mongoClient.connect();
        await db.command({ ping: 1 });
        logger.info("mongodb.reconnected", { database: DB_NAME });
        return db;
      } catch (retryError) {
        const retryMessage = retryError instanceof Error ? retryError.message : "unknown reconnect error";
        logger.error("mongodb.reconnect_failed", { message: retryMessage });
        throw new Error(`Database connection failed: ${retryMessage}`);
      }
    }

    const errorDetails = {
      message: error instanceof Error ? error.message : "Unknown MongoDB error",
      code: error instanceof Error && "code" in error ? (error as Error & { code: string }).code : undefined,
      codeName: error instanceof Error && "codeName" in error ? (error as Error & { codeName: string }).codeName : undefined,
    };
    logger.error("mongodb.connection_error", errorDetails);
    throw error;
  }
}

/**
 * MongoDB connection health check, surfaced at `/api/health`.
 */
export async function checkConnection(): Promise<ConnectionHealth> {
  const startedAt = Date.now();

  try {
    await db.command({ ping: 1 });
    return {
      status: "up",
      latencyMs: Date.now() - startedAt,
      database: DB_NAME,
      pool: {
        maxPoolSize: Number(process.env.DB_POOL_MAX ?? 10),
        minPoolSize: Number(process.env.DB_POOL_MIN ?? 0),
      },
    };
  } catch (error) {
    // The native driver does not auto-reconnect a topology that has been
    // closed by a fatal network/TLS error. Re-attempt the connect so the
    // next request can recover instead of permanently inheriting a dead pool.
    const message = error instanceof Error ? error.message : "Unknown MongoDB connection error";
    const shouldReconnect =
      message.includes("Topology is closed") ||
      message.includes("Server selection timeout") ||
      message.includes("MongoServerSelectionError");

    if (shouldReconnect) {
      try {
        await connectDatabase();
        await db.command({ ping: 1 });
        return {
          status: "up",
          latencyMs: Date.now() - startedAt,
          database: DB_NAME,
          pool: {
            maxPoolSize: Number(process.env.DB_POOL_MAX ?? 10),
            minPoolSize: Number(process.env.DB_POOL_MIN ?? 0),
          },
        };
      } catch {
        // fall through to the down response below
      }
    }

    return {
      status: "down",
      latencyMs: Date.now() - startedAt,
      database: DB_NAME,
      pool: {
        maxPoolSize: Number(process.env.DB_POOL_MAX ?? 10),
        minPoolSize: Number(process.env.DB_POOL_MIN ?? 0),
      },
      error: message,
    };
  }
}

/**
 * Retry a MongoDB operation with exponential backoff for transient faults.
 *
 * When the error indicates a closed topology ("Topology is closed",
 * "Server selection timeout"), the cached connection is dead — `connectDatabase()`
 * is called before the retry so the next attempt uses a re-established pool
 * instead of failing again on the same stale client.
 */
export async function withRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts - 1) throw error;

      const message = error instanceof Error ? error.message : "";
      const isTopologyError =
        message.includes("Topology is closed") ||
        message.includes("Server selection timeout") ||
        message.includes("MongoServerSelectionError");

      if (isTopologyError) {
        logger.warn("mongodb.topology_retry", { attempt: attempt + 1, reason: message });
        await connectDatabase().catch((retryErr) => {
          const msg = retryErr instanceof Error ? retryErr.message : "unknown";
          logger.error("mongodb.retry_reconnect_failed", { message: msg });
        });
      }

      const delay = 150 * 2 ** attempt;
      logger.warn("mongodb.retry", { attempt: attempt + 1, delayMs: delay });
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Run MongoDB operations inside a transaction.
 *
 * MongoDB transactions require a replica set or MongoDB Atlas deployment.
 * The caller receives the active `ClientSession` and must pass it to every
 * operation (e.g. `collection.insertOne(doc, { session })`).
 */
export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  // startSession on a closed topology throws "Topology is closed". Ensure
  // the driver has an active pool before acquiring a session so transactional
  // auth flows (register, password changes) can recover from fatal network errors.
  try {
    await db.command({ ping: 1 });
  } catch {
    await connectDatabase();
  }

  const session = mongoClient.startSession();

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

/** Graceful MongoDB shutdown. */
export async function closeConnection(): Promise<void> {
  await mongoClient.close();
  logger.info("mongodb.connection_closed");
}

/* --------------------------------------------------------------- indexes */

/**
 * Every index the runtime relies on. Mirrors the constraints the PostgreSQL
 * schema enforced with partial unique indexes (a unique email among live
 * accounts, a single SUPER_ADMIN, etc.).
 */
const INDEX_PLAN: Record<string, IndexDescription[]> = {
  [COLLECTIONS.companies]: [
    { key: { slug: 1 }, unique: true, partialFilterExpression: { isDeleted: false }, name: "companies_slug_idx" },
    { key: { isDeleted: 1 }, name: "companies_deleted_idx" },
    { key: { createdAt: 1 }, name: "companies_created_at_idx" },
  ],
  [COLLECTIONS.users]: [
    { key: { email: 1 }, unique: true, partialFilterExpression: { isDeleted: false }, name: "users_email_idx" },
    { key: { isDeleted: 1 }, name: "users_deleted_idx" },
    { key: { role: 1, status: 1 }, name: "users_role_status_idx" },
    { key: { createdAt: 1 }, name: "users_created_at_idx" },
    { key: { role: 1 }, name: "users_role_idx" },
    { key: { companyId: 1 }, name: "users_company_idx" },
    { key: { status: 1 }, name: "users_status_idx" },
    { key: { role: 1 }, unique: true, partialFilterExpression: { role: "SUPER_ADMIN", isDeleted: false }, name: "users_single_super_admin_idx" },
  ],
  [COLLECTIONS.candidateProfiles]: [
    { key: { userId: 1 }, unique: true, partialFilterExpression: { isDeleted: false }, name: "candidate_profiles_user_idx" },
    { key: { professionalTitle: 1 }, name: "candidate_profiles_title_idx" },
    { key: { experienceYears: 1 }, name: "candidate_profiles_experience_idx" },
    { key: { isDeleted: 1 }, name: "candidate_profiles_deleted_idx" },
  ],
  [COLLECTIONS.resumes]: [
    { key: { candidateId: 1 }, name: "resumes_candidate_idx" },
    { key: { status: 1 }, name: "resumes_status_idx" },
    { key: { isDeleted: 1 }, name: "resumes_deleted_idx" },
    { key: { candidateId: 1, status: 1, createdAt: 1 }, name: "resumes_candidate_status_created_idx" },
  ],
  [COLLECTIONS.resumeAnalyses]: [
    { key: { resumeId: 1 }, name: "resume_analyses_resume_idx" },
    { key: { candidateId: 1 }, name: "resume_analyses_candidate_idx" },
    { key: { jobId: 1 }, name: "resume_analyses_job_idx" },
  ],
  [COLLECTIONS.jobs]: [
    { key: { companyId: 1 }, name: "jobs_company_idx" },
    { key: { status: 1 }, name: "jobs_status_idx" },
    { key: { createdAt: 1 }, name: "jobs_created_at_idx" },
    { key: { isDeleted: 1 }, name: "jobs_deleted_idx" },
    { key: { status: 1, companyId: 1, createdAt: 1 }, name: "jobs_status_company_created_idx" },
  ],
  [COLLECTIONS.applications]: [
    { key: { jobId: 1, candidateId: 1 }, unique: true, name: "applications_job_candidate_idx" },
    { key: { status: 1 }, name: "applications_status_idx" },
    { key: { candidateId: 1 }, name: "applications_candidate_idx" },
    { key: { isDeleted: 1 }, name: "applications_deleted_idx" },
    { key: { jobId: 1, status: 1, matchScore: 1 }, name: "applications_job_status_score_idx" },
  ],
  [COLLECTIONS.interviews]: [
    { key: { candidateId: 1 }, name: "interviews_candidate_idx" },
    { key: { jobId: 1 }, name: "interviews_job_idx" },
  ],
  [COLLECTIONS.chats]: [{ key: { userId: 1 }, name: "chats_user_idx" }],
  [COLLECTIONS.chatMessages]: [{ key: { chatId: 1 }, name: "chat_messages_chat_idx" }],
  [COLLECTIONS.digitalProfiles]: [
    { key: { candidateId: 1, provider: 1 }, unique: true, name: "digital_profiles_candidate_provider_idx" },
  ],
  [COLLECTIONS.digitalScores]: [{ key: { candidateId: 1 }, unique: true, name: "digital_scores_candidate_idx" }],
  [COLLECTIONS.hrProfiles]: [
    { key: { userId: 1 }, unique: true, partialFilterExpression: { isDeleted: false }, name: "hr_profiles_user_idx" },
    { key: { employeeId: 1 }, unique: true, partialFilterExpression: { isDeleted: false }, name: "hr_profiles_employee_id_idx" },
    { key: { department: 1 }, name: "hr_profiles_department_idx" },
    { key: { companyId: 1 }, name: "hr_profiles_company_idx" },
    { key: { isDeleted: 1 }, name: "hr_profiles_deleted_idx" },
  ],
  [COLLECTIONS.authTokens]: [
    { key: { tokenHash: 1 }, unique: true, name: "auth_tokens_hash_idx" },
    { key: { userId: 1 }, name: "auth_tokens_user_idx" },
    { key: { purpose: 1 }, name: "auth_tokens_purpose_idx" },
    // Expire stale reset tokens automatically.
    { key: { expiresAt: 1 }, expireAfterSeconds: 0, name: "auth_tokens_ttl_idx" },
  ],
  [COLLECTIONS.emailOutbox]: [
    { key: { recipient: 1 }, name: "email_outbox_recipient_idx" },
    { key: { status: 1 }, name: "email_outbox_status_idx" },
  ],
  [COLLECTIONS.notifications]: [
    { key: { userId: 1 }, name: "notifications_user_idx" },
    { key: { read: 1 }, name: "notifications_read_idx" },
  ],
  [COLLECTIONS.auditLogs]: [
    { key: { userId: 1 }, name: "audit_logs_user_idx" },
    { key: { createdAt: 1 }, name: "audit_logs_created_idx" },
    { key: { collectionName: 1, documentId: 1 }, name: "audit_logs_collection_doc_idx" },
  ],
  [COLLECTIONS.aiAgentLogs]: [
    { key: { agentName: 1 }, name: "ai_agent_logs_agent_idx" },
    { key: { createdAt: 1 }, name: "ai_agent_logs_created_idx" },
  ],
  [COLLECTIONS.chartHistory]: [
    { key: { userId: 1, createdAt: -1 }, name: "chart_history_user_created_idx" },
    { key: { userId: 1, isDeleted: 1 }, name: "chart_history_user_deleted_idx" },
    { key: { userId: 1, dashboard: 1 }, name: "chart_history_user_dashboard_idx" },
  ],
};

/**
 * Idempotently creates the indexes above. Safe to call on every warm start -
 * existing indexes are no-ops. Failures (e.g. missing privileges) are logged
 * and never block the application.
 */
export async function ensureIndexes(): Promise<void> {
  for (const [collectionName, specs] of Object.entries(INDEX_PLAN)) {
    const collection = db.collection(collectionName);
    for (const spec of specs) {
      try {
        await collection.createIndex(spec.key, spec);
      } catch (error) {
        logger.warn("mongodb.index_failed", {
          collection: collectionName,
          index: spec.name,
          message: error instanceof Error ? error.message : "unknown",
        });
      }
    }
  }
}

let connectPromise: Promise<Db> | null = null;

/**
 * Ensures a connected database and brings up the indexes. Subsequent calls
 * reuse the same in-flight work.
 *
 * If the cached connection has gone stale (e.g. the topology was closed by a
 * network error), the cache is reset so the next call re-establishes the
 * connection through `connectDatabase()` — which itself can recreate the
 * MongoClient when the topology can't be reopened.
 */
export async function getDb(): Promise<Db> {
    if (connectPromise) {
    try {
      // Quick liveness probe — if the cached connection is dead, reset and
      // fall through to a fresh connect attempt below.
      await db.command({ ping: 1 });
      if (indexesEnsured) await indexesEnsured;
      return db;
    } catch {
      // Topology went stale since the promise resolved — discard the cache.
      connectPromise = null;
      indexesEnsured = null;
    }
  }

    connectPromise ??= (async () => {
    await connectDatabase();
    indexesEnsured ??= ensureIndexes().catch(() => undefined);
    await indexesEnsured;
    return db;
  })();
  return connectPromise;
}

// Re-export the client/db as live bindings (they are `let` so they can be
// replaced by `recreateClient()` when the topology closes).
export { mongoClient, db };
