/**
 * MongoDB index sync (official driver).
 *
 * Creates every index the application relies on against MongoDB Atlas.
 * Idempotent - safe to run on deploy, not per request.
 *
 *   npx tsx src/db/migrations/sync-indexes.ts
 *
 * Requires MONGODB_URI / MONGODB_DB_NAME (from .env.local or the environment).
 */
import dotenv from "dotenv";
import { connectDatabase, ensureIndexes } from "@/db/connection";

dotenv.config({ path: ".env.local" });
dotenv.config();

async function main(): Promise<void> {
  await connectDatabase();
  await ensureIndexes();
  console.log("MongoDB indexes ensured.");
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error("Index sync failed:", error instanceof Error ? error.stack : error);
  process.exit(1);
});
