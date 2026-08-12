import { Schema, model, models, type Model, type Types } from "mongoose";
import { basePlugin, baseSchemaOptions, type BaseDocumentFields } from "@/db/mongo/plugins/base.plugin";

/**
 * JOBS
 * ----
 * A published role. `requiredSkills` drives the merit-matching engine.
 * Relationships : N-1 Company | N-1 User (creator) | 1-N Application
 */
export const JOB_STATUSES = ["DRAFT", "PUBLISHED", "CLOSED"] as const;
export const WORK_MODES = ["REMOTE", "HYBRID", "ONSITE"] as const;
export const JOB_EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"] as const;

export interface JobDocument extends BaseDocumentFields {
  companyId?: Types.ObjectId | null;
  createdByUser: Types.ObjectId;
  title: string;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  experienceRequired: number;
  educationLevel?: string | null;
  employmentType: (typeof JOB_EMPLOYMENT_TYPES)[number];
  workMode: (typeof WORK_MODES)[number];
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency: string;
  status: (typeof JOB_STATUSES)[number];
}

const jobSchema = new Schema<JobDocument>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", default: null },
    createdByUser: { type: Schema.Types.ObjectId, ref: "User", required: [true, "Owning recruiter is required."] },
    title: {
      type: String,
      required: [true, "Job title is required."],
      trim: true,
      minlength: [3, "Title must be at least 3 characters."],
      maxlength: [140, "Title must not exceed 140 characters."],
    },
    description: {
      type: String,
      required: [true, "Job description is required."],
      minlength: [40, "Describe the role in at least 40 characters."],
      maxlength: [8000, "Description must not exceed 8000 characters."],
    },
    requiredSkills: {
      type: [String],
      default: [],
      validate: {
        validator: (value: string[]) => value.length >= 1 && value.length <= 40,
        message: "A job must list between 1 and 40 required skills.",
      },
    },
    niceToHaveSkills: { type: [String], default: [] },
    experienceRequired: { type: Number, default: 0, min: [0, "Experience cannot be negative."], max: [40, "Experience must not exceed 40 years."] },
    educationLevel: { type: String, default: null, maxlength: 120 },
    employmentType: { type: String, enum: { values: [...JOB_EMPLOYMENT_TYPES], message: "`{VALUE}` is not a valid employment type." }, default: "FULL_TIME" },
    workMode: { type: String, enum: { values: [...WORK_MODES], message: "`{VALUE}` is not a valid work mode." }, default: "REMOTE" },
    salaryMin: { type: Number, default: null, min: 0 },
    salaryMax: { type: Number, default: null, min: 0 },
    currency: { type: String, default: "USD", uppercase: true, maxlength: 6 },
    status: { type: String, enum: { values: [...JOB_STATUSES], message: "`{VALUE}` is not a valid job status." }, default: "PUBLISHED" },
  },
  baseSchemaOptions,
);

jobSchema.plugin(basePlugin);

/** Cross-field rule: a salary band must be coherent. */
jobSchema.pre("validate", function (this: JobDocument) {
  if (this.salaryMin != null && this.salaryMax != null && this.salaryMin > this.salaryMax) {
    throw new Error("Minimum salary cannot be greater than the maximum.");
  }
});

jobSchema.index({ status: 1, createdAt: -1 }, { name: "jobs_status_created_idx" });
jobSchema.index({ companyId: 1, status: 1 }, { name: "jobs_company_status_idx" });
jobSchema.index({ createdByUser: 1 }, { name: "jobs_owner_idx" });
jobSchema.index({ requiredSkills: 1 }, { name: "jobs_required_skills_idx" });
// Compound: the public board query - published roles for a tenant, newest first.
jobSchema.index({ status: 1, companyId: 1, createdAt: -1 }, { name: "jobs_status_company_created_idx" });

export const Job: Model<JobDocument> = models.Job ?? model<JobDocument>("Job", jobSchema);

/**
 * APPLICATIONS
 * ------------
 * Join between a candidate and a job, carrying the computed merit match.
 * Relationships : N-1 Job | N-1 User | N-1 Resume
 */
export const APPLICATION_STATUSES = [
  "APPLIED",
  "SCREENING",
  "SHORTLISTED",
  "INTERVIEW",
  "FINAL_REVIEW",
  "SELECTED",
  "REJECTED",
] as const;

export interface ApplicationDocument extends BaseDocumentFields {
  jobId: Types.ObjectId;
  candidateId: Types.ObjectId;
  resumeId?: Types.ObjectId | null;
  analysisId?: Types.ObjectId | null;
  status: (typeof APPLICATION_STATUSES)[number];
  matchScore: number;
  notes?: string | null;
}

const applicationSchema = new Schema<ApplicationDocument>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", default: null },
    analysisId: { type: Schema.Types.ObjectId, ref: "ResumeAnalysis", default: null },
    status: { type: String, enum: { values: [...APPLICATION_STATUSES], message: "`{VALUE}` is not a valid application status." }, default: "APPLIED" },
    matchScore: { type: Number, default: 0, min: [0, "Match score cannot be below 0."], max: [100, "Match score cannot exceed 100."] },
    notes: { type: String, default: null, maxlength: 1000 },
  },
  baseSchemaOptions,
);

applicationSchema.plugin(basePlugin);
// One live application per candidate per job.
applicationSchema.index(
  { jobId: 1, candidateId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false }, name: "applications_job_candidate_idx" },
);
applicationSchema.index({ candidateId: 1, createdAt: -1 }, { name: "applications_candidate_created_idx" });
// Compound: recruiter pipeline board, ranked by merit within a stage.
applicationSchema.index({ jobId: 1, status: 1, matchScore: -1 }, { name: "applications_job_status_score_idx" });

export const Application: Model<ApplicationDocument> =
  models.Application ?? model<ApplicationDocument>("Application", applicationSchema);

/**
 * INTERVIEWS
 * ----------
 * AI-generated question set plus the scored answers.
 * SECURITY: `answers` is free text and may be self-identifying - owner only.
 */
export const INTERVIEW_STATUSES = ["CREATED", "IN_PROGRESS", "COMPLETED"] as const;

export interface InterviewDocument extends BaseDocumentFields {
  candidateId: Types.ObjectId;
  jobId?: Types.ObjectId | null;
  role: string;
  status: (typeof INTERVIEW_STATUSES)[number];
  questions: { id: string; question: string; category: string; difficulty: string; expectedSignals?: string[] }[];
  answers: { questionId: string; answer: string; score: number; feedback: string }[];
  overallScore: number;
  recommendation?: string | null;
  feedback?: string | null;
  engine: string;
}

const interviewSchema = new Schema<InterviewDocument>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", default: null },
    role: { type: String, default: "Software Engineer", maxlength: 120 },
    status: { type: String, enum: { values: [...INTERVIEW_STATUSES], message: "`{VALUE}` is not a valid interview status." }, default: "CREATED" },
    questions: {
      type: [{ id: String, question: String, category: String, difficulty: String, expectedSignals: [String] }],
      default: [],
      _id: false,
    },
    answers: {
      type: [{ questionId: String, answer: String, score: Number, feedback: String }],
      default: [],
      _id: false,
      select: false,
    },
    overallScore: { type: Number, default: 0, min: 0, max: 100 },
    recommendation: { type: String, default: null },
    feedback: { type: String, default: null, maxlength: 3000 },
    engine: { type: String, default: "deterministic" },
  },
  baseSchemaOptions,
);

interviewSchema.plugin(basePlugin);
interviewSchema.index({ candidateId: 1, createdAt: -1 }, { name: "interviews_candidate_created_idx" });
interviewSchema.index({ jobId: 1, status: 1 }, { name: "interviews_job_status_idx" });

export const Interview: Model<InterviewDocument> =
  models.Interview ?? model<InterviewDocument>("Interview", interviewSchema);
