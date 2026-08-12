import { getCollection } from "@/db/connection";
import {
  assertVersion,
  cleanUndefined,
  diffRecords,
  isDuplicateKey,
  liveFilter,
  newId,
  normalizeId,
  normalizeIds,
  withVersionBump,
  type WriteOptions,
} from "@/db/repositories/base.repository";
import { ConflictError } from "@/lib/errors";
import { COLLECTIONS, type CandidateProfile, type Company, type NewUser, type User } from "@/db/schema";
import type { UserRole } from "@/constants";

const usersColl = getCollection<User>(COLLECTIONS.users);
const profilesColl = getCollection<CandidateProfile>(COLLECTIONS.candidateProfiles);
const companiesColl = getCollection<Company>(COLLECTIONS.companies);

export interface UserListFilters {
  role?: UserRole;
  search?: string;
  page?: number;
  limit?: number;
}

function toUser(doc: User | null | undefined): User | null {
  return normalizeId(doc);
}

export const userRepository = {
  /** Live lookup by email. Soft-deleted accounts are excluded. */
  async findByEmail(email: string): Promise<User | null> {
    const doc = await usersColl.findOne({ email: email.toLowerCase(), isDeleted: false });
    return toUser(doc);
  },

  async findById(id: string): Promise<User | null> {
    const doc = await usersColl.findOne({ _id: id, isDeleted: false });
    return toUser(doc);
  },

  /** Includes soft-deleted rows - for restore and administrative recovery only. */
  async findByIdIncludingDeleted(id: string): Promise<User | null> {
    const doc = await usersColl.findOne({ _id: id });
    return toUser(doc);
  },

  async create(payload: NewUser, options: WriteOptions = {}): Promise<User> {
    const id = newId();
    const now = new Date();
    const doc: User = {
      _id: id,
      id,
      companyId: payload.companyId ?? null,
      name: payload.name!,
      email: payload.email!.toLowerCase(),
      passwordHash: payload.passwordHash!,
      role: payload.role ?? "CANDIDATE",
      avatarUrl: payload.avatarUrl ?? null,
      phone: payload.phone ?? null,
      isVerified: payload.isVerified ?? false,
      isActive: payload.isActive ?? true,
      status: payload.status ?? "ACTIVE",
      mustChangePassword: payload.mustChangePassword ?? false,
      passwordChangedAt: payload.passwordChangedAt ?? null,
      lastLoginAt: null,
      createdBy: payload.createdBy ?? null,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await usersColl.insertOne(doc, options.session ? { session: options.session } : undefined);
      return doc;
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictError("An account with this email already exists.");
      }
      throw error;
    }
  },

  async update(
    id: string,
    payload: Partial<NewUser>,
    options: { expectedVersion?: number; actorId?: string | null } & WriteOptions = {},
  ): Promise<{ user: User | null; changes: Record<string, { from: unknown; to: unknown }> }> {
    const current = await this.findById(id);
    if (!current) return { user: null, changes: {} };
    assertVersion(current.version, options.expectedVersion, "account");

    const changes = diffRecords(current as unknown as Record<string, unknown>, payload as Record<string, unknown>);
    const set = withVersionBump(payload as unknown as Record<string, unknown>, options.actorId);

    const { value } = await usersColl.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $set: set, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true, ...(options.session ? { session: options.session } : {}) },
    );
    return { user: toUser(value), changes };
  },

  /** Soft delete: the row is retained and recoverable, never destroyed. */
  async softDelete(id: string, actorId?: string | null): Promise<User | null> {
    const patch = withVersionBump({ isDeleted: true, deletedAt: new Date(), isActive: false, status: "INACTIVE", updatedAt: new Date() }, actorId);
    const { value } = await usersColl.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { $set: patch, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return toUser(value);
  },

  async restore(id: string, actorId?: string | null): Promise<User | null> {
    const target = await this.findByIdIncludingDeleted(id);
    if (!target) return null;
    const liveHolder = await this.findByEmail(target.email);
    if (liveHolder) {
      throw new ConflictError(
        `Cannot restore this account: ${target.email} is now used by an active account. Remove or rename that account first.`,
      );
    }
    const patch = withVersionBump({ isDeleted: false, deletedAt: null, isActive: true, status: "ACTIVE", updatedAt: new Date() }, actorId);
    const { value } = await usersColl.findOneAndUpdate(
      { _id: id, isDeleted: true },
      { $set: patch, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return toUser(value);
  },

  /** Lists soft-deleted accounts so an administrator can restore them. */
  async listDeleted(limit = 50): Promise<User[]> {
    const docs = await usersColl.find({ isDeleted: true }).sort({ deletedAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async touchLogin(id: string): Promise<void> {
    await usersColl.updateOne({ _id: id }, { $set: { lastLoginAt: new Date() } });
  },

  /** Irreversible erasure reserved for data-subject requests. */
  async purge(id: string): Promise<void> {
    await usersColl.deleteOne({ _id: id });
  },

  async list(filters: UserListFilters): Promise<{ items: User[]; total: number }> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const filter: Record<string, unknown> = { isDeleted: false };
    if (filters.role) filter.role = filters.role;
    if (filters.search) {
      const term = filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ name: new RegExp(term, "i") }, { email: new RegExp(term, "i") }];
    }

    const [items, total] = await Promise.all([
      usersColl.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
      usersColl.countDocuments(filter),
    ]);
    return { items: normalizeIds(items), total };
  },

  async countByRole(): Promise<Record<string, number>> {
    const rows = await usersColl
      .aggregate<{ _id: string; value: number }>([
        { $match: { isDeleted: false } },
        { $group: { _id: "$role", value: { $sum: 1 } } },
      ])
      .toArray();
    return Object.fromEntries(rows.map((row) => [row._id, Number(row.value)]));
  },

  async signupTrend(days = 14): Promise<{ date: string; value: number }[]> {
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await usersColl
      .aggregate<{ _id: string; value: number }>([
        { $match: { isDeleted: false, createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, value: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ])
      .toArray();
    const counts = new Map(rows.map((row) => [row._id, Number(row.value)]));
    const result: { date: string; value: number }[] = [];
    for (let offset = 0; offset < days; offset += 1) {
      const date = new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
      result.unshift({ date, value: counts.get(date) ?? 0 });
    }
    return result;
  },

  async findProfile(userId: string): Promise<CandidateProfile | null> {
    const doc = await profilesColl.findOne({ userId });
    return normalizeId(doc);
  },

  async upsertProfile(
    userId: string,
    payload: Partial<Omit<CandidateProfile, "_id" | "id" | "userId" | "createdAt" | "updatedAt">>,
    options: WriteOptions = {},
  ): Promise<CandidateProfile> {
    const existing = await this.findProfile(userId);
    if (!existing) {
      const id = newId();
      const now = new Date();
      const doc: CandidateProfile = {
        _id: id,
        id,
        userId,
        professionalTitle: payload.professionalTitle ?? null,
        summary: payload.summary ?? null,
        skills: payload.skills ?? [],
        experienceYears: payload.experienceYears ?? 0,
        education: payload.education ?? [],
        certifications: payload.certifications ?? [],
        projects: payload.projects ?? [],
        portfolioUrl: payload.portfolioUrl ?? null,
        githubUrl: payload.githubUrl ?? null,
        linkedinUrl: payload.linkedinUrl ?? null,
        leetcodeUrl: payload.leetcodeUrl ?? null,
        openToWork: payload.openToWork ?? true,
        createdBy: payload.createdBy ?? null,
        updatedBy: null,
        isDeleted: false,
        deletedAt: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await profilesColl.insertOne(doc, options.session ? { session: options.session } : undefined);
        return doc;
      } catch (error) {
        if (isDuplicateKey(error)) {
          const existingProfile = await this.findProfile(userId);
          if (existingProfile) return existingProfile;
        }
        throw error;
      }
    }
    const result = await profilesColl.findOneAndUpdate(
      { userId },
      { $set: { ...cleanUndefined(payload), updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after", includeResultMetadata: true, ...(options.session ? { session: options.session } : {}) },
    );
    return normalizeId(result.value)!;
  },

  async listProfiles(limit = 100): Promise<CandidateProfile[]> {
    const docs = await profilesColl.find({}).sort({ updatedAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async ensureCompany(name: string, slug: string, options: WriteOptions = {}): Promise<string> {
    const existing = await companiesColl.findOne({ slug, isDeleted: false } as Parameters<typeof companiesColl.findOne>[0]);
    if (existing) return existing.id ?? existing._id;

    const id = newId();
    const now = new Date();
    const doc: Company = {
      _id: id,
      id,
      name,
      slug,
      logoUrl: null,
      website: null,
      industry: null,
      employees: null,
      createdBy: null,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await companiesColl.insertOne(doc, options.session ? { session: options.session } : undefined);
      return id;
    } catch (error) {
      if (isDuplicateKey(error)) {
        const found = await companiesColl.findOne({ slug });
        if (found) return found.id ?? found._id;
      }
      throw error;
    }
  },

  async listCompanies() {
    const docs = await companiesColl.find({}).sort({ createdAt: -1 }).toArray();
    return normalizeIds(docs);
  },
};
