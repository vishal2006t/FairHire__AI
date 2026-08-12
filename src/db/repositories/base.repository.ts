import { randomUUID } from "node:crypto";
import { MongoServerError, type ClientSession, type Filter } from "mongodb";
import { ConflictError } from "@/lib/errors";

/**
 * Shared MongoDB data-layer primitives.
 *
 * Encapsulates the governance behaviour every collection must implement -
 * soft delete, optimistic concurrency, ID normalisation and pagination - so
 * repositories never restate it.
 */

export interface WriteOptions {
  session?: ClientSession;
}

/** Generates the string identifier used for `_id` (mirrors `id`). */
export function newId(): string {
  return randomUUID();
}

/** Removes keys whose value is `undefined`, which MongoDB cannot store. */
export function cleanUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) out[key] = value;
  }
  return out as Partial<T>;
}

/** True when the driver reports a duplicate-key violation (E11000). */
export function isDuplicateKey(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}

/* ----------------------------------------------------------- soft delete */

/** Restricts a query to live rows. Generic so it composes into typed filters. */
export function notDeleted<T = Record<string, unknown>>(): Filter<T> {
  return { isDeleted: false } as unknown as Filter<T>;
}

/** Merges the live-rows predicate with caller-supplied conditions. */
export function liveFilter<T = Record<string, unknown>>(
  ...conditions: (Record<string, unknown> | undefined)[]
): Filter<T> {
  const merged: Record<string, unknown> = { isDeleted: false };
  for (const condition of conditions) {
    if (condition) Object.assign(merged, condition);
  }
  return merged as unknown as Filter<T>;
}

/* ------------------------------------------------- optimistic concurrency */

export interface VersionedUpdate {
  expectedVersion?: number;
  actorId?: string | null;
}

/**
 * Builds the `$set` patch for a write: stamps `updatedAt`, records the actor
 * and leaves `version` to be bumped via `$inc` by the caller.
 */
export function withVersionBump<T extends Record<string, unknown>>(
  payload: T,
  actorId?: string | null,
): Record<string, unknown> {
  return {
    ...cleanUndefined(payload),
    updatedAt: new Date(),
    ...(actorId ? { updatedBy: actorId } : {}),
  };
}

/**
 * Guards a write against a concurrent modification.
 * Throws 409 when the row changed since the caller read it.
 */
export function assertVersion(current: number, expected: number | undefined, label = "record"): void {
  if (expected !== undefined && current !== expected) {
    throw new ConflictError(
      `This ${label} was modified by someone else (expected version ${expected}, found ${current}). Reload and try again.`,
    );
  }
}

/* ------------------------------------------------------------- pagination */

export interface OffsetPage {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
}

export function normalizePage(input: Partial<OffsetPage> = {}, maxLimit = 100): OffsetPage {
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = Math.min(maxLimit, Math.max(1, Math.trunc(input.limit ?? 20)));
  return { page, limit };
}

export function buildPage<T>(items: T[], total: number, page: OffsetPage): PaginatedResult<T> {
  const totalPages = Math.max(1, Math.ceil(total / page.limit));
  return { items, total, page: page.page, limit: page.limit, totalPages, hasNext: page.page < totalPages };
}

/* --------------------------------------------------------- ID normalising */

/** Adds an `id` mirror of `_id` to a single document read from the database. */
export function normalizeId<T extends { _id: unknown }>(doc: T | null | undefined): T & { id: string } | null {
  if (doc == null) return null;
  const id = typeof doc._id === "string" ? doc._id : String(doc._id);
  return { ...(doc as T), id };
}

/** Adds an `id` mirror of `_id` to every document in a result set. */
export function normalizeIds<T extends { _id: unknown }>(docs: T[]): Array<T & { id: string }> {
  return docs.map((doc) => {
    const id = typeof doc._id === "string" ? doc._id : String(doc._id);
    return { ...doc, id };
  });
}

/* -------------------------------------------------------------- diffing */

/** Field names whose values must never reach a log or an audit record. */
const SENSITIVE_FIELDS = ["password", "passwordhash", "token", "tokenhash", "secret", "apikey", "rawtext", "parsedtext"];

function isSensitive(field: string): boolean {
  const normalized = field.toLowerCase();
  return SENSITIVE_FIELDS.some((needle) => normalized.includes(needle));
}

/**
 * Computes a field-level before/after diff for the audit trail.
 * Sensitive values are replaced with a marker.
 */
export function diffRecords(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Record<string, { from: unknown; to: unknown }> {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [key, next] of Object.entries(after)) {
    if (next === undefined) continue;
    const previous = before[key];
    const serialise = (value: unknown) => (value instanceof Date ? value.toISOString() : value);
    if (JSON.stringify(serialise(previous)) === JSON.stringify(serialise(next))) continue;
    changes[key] = isSensitive(key)
      ? { from: "[redacted]", to: "[redacted]" }
      : { from: serialise(previous) ?? null, to: serialise(next) ?? null };
  }
  return changes;
}
