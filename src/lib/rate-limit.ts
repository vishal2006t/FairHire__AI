import { env } from "@/config/env";
import { RateLimitError } from "@/lib/errors";

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForLimiter = globalThis as typeof globalThis & {
  __fairhireRateBuckets?: Map<string, Bucket>;
};

const buckets: Map<string, Bucket> = globalForLimiter.__fairhireRateBuckets ?? new Map();
globalForLimiter.__fairhireRateBuckets = buckets;

export type RateLimitScope = "default" | "auth" | "ai";

function limitFor(scope: RateLimitScope): number {
  const config = env();
  if (scope === "auth") return config.RATE_LIMIT_AUTH_MAX;
  if (scope === "ai") return config.RATE_LIMIT_AI_MAX;
  return config.RATE_LIMIT_MAX;
}

/**
 * In-memory fixed window limiter. The interface is Redis-ready: swap the
 * bucket store for an external cache without touching call sites.
 */
export function enforceRateLimit(identifier: string, scope: RateLimitScope = "default"): void {
  const windowMs = env().RATE_LIMIT_WINDOW_MS;
  const max = limitFor(scope);
  const key = `${scope}:${identifier}`;
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > max) {
    throw new RateLimitError(`Rate limit exceeded. Try again in ${Math.ceil((bucket.resetAt - now) / 1000)}s.`);
  }
}

export function clientIdentifier(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "anonymous";
}
