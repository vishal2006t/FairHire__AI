import type { ClientSession, Types } from "mongoose";
import { CandidateProfile, HrProfile, type CandidateProfileDocument, type HrProfileDocument } from "@/db/mongo/models/user.model";
import { paginate, type PaginatedResult } from "@/db/mongo/repositories/base.repository";

/** CANDIDATE PROFILE REPOSITORY */
export const mongoCandidateRepository = {
  async create(payload: Partial<CandidateProfileDocument>, session?: ClientSession): Promise<CandidateProfileDocument> {
    const [created] = await CandidateProfile.create([payload], { session, ordered: true });
    return created!.toObject() as CandidateProfileDocument;
  },

  async findByUserId(userId: string | Types.ObjectId): Promise<CandidateProfileDocument | null> {
    // Profiles store `userId` as a string (UUID in the app). Normalise before
    // querying so a caller passing an ObjectId (test scripts) still type-checks.
    return CandidateProfile.findOne({ userId: String(userId) }).lean<CandidateProfileDocument>().exec();
  },

  async upsert(userId: string | Types.ObjectId, payload: Partial<CandidateProfileDocument>): Promise<CandidateProfileDocument> {
    return CandidateProfile.findOneAndUpdate(
      { userId: String(userId) },
      { $set: payload, $setOnInsert: { userId: String(userId) } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
      .lean<CandidateProfileDocument>()
      .exec() as Promise<CandidateProfileDocument>;
  },

  /**
   * Skill search backed by the multikey `skills` index.
   * Projection keeps the payload small - candidate search never needs summaries.
   */
  async searchBySkills(skills: string[], limit = 50): Promise<CandidateProfileDocument[]> {
    return CandidateProfile.find(
      skills.length ? { skills: { $in: skills.map((skill) => skill.toLowerCase()) } } : {},
      { userId: 1, professionalTitle: 1, skills: 1, experienceYears: 1 },
    )
      .sort({ experienceYears: -1 })
      .limit(limit)
      .lean<CandidateProfileDocument[]>()
      .exec();
  },

  async list(page: { page?: number; limit?: number }): Promise<PaginatedResult<CandidateProfileDocument>> {
    return paginate(CandidateProfile, {}, page, { sort: { updatedAt: -1 } });
  },
};

/** HR PROFILE REPOSITORY */
export const mongoHrRepository = {
  async create(payload: Partial<HrProfileDocument>, session?: ClientSession): Promise<HrProfileDocument> {
    const [created] = await HrProfile.create([payload], { session, ordered: true });
    return created!.toObject() as HrProfileDocument;
  },

  async findByUserId(userId: string | Types.ObjectId): Promise<HrProfileDocument | null> {
    return HrProfile.findOne({ userId }).lean<HrProfileDocument>().exec();
  },

  async update(userId: string | Types.ObjectId, payload: Partial<HrProfileDocument>): Promise<HrProfileDocument | null> {
    return HrProfile.findOneAndUpdate({ userId }, { $set: payload }, { new: true, runValidators: true })
      .lean<HrProfileDocument>()
      .exec();
  },

  /** Sequential, human-readable employee id (HR-0001). */
  async nextEmployeeId(): Promise<string> {
    const total = await HrProfile.countDocuments({}).setOptions({ withDeleted: true }).exec();
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const candidate = `HR-${String(total + 1 + attempt).padStart(4, "0")}`;
      const clash = await HrProfile.exists({ employeeId: candidate });
      if (!clash) return candidate;
    }
    return `HR-${Date.now().toString().slice(-6)}`;
  },

  async departmentCounts(): Promise<{ department: string; value: number }[]> {
    const rows = await HrProfile.aggregate<{ _id: string; value: number }>([
      { $group: { _id: "$department", value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]).exec();
    return rows.map((row) => ({ department: row._id, value: row.value }));
  },
};
