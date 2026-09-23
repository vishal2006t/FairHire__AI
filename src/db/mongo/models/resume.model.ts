import { Schema, model, models, type Model, type Types } from "mongoose";
import { basePlugin, baseSchemaOptions, type BaseDocumentFields } from "@/db/mongo/plugins/base.plugin";
import type {
  ResumePersonalInfo,
  ResumeEducationItem,
  ResumeSkillCategory,
  ResumeProjectItem,
  ResumeExperienceItem,
  ResumeCertificationItem,
  ResumeAchievementItem,
  ResumeLanguageItem,
  ResumeOptionalSections,
  ResumeTemplateId,
} from "@/db/schema";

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
  candidateId: string;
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
  /** HackVerse Resume Builder extensions */
  isBuiltResume?: boolean;
  title?: string;
  template?: ResumeTemplateId;
  personalInfo?: ResumePersonalInfo;
  summary?: string;
  education?: ResumeEducationItem[];
  skills?: ResumeSkillCategory[];
  projects?: ResumeProjectItem[];
  experience?: ResumeExperienceItem[];
  certifications?: ResumeCertificationItem[];
  achievements?: ResumeAchievementItem[];
  languages?: ResumeLanguageItem[];
  optionalSections?: ResumeOptionalSections;
}

const resumeSchema = new Schema<ResumeDocument>(
  {
    candidateId: { type: String, ref: "User", required: [true, "candidateId is required."] },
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
    /* Builder fields */
    isBuiltResume: { type: Boolean, default: false },
    title: { type: String, default: "My Professional Resume", maxlength: 160 },
    template: { type: String, enum: ["classic", "modern", "minimal"], default: "modern" },
    personalInfo: { type: Schema.Types.Mixed, default: null },
    summary: { type: String, default: "", maxlength: 4000 },
    education: { type: Schema.Types.Mixed, default: [] },
    skills: { type: Schema.Types.Mixed, default: [] },
    projects: { type: Schema.Types.Mixed, default: [] },
    experience: { type: Schema.Types.Mixed, default: [] },
    certifications: { type: Schema.Types.Mixed, default: [] },
    achievements: { type: Schema.Types.Mixed, default: [] },
    languages: { type: Schema.Types.Mixed, default: [] },
    optionalSections: { type: Schema.Types.Mixed, default: null },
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
  candidateId: string;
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
  /* Phase 2: Deterministic scoring extensions */
  categoryScores: {
    technicalSkills: number;
    projects: number;
    experience: number;
    education: number;
    certifications: number;
    achievements: number;
    structure: number;
    roleRelevance: number;
  };
  rating: string;
  jobReadiness: number;
  scoreVersion: string;
  calculatedAt: Date;
  internships: string[];
  achievements: string[];
  department: string | null;
  degree: string | null;
  graduationYear: number | null;
  studentStatus: "FINAL_YEAR" | "STUDENT" | "GRADUATE" | "UNKNOWN";
  structuredData?: {
    skills: string[];
    projects: Array<{ name: string; description: string; technologies: string[]; url?: string }>;
    experience: Array<{ title: string; company: string; duration: string; description: string }>;
    education: Array<{ degree: string; field: string; institution: string; year: string }>;
    certifications: string[];
    achievements: string[];
  } | null;
  scoreBreakdown100?: {
    skills: { score: number; max: number };
    projects: { score: number; max: number };
    experience: { score: number; max: number };
    education: { score: number; max: number };
    certifications: { score: number; max: number };
    achievements: { score: number; max: number };
    structure: { score: number; max: number };
    jdRelevance: { score: number; max: number };
    total: number;
  } | null;
  mlAssessment?: {
    score: number;
    confidence: number;
    status: string;
    feature_importances: Record<string, number>;
    model_type: string;
    human_review_required: boolean;
    disclaimer: string;
  } | null;
}

const resumeAnalysisSchema = new Schema<ResumeAnalysisDocument>(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true },
    candidateId: { type: String, ref: "User", required: true },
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
    /* Phase 2: Deterministic scoring extensions */
    categoryScores: {
      technicalSkills: { type: Number, default: 0, min: 0, max: 100 },
      projects: { type: Number, default: 0, min: 0, max: 100 },
      experience: { type: Number, default: 0, min: 0, max: 100 },
      education: { type: Number, default: 0, min: 0, max: 100 },
      certifications: { type: Number, default: 0, min: 0, max: 100 },
      achievements: { type: Number, default: 0, min: 0, max: 100 },
      structure: { type: Number, default: 0, min: 0, max: 100 },
      roleRelevance: { type: Number, default: 0, min: 0, max: 100 },
    },
    rating: { type: String, default: "Needs Improvement", maxlength: 30 },
    jobReadiness: { type: Number, default: 0, min: 0, max: 100 },
    scoreVersion: { type: String, default: "fairhire-2026.1", maxlength: 30 },
    calculatedAt: { type: Date, default: Date.now },
    internships: { type: [String], default: [] },
    achievements: { type: [String], default: [] },
    department: { type: String, default: null, maxlength: 60 },
    degree: { type: String, default: null, maxlength: 120 },
    graduationYear: { type: Number, default: null, min: 1900, max: 2100 },
    studentStatus: {
      type: String,
      enum: { values: ["FINAL_YEAR", "STUDENT", "GRADUATE", "UNKNOWN"], message: "`{VALUE}` is not a valid student status." },
      default: "UNKNOWN",
    },
    structuredData: { type: Schema.Types.Mixed, default: null },
    scoreBreakdown100: { type: Schema.Types.Mixed, default: null },
    mlAssessment: { type: Schema.Types.Mixed, default: null },
  },
  baseSchemaOptions,
);

resumeAnalysisSchema.plugin(basePlugin);
resumeAnalysisSchema.index({ resumeId: 1, createdAt: -1 }, { name: "analyses_resume_created_idx" });
resumeAnalysisSchema.index({ candidateId: 1, createdAt: -1 }, { name: "analyses_candidate_created_idx" });
resumeAnalysisSchema.index({ jobId: 1, fairhireScore: -1 }, { name: "analyses_job_score_idx" });

export const ResumeAnalysis: Model<ResumeAnalysisDocument> =
  models.ResumeAnalysis ?? model<ResumeAnalysisDocument>("ResumeAnalysis", resumeAnalysisSchema);

/**
 * CAREER ROADMAPS - personalized skill-growth paths persisted for each candidate.
 */
export type RoadmapStepStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export interface RoadmapStep {
  id: string;
  title: string;
  description: string;
  skills: string[];
  priority: number;
  estimatedDuration: string;
  status: RoadmapStepStatus;
  order: number;
  recommendedProjects: string[];
}

export interface CareerRoadmapDocument extends BaseDocumentFields {
  candidateId: string;
  targetRole: string;
  steps: RoadmapStep[];
  progress: number;
}

const roadmapStepSchema = new Schema<RoadmapStep>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 1000 },
    skills: { type: [String], default: [] },
    priority: { type: Number, default: 1, min: 1, max: 10 },
    estimatedDuration: { type: String, required: true, maxlength: 60 },
    status: { type: String, enum: ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"], default: "NOT_STARTED" },
    order: { type: Number, required: true, min: 1 },
    recommendedProjects: { type: [String], default: [] },
  },
  { _id: false }
);

const careerRoadmapSchema = new Schema<CareerRoadmapDocument>(
  {
    candidateId: { type: String, ref: "User", required: [true, "candidateId is required."] },
    targetRole: { type: String, required: [true, "Target role is required."], maxlength: 140 },
    steps: { type: [roadmapStepSchema], default: [] },
    progress: { type: Number, default: 0, min: 0, max: 100 },
  },
  baseSchemaOptions,
);

careerRoadmapSchema.plugin(basePlugin);
careerRoadmapSchema.index({ candidateId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false }, name: "career_roadmaps_candidate_idx" });

export const CareerRoadmap: Model<CareerRoadmapDocument> =
  models.CareerRoadmap ?? model<CareerRoadmapDocument>("CareerRoadmap", careerRoadmapSchema);
