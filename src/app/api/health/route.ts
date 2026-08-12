import { checkConnection } from "@/db/connection";
import { aiConfig } from "@/config/ai.config";

export const dynamic = "force-dynamic";

/** Liveness + dependency probe with connection-pool telemetry. */
export async function GET() {
  const health = await checkConnection();
  const ok = health.status === "up";

  return Response.json(
    {
      ok,
      status: ok ? "success" : "error",
      message: ok ? "FairHire API is healthy" : "Database unavailable",
      data: {
        database: health.status,
        latencyMs: health.latencyMs,
        pool: health.pool,
        aiProvider: aiConfig.isRemoteEnabled ? "openrouter" : "deterministic-engine",
      },
      ...(ok ? {} : { error: "DATABASE_UNAVAILABLE" }),
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 500 },
  );
}
