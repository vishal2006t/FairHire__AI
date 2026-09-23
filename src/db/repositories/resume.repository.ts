import { getCollection } from "@/db/connection";
import {
  newId,
  normalizeId,
  normalizeIds,
  withVersionBump,
  type WriteOptions,
} from "@/db/repositories/base.repository";
import { COLLECTIONS, type Resume, type ResumeAnalysis, type NewResume, type NewAnalysis } from "@/db/schema";
import type { ResumeStatus } from "@/constants";

const resumesColl = getCollection<Resume>(COLLECTIONS.resumes);
const analysesColl = getCollection<ResumeAnalysis>(COLLECTIONS.resumeAnalyses);

export const resumeRepository = {
  async create(payload: NewResume, options: WriteOptions = {}): Promise<Resume> {
    const id = newId();
    const now = new Date();
    const doc: Resume = {
      _id: id,
      id,
      candidateId: payload.candidateId!,
      fileName: payload.fileName!,
      fileType: payload.fileType!,
      fileSize: payload.fileSize ?? 0,
      storageKey: payload.storageKey ?? null,
      rawText: payload.rawText ?? "",
      parsedText: payload.parsedText ?? "",
      anonymizedText: payload.anonymizedText ?? "",
      usedOcr: payload.usedOcr ?? false,
      revision: payload.revision ?? 1,
      status: payload.status ?? "UPLOADED",
      errorMessage: payload.errorMessage ?? null,
      isBuiltResume: payload.isBuiltResume ?? false,
      title: payload.title ?? "My Professional Resume",
      template: payload.template ?? "modern",
      personalInfo: payload.personalInfo,
      summary: payload.summary ?? "",
      education: payload.education ?? [],
      skills: payload.skills ?? [],
      projects: payload.projects ?? [],
      experience: payload.experience ?? [],
      certifications: payload.certifications ?? [],
      achievements: payload.achievements ?? [],
      languages: payload.languages ?? [],
      optionalSections: payload.optionalSections,
      createdBy: payload.createdBy ?? null,
      updatedBy: null,
      isDeleted: false,
      deletedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await resumesColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

async update(id: string, payload: Partial<NewResume>): Promise<Resume | null> {
    const result = await resumesColl.findOneAndUpdate(
      { _id: id },
      { $set: { ...withVersionBump(payload), updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after" }
    );
    return result ? normalizeId(result) : null;
  },

  async setStatus(id: string, status: ResumeStatus, errorMessage?: string): Promise<void> {
    await resumesColl.updateOne(
      { _id: id },
      { $set: { status, errorMessage: errorMessage ?? null, updatedAt: new Date() } },
    );
  },

  async findById(id: string): Promise<Resume | null> {
    const doc = await resumesColl.findOne({ _id: id });
    return normalizeId(doc);
  },

  async listByCandidate(candidateId: string): Promise<Resume[]> {
    const docs = await resumesColl.find({ candidateId }).sort({ createdAt: -1 }).toArray();
    return normalizeIds(docs);
  },

  async latestByCandidate(candidateId: string): Promise<Resume | null> {
    const doc = await resumesColl.find({ candidateId }).sort({ createdAt: -1 }).limit(1).next();
    return normalizeId(doc);
  },

  /** Next domain revision number for this candidate's resume history. */
  async nextRevision(candidateId: string): Promise<number> {
    const count = await resumesColl.countDocuments({ candidateId });
    return Number(count) + 1;
  },

  async remove(id: string): Promise<void> {
    await resumesColl.deleteOne({ _id: id });
  },

  async countAll(): Promise<number> {
    return resumesColl.countDocuments({});
  },
};

export const analysisRepository = {
  async create(payload: NewAnalysis, options: WriteOptions = {}): Promise<ResumeAnalysis> {
    const id = newId();
    const now = new Date();
    const doc: ResumeAnalysis = {
      _id: id,
      id,
      resumeId: payload.resumeId!,
      candidateId: payload.candidateId!,
      jobId: payload.jobId ?? null,
      overallScore: payload.overallScore ?? 0,
      fairhireScore: payload.fairhireScore ?? 0,
      atsScore: payload.atsScore ?? 0,
      skillScore: payload.skillScore ?? 0,
      experienceScore: payload.experienceScore ?? 0,
      educationScore: payload.educationScore ?? 0,
      projectScore: payload.projectScore ?? 0,
      biasScore: payload.biasScore ?? 0,
      breakdown: payload.breakdown ?? null,
      categoryScores: payload.categoryScores ?? null,
      rating: payload.rating ?? "Needs Improvement",
      jobReadiness: payload.jobReadiness ?? 0,
      scoreVersion: payload.scoreVersion ?? "fairhire-2026.1",
      calculatedAt: payload.calculatedAt ?? now,
      internships: payload.internships ?? [],
      achievements: payload.achievements ?? [],
      department: payload.department ?? null,
      degree: payload.degree ?? null,
      graduationYear: payload.graduationYear ?? null,
      studentStatus: payload.studentStatus ?? "UNKNOWN",
      structuredData: payload.structuredData ?? null,
      scoreBreakdown100: payload.scoreBreakdown100 ?? null,
      mlAssessment: payload.mlAssessment ?? null,
      skills: payload.skills ?? [],
      matchedSkills: payload.matchedSkills ?? [],
      missingSkills: payload.missingSkills ?? [],
      strengths: payload.strengths ?? [],
      weaknesses: payload.weaknesses ?? [],
      suggestions: payload.suggestions ?? [],
      biasFindings: payload.biasFindings ?? [],
      experienceYears: payload.experienceYears ?? 0,
      educationSummary: payload.educationSummary ?? null,
      recommendation: payload.recommendation ?? "Needs Improvement",
      explanation: payload.explanation ?? "",
      engine: payload.engine ?? "deterministic",
      modelUsed: payload.modelUsed ?? null,
      tokensUsed: payload.tokensUsed ?? 0,
      processingTimeMs: payload.processingTimeMs ?? 0,
      createdAt: now,
    };
    await analysesColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async findById(id: string): Promise<ResumeAnalysis | null> {
    const doc = await analysesColl.findOne({ _id: id });
    return normalizeId(doc);
  },

  async latestForResume(resumeId: string): Promise<ResumeAnalysis | null> {
    const doc = await analysesColl.find({ resumeId }).sort({ createdAt: -1 }).limit(1).next();
    return normalizeId(doc);
  },

  async latestForCandidate(candidateId: string): Promise<ResumeAnalysis | null> {
    const doc = await analysesColl.find({ candidateId }).sort({ createdAt: -1 }).limit(1).next();
    return normalizeId(doc);
  },

  async listForCandidate(candidateId: string, limit = 10): Promise<ResumeAnalysis[]> {
    const docs = await analysesColl.find({ candidateId }).sort({ createdAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async latestForCandidates(candidateIds: string[]): Promise<Map<string, ResumeAnalysis>> {
    const map = new Map<string, ResumeAnalysis>();
    if (candidateIds.length === 0) return map;
    const docs = await analysesColl.find({ candidateId: { $in: candidateIds } }).sort({ createdAt: -1 }).toArray();
    for (const doc of normalizeIds(docs)) {
      if (!map.has(doc.candidateId)) map.set(doc.candidateId, doc);
    }
    return map;
  },

  async forJob(jobId: string): Promise<ResumeAnalysis[]> {
    const docs = await analysesColl.find({ jobId }).sort({ fairhireScore: -1 }).toArray();
    return normalizeIds(docs);
  },

  async averages(): Promise<{ fairhire: number; ats: number; bias: number; total: number }> {
    const [agg] = await analysesColl
      .aggregate<{ fairhire: number | null; ats: number | null; bias: number | null; total: number }>([
        {
          $group: {
            _id: null,
            fairhire: { $avg: "$fairhireScore" },
            ats: { $avg: "$atsScore" },
            bias: { $avg: "$biasScore" },
            total: { $sum: 1 },
          },
        },
      ])
      .toArray();
    return {
      fairhire: Math.round(agg?.fairhire ?? 0),
      ats: Math.round(agg?.ats ?? 0),
      bias: Math.round(agg?.bias ?? 0),
      total: Number(agg?.total ?? 0),
    };
  },

  async engineUsage(): Promise<{ engine: string; value: number }[]> {
    const rows = await analysesColl
      .aggregate<{ _id: string; value: number }>([{ $group: { _id: "$engine", value: { $sum: 1 } } }])
      .toArray();
    return rows.map((row) => ({ engine: row._id, value: Number(row.value) }));
  },

  async removeForResume(resumeId: string): Promise<void> {
    await analysesColl.deleteMany({ resumeId });
  },
};
