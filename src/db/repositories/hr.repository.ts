import type { Document } from "mongodb";
import { getCollection } from "@/db/connection";
import {
  newId,
  normalizeId,
  normalizeIds,
  withVersionBump,
  type WriteOptions,
} from "@/db/repositories/base.repository";
import { COLLECTIONS, type HrProfile, type NewHrProfile, type Company, type User } from "@/db/schema";

const hrProfilesColl = getCollection<HrProfile>(COLLECTIONS.hrProfiles);
const usersColl = getCollection<User & { role: string; status: string }>(COLLECTIONS.users);
const companiesColl = getCollection<Company>(COLLECTIONS.companies);
const jobsColl = getCollection<{ companyId: string | null; isDeleted: boolean; createdAt: Date }>(COLLECTIONS.jobs);
const interviewsColl = getCollection<{ createdAt: Date }>(COLLECTIONS.interviews);
const resumesColl = getCollection<{ createdAt: Date }>(COLLECTIONS.resumes);

export interface HrRecord {
  user: User;
  profile: HrProfile;
  companyName: string | null;
}

export interface HrListFilters {
  search?: string;
  department?: string;
  status?: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  page?: number;
  limit?: number;
}

function esc(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toHrRecord(row: HrProfile & { u?: User[]; c?: Company[] }): HrRecord | null {
  const profile = normalizeId(row);
  if (!profile) return null;
  const user = row.u?.[0] ? normalizeId(row.u![0]) : null;
  if (!user) return null;
  return {
    user,
    profile,
    companyName: row.c?.[0]?.name ?? null,
  };
}

export const hrRepository = {
  /** Sequential, human readable employee id (HR-0001). */
  async nextEmployeeId(): Promise<string> {
    const total = await hrProfilesColl.countDocuments({});
    const base = Number(total) + 1;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const candidate = `HR-${String(base + attempt).padStart(4, "0")}`;
      const existing = await hrProfilesColl.findOne({ employeeId: candidate }, { projection: { _id: 1 } });
      if (!existing) return candidate;
    }
    return `HR-${Date.now().toString().slice(-6)}`;
  },

  async createProfile(payload: NewHrProfile, options: WriteOptions = {}): Promise<HrProfile> {
    const id = newId();
    const now = new Date();
    const doc: HrProfile = {
      _id: id,
      id,
      userId: payload.userId!,
      companyId: payload.companyId ?? null,
      employeeId: payload.employeeId!,
      department: payload.department!,
      designation: payload.designation!,
      branch: payload.branch ?? null,
      officeLocation: payload.officeLocation ?? null,
      joiningDate: payload.joiningDate ?? null,
      employmentType: payload.employmentType ?? "FULL_TIME",
      reportingManager: payload.reportingManager ?? null,
      permissions: payload.permissions ?? {
        manageJobs: true,
        viewCandidates: true,
        scheduleInterviews: true,
        shortlistCandidates: true,
        viewAnalytics: true,
      },
      profilePhotoUrl: payload.profilePhotoUrl ?? null,
      createdBy: payload.createdBy ?? null,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      invitedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await hrProfilesColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async updateProfile(userId: string, payload: Partial<NewHrProfile>): Promise<HrProfile | null> {
    const { value } = await hrProfilesColl.findOneAndUpdate(
      { userId },
      { $set: { ...withVersionBump(payload), updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(value);
  },

  async findByUserId(userId: string): Promise<HrRecord | null> {
    const profile = await hrProfilesColl.findOne({ userId });
    if (!profile) return null;
    const user = await usersColl.findOne({ _id: profile.userId, isDeleted: false });
    if (!user) return null;
    let companyName: string | null = null;
    if (profile.companyId) {
      const company = await companiesColl.findOne({ _id: profile.companyId, isDeleted: false });
      companyName = company?.name ?? null;
    }
    return {
      user: normalizeId(user)!,
      profile: normalizeId(profile)!,
      companyName,
    };
  },

  async list(filters: HrListFilters): Promise<{ items: HrRecord[]; total: number }> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));

    const match: Record<string, unknown> = { "u.role": "HR" };
    if (filters.status) match["u.status"] = filters.status;

    const ors: Record<string, unknown>[] = [];
    if (filters.search) {
      const re = new RegExp(esc(filters.search), "i");
      ors.push({ "u.name": re }, { "u.email": re }, { employeeId: re }, { designation: re });
    }
    if (filters.department) match.department = filters.department;

    const itemsPipeline: Document[] = [
      { $lookup: { from: COLLECTIONS.users, localField: "userId", foreignField: "_id", as: "u" } },
      { $unwind: { path: "$u", preserveNullAndEmptyArrays: false } },
      { $match: match },
      ...(ors.length ? [{ $match: { $or: ors } }] : []),
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: { from: COLLECTIONS.companies, localField: "companyId", foreignField: "_id", as: "c" } },
    ];

    const countPipeline: Document[] = [
      { $lookup: { from: COLLECTIONS.users, localField: "userId", foreignField: "_id", as: "u" } },
      { $unwind: { path: "$u", preserveNullAndEmptyArrays: false } },
      { $match: match },
      ...(ors.length ? [{ $match: { $or: ors } }] : []),
      { $count: "n" },
    ];

    const [rows, counts] = await Promise.all([
      hrProfilesColl.aggregate<HrProfile & { u?: User[]; c?: Company[] }>(itemsPipeline).toArray(),
      hrProfilesColl.aggregate<{ n: number }>(countPipeline).toArray(),
    ]);

    return {
      items: rows.map((row) => toHrRecord(row)!).filter(Boolean),
      total: Number(counts[0]?.n ?? 0),
    };
  },

  async statusCounts(): Promise<Record<string, number>> {
    const rows = await hrProfilesColl
      .aggregate<{ _id: string; value: number }>([
        { $lookup: { from: COLLECTIONS.users, localField: "userId", foreignField: "_id", as: "u" } },
        { $unwind: { path: "$u", preserveNullAndEmptyArrays: false } },
        { $group: { _id: "$u.status", value: { $sum: 1 } } },
      ])
      .toArray();
    return Object.fromEntries(rows.map((row) => [row._id, Number(row.value)]));
  },

  async departmentCounts(): Promise<{ department: string; value: number }[]> {
    const rows = await hrProfilesColl
      .aggregate<{ _id: string; value: number }>([{ $group: { _id: "$department", value: { $sum: 1 } } }, { $sort: { value: -1 } }])
      .toArray();
    return rows.map((row) => ({ department: row._id, value: Number(row.value) }));
  },

  async markInvited(userId: string): Promise<void> {
    await hrProfilesColl.updateOne({ userId }, { $set: { invitedAt: new Date(), updatedAt: new Date() } });
  },

  /** Monthly creation counts across the core entities, used by the CEO dashboard. */
  async monthlyStatistics(months = 6): Promise<{ month: string; hr: number; candidates: number; jobs: number; interviews: number; resumes: number }[]> {
    const monthKeys: string[] = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    const firstMonth = monthKeys[0];
    const range = { $gte: new Date(`${firstMonth}-01T00:00:00Z`) };

    const [hrRows, candidateRows, jobRows, interviewRows, resumeRows] = await Promise.all([
      usersColl.aggregate<{ _id: string; n: number }>([
        { $match: { role: "HR", createdAt: range } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } },
      ]).toArray(),
      usersColl.aggregate<{ _id: string; n: number }>([
        { $match: { role: "CANDIDATE", createdAt: range } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } },
      ]).toArray(),
      jobsColl.aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: range } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } },
      ]).toArray(),
      interviewsColl.aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: range } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } },
      ]).toArray(),
      resumesColl.aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: range } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } },
      ]).toArray(),
    ]);

    const toMap = (rows: { _id: string; n: number }[]) => new Map(rows.map((r) => [r._id, Number(r.n)]));
    const hrMap = toMap(hrRows);
    const candidateMap = toMap(candidateRows);
    const jobMap = toMap(jobRows);
    const interviewMap = toMap(interviewRows);
    const resumeMap = toMap(resumeRows);

    return monthKeys.map((month) => ({
      month,
      hr: hrMap.get(month) ?? 0,
      candidates: candidateMap.get(month) ?? 0,
      jobs: jobMap.get(month) ?? 0,
      interviews: interviewMap.get(month) ?? 0,
      resumes: resumeMap.get(month) ?? 0,
    }));
  },
};
