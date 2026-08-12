import { connectMongo, disconnectMongo } from "@/db/mongo/connection";
import * as registry from "@/db/mongo/models";
import { logger } from "@/lib/logger";
import type { Model } from "mongoose";

/**
 * Index migration.
 *
 * `syncIndexes()` creates any index declared in a schema and DROPS indexes that
 * exist in the database but are no longer declared - keeping the deployed state
 * exactly in step with the code. Run it on deploy, not on every request:
 * building an index on a large collection is expensive.
 *
 *   npx tsx src/db/mongo/migrations/sync-indexes.ts
 */

export interface SyncReport {
  model: string;
  collection: string;
  indexes: number;
  dropped: string[];
}

/**
 * The model registry also exports enum constants, so models are identified
 * structurally (a callable carrying `schema` and `collection`).
 */
function collectModels(): Model<unknown>[] {
  const isModel = (value: unknown): boolean =>
    typeof value === "function" && value !== null && "schema" in value && "collection" in value;
  return (Object.values(registry) as unknown[]).filter(isModel) as Model<unknown>[];
}

export async function syncIndexes(): Promise<SyncReport[]> {
  await connectMongo();
  const reports: SyncReport[] = [];

  for (const model of collectModels()) {
    const dropped = await model.syncIndexes();
    const indexes = await model.collection.indexes();
    reports.push({
      model: model.modelName,
      collection: model.collection.name,
      indexes: indexes.length,
      dropped: Array.isArray(dropped) ? dropped : [],
    });
    logger.info("mongo.indexes_synced", { model: model.modelName, indexes: indexes.length });
  }
  return reports;
}

// Executed directly rather than imported.
if (process.argv[1]?.includes("sync-indexes")) {
  syncIndexes()
    .then((reports) => {
      for (const report of reports) {
        console.log(`  ${report.collection.padEnd(22)} ${report.indexes} indexes${report.dropped.length ? ` (dropped ${report.dropped.join(", ")})` : ""}`);
      }
      return disconnectMongo();
    })
    .then(() => process.exit(0))
    .catch((error: unknown) => {
      console.error("Index sync failed:", error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
