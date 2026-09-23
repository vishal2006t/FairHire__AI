import type { ClientSession, Types } from "mongoose";
import { Company, type CompanyDocument } from "@/db/mongo/models/company.model";
import { HrProfile } from "@/db/mongo/models/user.model";
import { Job } from "@/db/mongo/models/recruitment.model";
import { User } from "@/db/mongo/models/user.model";

export interface CompanyWithStats extends CompanyDocument {
  hrCount: number;
  jobCount: number;
}

/** COMPANY REPOSITORY - tenant directory. */
export const mongoCompanyRepository = {
  async create(payload: Partial<CompanyDocument>, session?: ClientSession): Promise<CompanyDocument> {
    const [created] = await Company.create([payload], { session, ordered: true });
    return created!.toObject() as CompanyDocument;
  },

  async findById(id: string | Types.ObjectId): Promise<CompanyDocument | null> {
    return Company.findById(id).lean<CompanyDocument>().exec();
  },

  async findBySlug(slug: string): Promise<CompanyDocument | null> {
    return Company.findOne({ slug }).lean<CompanyDocument>().exec();
  },

  async update(id: string | Types.ObjectId, payload: Partial<CompanyDocument>): Promise<CompanyDocument | null> {
    return Company.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true }).lean<CompanyDocument>().exec();
  },

  async softDelete(id: string | Types.ObjectId, actorId?: string | Types.ObjectId | null): Promise<void> {
    await Company.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date(), updatedBy: actorId ?? null } }).exec();
  },

  /**
   * Directory with live tenant statistics.
   * A single aggregation with `$lookup` replaces the N+1 query pattern of
   * counting HR and jobs per company in application code.
   */
  async listWithStats(search?: string): Promise<CompanyWithStats[]> {
    const match: Record<string, unknown> = { isDeleted: false };
    if (search) match.name = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

    return Company.aggregate<CompanyWithStats>([
      { $match: match },
      {
        $lookup: {
          from: HrProfile.collection.name,
          let: { companyId: "$_id" },
          pipeline: [{ $match: { $expr: { $eq: ["$companyId", "$$companyId"] }, isDeleted: false } }, { $count: "n" }],
          as: "hr",
        },
      },
      {
        $lookup: {
          from: Job.collection.name,
          let: { companyId: "$_id" },
          pipeline: [{ $match: { $expr: { $eq: ["$companyId", "$$companyId"] }, isDeleted: false } }, { $count: "n" }],
          as: "jobs",
        },
      },
      {
        $addFields: {
          hrCount: { $ifNull: [{ $first: "$hr.n" }, 0] },
          jobCount: { $ifNull: [{ $first: "$jobs.n" }, 0] },
        },
      },
      { $project: { hr: 0, jobs: 0 } },
      { $sort: { createdAt: -1 } },
    ]).exec();
  },

  /** Members still attached - checked before allowing a tenant deletion. */
  async memberCount(companyId: string | Types.ObjectId): Promise<number> {
    return User.countDocuments({ companyId }).exec();
  },

  async countAll(): Promise<number> {
    return Company.countDocuments({}).exec();
  },
};
