import { getCollection } from "@/db/connection";
import {
  liveFilter,
  newId,
  normalizeId,
  normalizeIds,
  withVersionBump,
  type WriteOptions,
} from "@/db/repositories/base.repository";
import { COLLECTIONS, type ChartHistory, type NewChartHistory } from "@/db/schema";

const chartHistoryColl = getCollection<ChartHistory>(COLLECTIONS.chartHistory);

export interface ChartHistoryListOptions {
  dashboard?: "CANDIDATE" | "HR" | "SUPER_ADMIN" | "GENERAL";
  search?: string;
  chartType?: string;
  page?: number;
  limit?: number;
}

function esc(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const chartHistoryRepository = {
  async create(payload: NewChartHistory, options: WriteOptions = {}): Promise<ChartHistory> {
    const id = newId();
    const now = new Date();
    const doc: ChartHistory = {
      _id: id,
      id,
      userId: payload.userId,
      role: payload.role,
      title: payload.title,
      description: payload.description ?? null,
      chartType: payload.chartType,
      dashboard: payload.dashboard ?? "GENERAL",
      dateRange: payload.dateRange ?? "14d",
      filters: payload.filters ?? null,
      chartConfig: payload.chartConfig ?? null,
      dataSnapshot: payload.dataSnapshot ?? null,
      createdBy: payload.userId,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    await chartHistoryColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async findById(id: string): Promise<ChartHistory | null> {
    const doc = await chartHistoryColl.findOne(liveFilter<ChartHistory>({ _id: id }));
    return normalizeId(doc);
  },

  async listByUser(
    userId: string,
    options: ChartHistoryListOptions = {},
  ): Promise<{ items: ChartHistory[]; total: number }> {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 25));

    const filter: Record<string, unknown> = {
      userId,
      isDeleted: false,
    };

    if (options.dashboard) {
      filter.dashboard = options.dashboard;
    }

    if (options.chartType) {
      filter.chartType = options.chartType;
    }

    if (options.search) {
      const re = new RegExp(esc(options.search), "i");
      filter.$or = [{ title: re }, { chartType: re }, { dashboard: re }];
    }

    const [items, total] = await Promise.all([
      chartHistoryColl
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      chartHistoryColl.countDocuments(filter),
    ]);

    return { items: normalizeIds(items), total };
  },

  /** IDOR-Safe soft delete: ensures the document belongs to the requesting user */
  async delete(id: string, userId: string): Promise<boolean> {
    const result = await chartHistoryColl.updateOne(
      { _id: id, userId, isDeleted: false },
      {
        $set: {
          ...withVersionBump({ isDeleted: true, deletedAt: new Date() }, userId),
          updatedAt: new Date(),
        },
        $inc: { version: 1 },
      },
    );
    return result.modifiedCount > 0;
  },

  async countByUser(userId: string): Promise<number> {
    return chartHistoryColl.countDocuments({ userId, isDeleted: false });
  },
};
