import type { ClientSession, QueryFilter, Types } from "mongoose";
import { Application, Job, type ApplicationDocument, type JobDocument } from "@/db/mongo/models/recruitment.model";
import { paginate, type PaginatedResult } from "@/db/mongo/repositories/base.repository";

export interface JobFilters {
  status?: JobDocument["status"];
  companyId?: string | Types.ObjectId;
  createdByUser?: string | Types.ObjectId;
  search?: string;
  page?: number;
  limit?: number;
}

/** JOB REPOSITORY */
export const mongoJobRepository = {
  async create(payload: Partial<JobDocument>, session?: ClientSession): Promise<JobDocument> {
    const [created] = await Job.create([payload], { session, ordered: true });
    return created!.toObject() as JobDocument;
  },

  async findById(id: string | Types.ObjectId): Promise<JobDocument | null> {
    return Job.findById(id).lean<JobDocument>().exec();
  },

  async update(id: string | Types.ObjectId, payload: Partial<JobDocument>): Promise<JobDocument | null> {
    return Job.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true }).lean<JobDocument>().exec();
  },

  async softDelete(id: string | Types.ObjectId, actorId?: string | Types.ObjectId | null): Promise<void> {
    await Job.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date(), status: "CLOSED", updatedBy: actorId ?? null } }).exec();
  },

  async list(filters: JobFilters): Promise<PaginatedResult<JobDocument>> {
    const query: QueryFilter<JobDocument> = {};
    if (filters.status) query.status = filters.status;
    if (filters.companyId) query.companyId = filters.companyId;
    if (filters.createdByUser) query.createdByUser = filters.createdByUser;
    if (filters.search) {
      const term = new RegExp(filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      Object.assign(query, { $or: [{ title: term }, { description: term }] });
    }
    return paginate(Job, query, filters);
  },

  async countAll(): Promise<number> {
    return Job.countDocuments({}).exec();
  },
};

/** APPLICATION REPOSITORY */
export const mongoApplicationRepository = {
  async create(payload: Partial<ApplicationDocument>, session?: ClientSession): Promise<ApplicationDocument> {
    const [created] = await Application.create([payload], { session, ordered: true });
    return created!.toObject() as ApplicationDocument;
  },

  async findById(id: string | Types.ObjectId): Promise<ApplicationDocument | null> {
    return Application.findById(id).lean<ApplicationDocument>().exec();
  },

  async findByJobAndCandidate(jobId: string | Types.ObjectId, candidateId: string | Types.ObjectId): Promise<ApplicationDocument | null> {
    return Application.findOne({ jobId, candidateId: String(candidateId) }).lean<ApplicationDocument>().exec();
  },

  async updateStatus(id: string | Types.ObjectId, status: ApplicationDocument["status"], notes?: string): Promise<ApplicationDocument | null> {
    return Application.findByIdAndUpdate(id, { $set: { status, notes: notes ?? null } }, { new: true, runValidators: true })
      .lean<ApplicationDocument>()
      .exec();
  },

  /** Candidate's applications with the job joined in one round trip. */
  async listForCandidate(candidateId: string | Types.ObjectId) {
    return Application.find({ candidateId: String(candidateId) })
      .sort({ createdAt: -1 })
      .populate({ path: "jobId", select: "title workMode employmentType status" })
      .lean()
      .exec();
  },

  async statusCounts(jobIds?: (string | Types.ObjectId)[]): Promise<Record<string, number>> {
    const match: Record<string, unknown> = { isDeleted: false };
    if (jobIds?.length) match.jobId = { $in: jobIds };
    const rows = await Application.aggregate<{ _id: string; value: number }>([
      { $match: match },
      { $group: { _id: "$status", value: { $sum: 1 } } },
    ]).exec();
    return Object.fromEntries(rows.map((row) => [row._id, row.value]));
  },

  async countForJob(jobId: string | Types.ObjectId): Promise<number> {
    return Application.countDocuments({ jobId }).exec();
  },

  async countAll(): Promise<number> {
    return Application.countDocuments({}).exec();
  },
};
