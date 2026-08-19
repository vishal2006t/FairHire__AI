import type { ClientSession, Types } from "mongoose";
import { Resume, ResumeAnalysis, type ResumeAnalysisDocument, type ResumeDocument } from "@/db/mongo/models/resume.model";
import { cursorPaginate, type CursorResult } from "@/db/mongo/repositories/base.repository";

/**
 * RESUME REPOSITORY
 *
 * `rawText` / `parsedText` are `select: false` at the schema level, so they are
 * only returned by the explicit owner-facing method below. Reviewer-facing
 * reads physically cannot leak them.
 */
export const mongoResumeRepository = {
  async create(payload: Partial<ResumeDocument>, session?: ClientSession): Promise<ResumeDocument> {
    const [created] = await Resume.create([payload], { session, ordered: true });
    return created!.toObject() as ResumeDocument;
  },

  /** Reviewer-safe read: anonymised text and metadata only. */
  async findById(id: string | Types.ObjectId): Promise<ResumeDocument | null> {
    return Resume.findById(id).lean<ResumeDocument>().exec();
  },

  /** Owner-only read: includes the identifying source text. */
  async findByIdWithText(id: string | Types.ObjectId): Promise<ResumeDocument | null> {
    return Resume.findById(id).select("+rawText +parsedText").lean<ResumeDocument>().exec();
  },

  async listByCandidate(candidateId: string | Types.ObjectId): Promise<ResumeDocument[]> {
    return Resume.find({ candidateId: String(candidateId) }).sort({ createdAt: -1 }).lean<ResumeDocument[]>().exec();
  },

  /** Cursor pagination for candidates with long resume histories. */
  async pageByCandidate(candidateId: string | Types.ObjectId, cursor?: string | null, limit = 20): Promise<CursorResult<ResumeDocument>> {
    return cursorPaginate(Resume, { candidateId: String(candidateId) }, { cursor, limit });
  },

  async nextRevision(candidateId: string | Types.ObjectId): Promise<number> {
    return (await Resume.countDocuments({ candidateId: String(candidateId) }).exec()) + 1;
  },

  async setStatus(id: string | Types.ObjectId, status: ResumeDocument["status"], errorMessage?: string): Promise<void> {
    await Resume.updateOne({ _id: id }, { $set: { status, errorMessage: errorMessage ?? null } }).exec();
  },

  async softDelete(id: string | Types.ObjectId, actorId?: string | Types.ObjectId | null): Promise<void> {
    await Resume.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date(), updatedBy: actorId ?? null } }).exec();
  },

  async countAll(): Promise<number> {
    return Resume.countDocuments({}).exec();
  },
};

/** ANALYSIS REPOSITORY - immutable evaluation results. */
export const mongoAnalysisRepository = {
  async create(payload: Partial<ResumeAnalysisDocument>, session?: ClientSession): Promise<ResumeAnalysisDocument> {
    const [created] = await ResumeAnalysis.create([payload], { session, ordered: true });
    return created!.toObject() as ResumeAnalysisDocument;
  },

  /** Reviewer-safe: `biasFindings` is `select: false` and stays hidden. */
  async latestForResume(resumeId: string | Types.ObjectId): Promise<ResumeAnalysisDocument | null> {
    return ResumeAnalysis.findOne({ resumeId }).sort({ createdAt: -1 }).lean<ResumeAnalysisDocument>().exec();
  },

  /** Owner-only: includes the bias report. */
  async latestForResumeWithBias(resumeId: string | Types.ObjectId): Promise<ResumeAnalysisDocument | null> {
    return ResumeAnalysis.findOne({ resumeId }).sort({ createdAt: -1 }).select("+biasFindings").lean<ResumeAnalysisDocument>().exec();
  },

  async latestForCandidate(candidateId: string | Types.ObjectId): Promise<ResumeAnalysisDocument | null> {
    return ResumeAnalysis.findOne({ candidateId: String(candidateId) }).sort({ createdAt: -1 }).lean<ResumeAnalysisDocument>().exec();
  },

  /**
   * Newest analysis per candidate in one round trip.
   * `$sort` + `$group $first` avoids the N+1 pattern of querying per candidate.
   */
  async latestForCandidates(candidateIds: (string | Types.ObjectId)[]): Promise<Map<string, ResumeAnalysisDocument>> {
    if (candidateIds.length === 0) return new Map();
    const rows = await ResumeAnalysis.aggregate<{ _id: string; doc: ResumeAnalysisDocument }>([
      { $match: { candidateId: { $in: candidateIds.map((id) => String(id)) }, isDeleted: false } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$candidateId", doc: { $first: "$$ROOT" } } },
    ]).exec();
    return new Map(rows.map((row) => [String(row._id), row.doc]));
  },

  async averages(): Promise<{ fairhire: number; ats: number; bias: number; total: number }> {
    const [row] = await ResumeAnalysis.aggregate<{ fairhire: number; ats: number; bias: number; total: number }>([
      {
        $group: {
          _id: null,
          fairhire: { $avg: "$fairhireScore" },
          ats: { $avg: "$atsScore" },
          bias: { $avg: "$biasScore" },
          total: { $sum: 1 },
        },
      },
    ]).exec();
    return {
      fairhire: Math.round(row?.fairhire ?? 0),
      ats: Math.round(row?.ats ?? 0),
      bias: Math.round(row?.bias ?? 0),
      total: row?.total ?? 0,
    };
  },
};
