import { getCollection } from "@/db/connection";
import {
  liveFilter,
  newId,
  normalizeId,
  normalizeIds,
  withVersionBump,
  type WriteOptions,
} from "@/db/repositories/base.repository";
import { COLLECTIONS, type Application, type Job, type NewJob, type NewApplication } from "@/db/schema";
import type { ApplicationStatus, JobStatus } from "@/constants";

const jobsColl = getCollection<Job>(COLLECTIONS.jobs);
const applicationsColl = getCollection<Application>(COLLECTIONS.applications);
const usersColl = getCollection<{ _id: string; id: string; name: string; email: string; createdAt: Date }>(COLLECTIONS.users);

export interface JobFilters {
  status?: JobStatus;
  companyId?: string;
  createdBy?: string;
  search?: string;
  page?: number;
  limit?: number;
}

function esc(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const jobRepository = {
  async create(payload: NewJob, options: WriteOptions = {}): Promise<Job> {
    const id = newId();
    const now = new Date();
    const doc: Job = {
      _id: id,
      id,
      companyId: payload.companyId ?? null,
      createdBy: payload.createdBy!,
      title: payload.title,
      description: payload.description,
      requiredSkills: payload.requiredSkills ?? [],
      niceToHaveSkills: payload.niceToHaveSkills ?? [],
      experienceRequired: payload.experienceRequired ?? 0,
      educationLevel: payload.educationLevel ?? null,
      employmentType: payload.employmentType ?? "FULL_TIME",
      workMode: payload.workMode ?? "REMOTE",
      salaryMin: payload.salaryMin ?? null,
      salaryMax: payload.salaryMax ?? null,
      currency: payload.currency ?? "USD",
      status: payload.status ?? "PUBLISHED",
      createdAt: now,
      updatedAt: now,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
    };
    await jobsColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async update(id: string, payload: Partial<NewJob>): Promise<Job | null> {
    const { value } = await jobsColl.findOneAndUpdate(
      liveFilter<Job>({ _id: id }),
      { $set: { ...withVersionBump(payload), updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(value);
  },

  /** Soft delete - the posting disappears from every board but is recoverable. */
  async remove(id: string, actorId?: string | null): Promise<void> {
    await jobsColl.updateOne(
      liveFilter<Job>({ _id: id }),
      {
        $set: { ...withVersionBump({ isDeleted: true, deletedAt: new Date(), status: "CLOSED" }, actorId), updatedAt: new Date() },
        $inc: { version: 1 },
      },
    );
  },

  async restore(id: string, actorId?: string | null): Promise<Job | null> {
    const { value } = await jobsColl.findOneAndUpdate(
      { _id: id, isDeleted: true },
      {
        $set: { ...withVersionBump({ isDeleted: false, deletedAt: null }, actorId), updatedAt: new Date() },
        $inc: { version: 1 },
      },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(value);
  },

  async findById(id: string): Promise<Job | null> {
    const doc = await jobsColl.findOne(liveFilter<Job>({ _id: id }));
    return normalizeId(doc);
  },

  async list(filters: JobFilters): Promise<{ items: Job[]; total: number }> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const filter: Record<string, unknown> = { isDeleted: false };
    if (filters.status) filter.status = filters.status;
    if (filters.companyId) filter.companyId = filters.companyId;
    if (filters.createdBy) filter.createdBy = filters.createdBy;
    if (filters.search) {
      const re = new RegExp(esc(filters.search), "i");
      filter.$or = [{ title: re }, { description: re }];
    }
    const [items, total] = await Promise.all([
      jobsColl.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
      jobsColl.countDocuments(filter),
    ]);
    return { items: normalizeIds(items), total };
  },

  async countAll(): Promise<number> {
    return jobsColl.countDocuments({ isDeleted: false });
  },
};

export interface ApplicationWithContext {
  application: Application;
  job: Job;
}

export const applicationRepository = {
  async create(payload: NewApplication, options: WriteOptions = {}): Promise<Application> {
    const id = newId();
    const now = new Date();
    const doc: Application = {
      _id: id,
      id,
      jobId: payload.jobId,
      candidateId: payload.candidateId,
      resumeId: payload.resumeId ?? null,
      analysisId: payload.analysisId ?? null,
      status: payload.status ?? "APPLIED",
      matchScore: payload.matchScore ?? 0,
      notes: payload.notes ?? null,
      createdBy: payload.createdBy ?? null,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await applicationsColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async findById(id: string): Promise<Application | null> {
    const doc = await applicationsColl.findOne({ _id: id });
    return normalizeId(doc);
  },

  async findByJobAndCandidate(jobId: string, candidateId: string): Promise<Application | null> {
    const doc = await applicationsColl.findOne({ jobId, candidateId });
    return normalizeId(doc);
  },

  async updateStatus(id: string, status: ApplicationStatus, notes?: string): Promise<Application | null> {
    const { value } = await applicationsColl.findOneAndUpdate(
      { _id: id },
      { $set: { status, notes: notes ?? null, updatedAt: new Date() } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(value);
  },

  async listForCandidate(candidateId: string): Promise<ApplicationWithContext[]> {
    const rows = await applicationsColl
      .aggregate<Application & { jobDoc?: Job[] }>([
        { $match: { candidateId } },
        { $sort: { createdAt: -1 } },
        { $lookup: { from: COLLECTIONS.jobs, localField: "jobId", foreignField: "_id", as: "jobDoc" } },
      ])
      .toArray();
    return rows
      .map((row) => {
        const application = normalizeId(row);
        const job = row.jobDoc?.[0] ? normalizeId(row.jobDoc[0]) : null;
        if (!application || !job) return null;
        return { application, job };
      })
      .filter((row): row is ApplicationWithContext => row !== null);
  },

  async listForJobs(jobIds: string[]) {
    if (jobIds.length === 0) return [];
    const rows = await applicationsColl
      .aggregate<
        (Application & { jobDoc?: Job[]; candidateDoc?: { _id: string; name: string; email: string; createdAt: Date }[] }) & {
          _id: string;
          id?: string;
        }
      >([
        { $match: { jobId: { $in: jobIds } } },
        { $sort: { matchScore: -1 } },
        { $lookup: { from: COLLECTIONS.jobs, localField: "jobId", foreignField: "_id", as: "jobDoc" } },
        { $lookup: { from: COLLECTIONS.users, localField: "candidateId", foreignField: "_id", as: "candidateDoc" } },
      ])
      .toArray();
    return rows
      .map((row) => {
        const application = normalizeId(row);
        const job = row.jobDoc?.[0] ? normalizeId(row.jobDoc[0]) : null;
        const candidate = row.candidateDoc?.[0];
        if (!application || !job || !candidate) return null;
        return {
          application,
          job,
          candidate: {
            id: candidate._id,
            name: candidate.name,
            email: candidate.email,
            createdAt: candidate.createdAt,
          },
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);
  },

  async statusCounts(jobIds?: string[]): Promise<Record<string, number>> {
    const match: Record<string, unknown> = {};
    if (jobIds && jobIds.length) match.jobId = { $in: jobIds };
    const rows = await applicationsColl
      .aggregate<{ _id: string; value: number }>([{ $match: match }, { $group: { _id: "$status", value: { $sum: 1 } } }])
      .toArray();
    return Object.fromEntries(rows.map((row) => [row._id, Number(row.value)]));
  },

  async countAll(): Promise<number> {
    return applicationsColl.countDocuments({});
  },

  async countForJob(jobId: string): Promise<number> {
    return applicationsColl.countDocuments({ jobId });
  },
};
