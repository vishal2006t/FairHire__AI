/**
 * Data-layer entrypoint.
 *
 * Re-exports the single shared MongoDB connection so no module ever constructs
 * its own client. Import from here (or a repository) - never instantiate a
 * MongoClient yourself.
 */
export {
  db,
  mongoClient,
  getCollection,
  connectDatabase,
  checkConnection,
  withTransaction,
  withRetry,
  ensureIndexes,
  closeConnection,
  type ConnectionHealth,
} from "@/db/connection";

export { newId } from "@/db/repositories/base.repository";
