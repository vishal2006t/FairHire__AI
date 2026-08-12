import { getCollection } from "@/db/connection";
import {
  isDuplicateKey,
  liveFilter,
  newId,
  normalizeId,
  normalizeIds,
  withVersionBump,
} from "@/db/repositories/base.repository";
import { COLLECTIONS, type Company, type NewCompany } from "@/db/schema";

const companiesColl = getCollection<Company>(COLLECTIONS.companies);
const hrProfilesColl = getCollection<{ companyId: string | null; isDeleted: boolean }>(COLLECTIONS.hrProfiles);
const jobsColl = getCollection<{ companyId: string | null; isDeleted: boolean }>(COLLECTIONS.jobs);
const usersColl = getCollection<{ companyId: string | null; isDeleted: boolean }>(COLLECTIONS.users);

export interface CompanyWithStats extends Company {
  hrCount: number;
  jobCount: number;
}

export const companyRepository = {
  async create(payload: NewCompany): Promise<Company> {
    const id = newId();
    const now = new Date();
    const doc: Company = {
      _id: id,
      id,
      name: payload.name,
      slug: payload.slug,
      logoUrl: payload.logoUrl ?? null,
      website: payload.website ?? null,
      industry: payload.industry ?? null,
      employees: payload.employees ?? null,
      createdBy: payload.createdBy ?? null,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await companiesColl.insertOne(doc);
      return doc;
    } catch (error) {
      if (isDuplicateKey(error)) throw new Error("A company with this slug already exists.");
      throw error;
    }
  },

  async update(id: string, payload: Partial<NewCompany>): Promise<Company | null> {
    const result = await companiesColl.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $set: { ...withVersionBump(payload), updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(result.value);
  },

  /** Soft delete - tenant history is retained for reporting and restore. */
  async remove(id: string, actorId?: string | null): Promise<void> {
    await companiesColl.updateOne(
      { _id: id, isDeleted: false } as Parameters<typeof companiesColl.updateOne>[0],
      {
        $set: { ...withVersionBump({ isDeleted: true, deletedAt: new Date() }, actorId), updatedAt: new Date() },
        $inc: { version: 1 },
      },
    );
  },

  async restore(id: string, actorId?: string | null): Promise<Company | null> {
    const result = await companiesColl.findOneAndUpdate(
      { _id: id, isDeleted: true },
      {
        $set: { ...withVersionBump({ isDeleted: false, deletedAt: null }, actorId), updatedAt: new Date() },
        $inc: { version: 1 },
      },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(result.value);
  },

  async findById(id: string): Promise<Company | null> {
    const doc = await companiesColl.findOne({ _id: id, isDeleted: false } as Parameters<typeof companiesColl.findOne>[0]);
    return normalizeId(doc);
  },

  async findBySlug(slug: string): Promise<Company | null> {
    const doc = await companiesColl.findOne({ slug, isDeleted: false } as Parameters<typeof companiesColl.findOne>[0]);
    return normalizeId(doc);
  },

  /** Directory with live tenant statistics for the CEO console. */
  async listWithStats(search?: string): Promise<CompanyWithStats[]> {
    const filter: Record<string, unknown> = { isDeleted: false };
    if (search) {
      filter.name = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }
    const rows = await companiesColl
      .aggregate<Company & { hrCount: number; jobCount: number }>([
        { $match: filter },
        { $sort: { createdAt: -1 } },
        {
          $lookup: {
            from: COLLECTIONS.hrProfiles,
            let: { cId: "$_id" },
            pipeline: [
              { $match: { $expr: { $and: [{ $eq: ["$companyId", "$$cId"] }, { $eq: ["$isDeleted", false] }] } } },
              { $count: "n" },
            ],
            as: "hrs",
          },
        },
        {
          $lookup: {
            from: COLLECTIONS.jobs,
            let: { cId: "$_id" },
            pipeline: [
              { $match: { $expr: { $and: [{ $eq: ["$companyId", "$$cId"] }, { $eq: ["$isDeleted", false] }] } } },
              { $count: "n" },
            ],
            as: "jobs",
          },
        },
        { $addFields: { hrCount: { $ifNull: [{ $arrayElemAt: ["$hrs.n", 0] }, 0] }, jobCount: { $ifNull: [{ $arrayElemAt: ["$jobs.n", 0] }, 0] } } },
        { $project: { hrs: 0, jobs: 0 } },
      ])
      .toArray();

    return rows.map((row) => normalizeId(row) as Company & { id: string; hrCount: number; jobCount: number });
  },

  async countAll(): Promise<number> {
    return companiesColl.countDocuments({ isDeleted: false });
  },

  /** Members attached to a tenant, used before deletion to warn the CEO. */
  async memberCount(companyId: string): Promise<number> {
    return usersColl.countDocuments({ companyId, isDeleted: false });
  },
};
