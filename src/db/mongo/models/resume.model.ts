import { Schema, model, models, type Model, type Types } from "mongoose";
import { basePlugin, baseSchemaOptions, type BaseDocumentFields } from "@/db/mongo/plugins/base.plugin";

/**
 * RESUMES
 * -------
 * Uploaded document plus its extracted text.
 *
 * SECURITY: `rawText` / `parsedText` contain the candidate's real identity and
 * are `select: false`, so a careless query cannot leak them to a reviewer.
 * Only `anonymizedText` is safe to expose outside the owner.
 *
 * Relationships : N-1 User (candidate) | 1-N ResumeAnalysis
 */
export const RESUME_STATUSES = ["UPLOADED", "PROCESSING", "COMPLETED", "FAILED"] as const;

export interface ResumeDocument extends BaseDocumentFields {
  candidateId: Types.ObjectId;
  fileName: string;
  fileType: string;
  fileSize: number;
  storageKey?: string | null;
  rawText: string;
  parsedText: string;
  anonymizedText: string;
  usedOcr: boolean;
  /** Domain revision ("resume v2"), distinct from the `version` concurrency token. */
  revision: number;
  status: (typeof RESUME_STATUSES)[number];
  errorMessage?: string | null;
}

const resumeSchema = new Schema<ResumeDocument>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: "User", required: [true, "candidateId is required."] },
    fileName: {
      type: String,
      required: [true, "File name is required."],
      maxlength: [160, "File name must not exceed 160 characters."],
      validate: {
        // Blocks path traversal and directory separators in stored names.
        validator: (value: string) => !/[\\/]|\.\./.test(value),
        message: "File name must not contain path separators.",
      },
    },
    fileType: { type: String, required: [true, "File type is required."] },
    fileSize: { type: Number, default: 0, min: [0, "File size cannot be negative."] },
    storageKey: { type: String, default: null },
    rawText: { type: String, default: "", select: false },
    parsedText: { type: String, default: "", select: false },
    anonymizedText: { type: String, default: "" },
    usedOcr: { type: Boolean, default: false },
    revision: { type: Number, default: 1, min: [1, "Revision starts at 1."] },
    status: {
      type: String,
      enum: { values: [...RESUME_STATUSES], message: "`{VALUE}` is not a valid resume status." },
      default: "UPLOADED",
    },
    errorMessage: { type: String, default: null, maxlength: 400 },
  },
  baseSchemaOptions,
);

resumeSchema.plugin(basePlugin);
resumeSchema.index({ candidateId: 1, createdAt: -1 }, { name: "resumes_candidate_created_idx" });
resumeSchema.index({ status: 1 }, { name: "resumes_status_idx" });
// Compound: "latest completed resume for this candidate" - the hottest read path.
resumeSchema.index({ candidateId: 1, status: 1, createdAt: -1 }, { name: "resumes_candidate_status_created_idx" });

export const Resume: Model<ResumeDocument> = models.Resume ?? model<ResumeDocument>("Resume", resumeSchema);

/**
 * RESUME ANALYSES
 * ---------------
 * Immutable evaluation output. Scores are bounded 0-100 by schema validation,
 * so a malfunctioning engine cannot persist an impossible result.
 *
 * SECURITY: `biasFindings` enumerates the identity signals that were stripped.
 * It is candidate-facing feedback and must never be returned to a reviewer.
 */
export const RECOMMENDATIONS = ["Strong Hire", "Hire", "Maybe Hire", "Needs Improvement", "Not Recommended"] as const;

/** 0-100 bounded score with a descriptive validation message. */
const score = (label: string) => ({
  type: Number,
  default: 0,
  min: [0, `${label} cannot be below 0.`] as [number, string],
  max: [100, `${label} cannot exceed 100.`] as [number, string],
});

export interface ResumeAnalysisDocument extends BaseDocumentFields {
  resumeId: Types.ObjectId;
  candidateId: Types.ObjectId;
  jobId?: Types.ObjectId | null;
  fairhireScore: number;
  atsScore: number;
  skillScore: number;
  experienceScore: number;
  educationScore: number;
  projectScore: number;
  biasScore: number;
  skills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  biasFindings: string[];
  experienceYears: number;
  educationSummary?: string | null;
  recommendation: (typeof RECOMMENDATIONS)[number];
  explanation: string;
  engine: string;
  modelUsed?: string | null;
  tokensUsed: number;
  processingTimeMs: number;
}

const resumeAnalysisSchema = new Schema<ResumeAnalysisDocument>(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", default: null },
    fairhireScore: score("FairHire score"),
    atsScore: score("ATS score"),
    skillScore: score("Skill score"),
    experienceScore: score("Experience score"),
    educationScore: score("Education score"),
    projectScore: score("Project score"),
    biasScore: score("Bias score"),
    skills: { type: [String], default: [] },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    suggestions: { type: [String], default: [] },
    biasFindings: { type: [String], default: [], select: false },
    experienceYears: { type: Number, default: 0, min: 0, max: 60 },
    educationSummary: { type: String, default: null, maxlength: 300 },
    recommendation: {
      type: String,
      enum: { values: [...RECOMMENDATIONS], message: "`{VALUE}` is not a valid recommendation." },
      default: "Needs Improvement",
    },
    explanation: { type: String, default: "", maxlength: 4000 },
    engine: { type: String, default: "deterministic" },
    modelUsed: { type: String, default: null },
    tokensUsed: { type: Number, default: 0, min: 0 },
    processingTimeMs: { type: Number, default: 0, min: 0 },
  },
  baseSchemaOptions,
);

resumeAnalysisSchema.plugin(basePlugin);
resumeAnalysisSchema.index({ resumeId: 1, createdAt: -1 }, { name: "analyses_resume_created_idx" });
resumeAnalysisSchema.index({ candidateId: 1, createdAt: -1 }, { name: "analyses_candidate_created_idx" });
resumeAnalysisSchema.index({ jobId: 1, fairhireScore: -1 }, { name: "analyses_job_score_idx" });

export const ResumeAnalysis: Model<ResumeAnalysisDocument> =
  models.ResumeAnalysis ?? model<ResumeAnalysisDocument>("ResumeAnalysis", resumeAnalysisSchema);
