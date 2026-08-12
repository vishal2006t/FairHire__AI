import type { Model, PipelineStage, ProjectionType, QueryFilter, QueryOptions, Types } from "mongoose";
import { ConflictError } from "@/lib/errors";

/**
 * Shared query primitives for every Mongo repository.
 * Keeps pagination, projection and concurrency behaviour identical across
 * collections instead of being restated (and forgotten) per repository.
 */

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

/**
 * Offset pagination with a bounded page size.
 * `projection` is encouraged: never fetch fields the caller will not read.
 */
export async function paginate<T>(
  model: Model<T>,
  filter: QueryFilter<T>,
  page: Partial<OffsetPage>,
  options: { sort?: Record<string, 1 | -1>; projection?: ProjectionType<T>; queryOptions?: QueryOptions } = {},
): Promise<PaginatedResult<T>> {
  const { page: current, limit } = normalizePage(page);
  const [items, total] = await Promise.all([
    model
      .find(filter, options.projection, options.queryOptions)
      .sort(options.sort ?? { createdAt: -1 })
      .skip((current - 1) * limit)
      .limit(limit)
      .lean<T[]>()
      .exec(),
    model.countDocuments(filter).exec(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { items, total, page: current, limit, totalPages, hasNext: current < totalPages };
}

export interface CursorResult<T> {
  items: T[];
  nextCursor: string | null;
  hasNext: boolean;
}

/**
 * Keyset (cursor) pagination on `_id`.
 *
 * `skip` degrades linearly - MongoDB still walks every skipped document - and
 * concurrent inserts shift the window, causing records to be repeated or missed.
 * Seeking on the monotonically increasing `_id` makes page 10,000 as cheap as
 * page 1. Required by the standard for large datasets.
 */
export async function cursorPaginate<T>(
  model: Model<T>,
  filter: QueryFilter<T>,
  options: { limit?: number; cursor?: string | null; projection?: ProjectionType<T> } = {},
): Promise<CursorResult<T>> {
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const scoped: QueryFilter<T> = options.cursor
    ? ({ ...filter, _id: { $lt: options.cursor } } as QueryFilter<T>)
    : filter;

  // Over-fetch by one to detect a further page without a second count query.
  const rows = await model
    .find(scoped, options.projection)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean<(T & { _id: Types.ObjectId })[]>()
    .exec();

  const hasNext = rows.length > limit;
  const items = hasNext ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return { items: items as T[], hasNext, nextCursor: hasNext && last ? String(last._id) : null };
}

/**
 * Optimistic concurrency guard.
 * Throws 409 when the document changed since the caller read it, so a stale
 * write cannot silently overwrite newer data (the lost-update problem).
 */
export function assertVersion(current: number, expected: number | undefined, label = "record"): void {
  if (expected !== undefined && current !== expected) {
    throw new ConflictError(
      `This ${label} was modified by someone else (expected version ${expected}, found ${current}). Reload and try again.`,
    );
  }
}

/** Field names whose values must never reach a log or an audit record. */
const SENSITIVE = ["password", "token", "secret", "apikey", "rawtext", "parsedtext"];

/** Field-level diff for the audit trail, with secret values masked. */
export function diffDocuments(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Record<string, { from: unknown; to: unknown }> {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const normalise = (value: unknown) => (value instanceof Date ? value.toISOString() : value);
  for (const [key, next] of Object.entries(after)) {
    if (next === undefined) continue;
    if (JSON.stringify(normalise(before[key])) === JSON.stringify(normalise(next))) continue;
    changes[key] = SENSITIVE.some((needle) => key.toLowerCase().includes(needle))
      ? { from: "[redacted]", to: "[redacted]" }
      : { from: normalise(before[key]) ?? null, to: normalise(next) ?? null };
  }
  return changes;
}

/** Facet pipeline returning a page and its total in a single round trip. */
export function facetPage(match: PipelineStage.Match["$match"], page: OffsetPage, sort: Record<string, 1 | -1>): PipelineStage[] {
  return [
    { $match: match },
    {
      $facet: {
        items: [{ $sort: sort }, { $skip: (page.page - 1) * page.limit }, { $limit: page.limit }],
        meta: [{ $count: "total" }],
      },
    },
  ];
}
