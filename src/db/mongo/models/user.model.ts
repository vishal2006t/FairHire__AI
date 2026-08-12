import { Schema, model, models, type Model, type Types } from "mongoose";
import { basePlugin, baseSchemaOptions, validators, type BaseDocumentFields } from "@/db/mongo/plugins/base.plugin";
import { USER_ROLES } from "@/constants";

/**
 * USERS
 * -----
 * Authentication and identity for every actor on the platform.
 *
 * Relationships : 1-1 CandidateProfile | 1-1 HrProfile | N-1 Company
 * Soft delete   : yes - a deleted user must never authenticate
 * Concurrency   : `version` (optimistic)
 */

export const USER_STATUSES = ["ACTIVE", "SUSPENDED", "INACTIVE"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface UserDocument extends BaseDocumentFields {
  name: string;
  email: string;
  /** bcrypt hash - `select: false`, so it is never loaded unless asked for. */
  passwordHash: string;
  role: (typeof USER_ROLES)[number];
  status: UserStatus;
  companyId?: Types.ObjectId | null;
  avatarUrl?: string | null;
  phone?: string | null;
  isVerified: boolean;
  isActive: boolean;
  mustChangePassword: boolean;
  passwordChangedAt?: Date | null;
  lastLoginAt?: Date | null;
}

const userSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: [true, "Full name is required."],
      trim: true,
      minlength: [2, "Name must be at least 2 characters."],
      maxlength: [80, "Name must not exceed 80 characters."],
    },
    email: {
      type: String,
      required: [true, "Email is required."],
      trim: true,
      lowercase: true,
      maxlength: [160, "Email must not exceed 160 characters."],
      validate: validators.email,
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required."],
      // Excluded from every query result; opt in with .select("+passwordHash").
      select: false,
    },
    role: {
      type: String,
      required: true,
      enum: { values: [...USER_ROLES], message: "`{VALUE}` is not a supported role." },
      default: "CANDIDATE",
    },
    status: {
      type: String,
      required: true,
      enum: { values: [...USER_STATUSES], message: "`{VALUE}` is not a valid account status." },
      default: "ACTIVE",
    },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", default: null },
    avatarUrl: { type: String, default: null, validate: validators.httpUrl },
    phone: { type: String, default: null, maxlength: [24, "Phone number must not exceed 24 characters."] },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    passwordChangedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

userSchema.plugin(basePlugin);

/* ------------------------------------------------------------------ indexes */

// Unique among LIVE accounts only. A soft-deleted row keeps its address for the
// audit trail without permanently blocking re-registration.
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false }, name: "users_email_idx" });

// Enforces the "exactly one CEO" invariant at the database level.
userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: "SUPER_ADMIN", isDeleted: false }, name: "users_single_super_admin_idx" },
);

userSchema.index({ role: 1, status: 1 }, { name: "users_role_status_idx" });
userSchema.index({ companyId: 1 }, { name: "users_company_idx" });
userSchema.index({ createdAt: -1 }, { name: "users_created_at_idx" });
userSchema.index({ isDeleted: 1, deletedAt: -1 }, { name: "users_deleted_idx" });

/** Cross-field rule: a suspended account can never also be flagged active. */
userSchema.pre("validate", function (this: UserDocument) {
  if (this.status !== "ACTIVE" && this.isActive) this.isActive = false;
});

export const User: Model<UserDocument> = models.User ?? model<UserDocument>("User", userSchema);

/* ----------------------------------------------------------------- profiles */

export interface EducationEntry {
  degree: string;
  field?: string;
  institution?: string;
  year?: string;
}

export interface ProjectEntry {
  name: string;
  description?: string;
  technologies?: string[];
  url?: string;
}

/**
 * CANDIDATE PROFILES
 * ------------------
 * Professional attributes only. Nothing here may describe identity.
 * Relationships : 1-1 User
 */
export interface CandidateProfileDocument extends BaseDocumentFields {
  userId: Types.ObjectId;
  professionalTitle?: string | null;
  summary?: string | null;
  skills: string[];
  experienceYears: number;
  education: EducationEntry[];
  certifications: string[];
  projects: ProjectEntry[];
  portfolioUrl?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  leetcodeUrl?: string | null;
  openToWork: boolean;
}

const candidateProfileSchema = new Schema<CandidateProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: [true, "userId is required."] },
    professionalTitle: { type: String, default: null, maxlength: [120, "Title must not exceed 120 characters."] },
    summary: { type: String, default: null, maxlength: [2000, "Summary must not exceed 2000 characters."] },
    skills: {
      type: [String],
      default: [],
      validate: { validator: (value: string[]) => value.length <= 80, message: "A profile may list at most 80 skills." },
    },
    experienceYears: {
      type: Number,
      default: 0,
      min: [0, "Experience cannot be negative."],
      max: [60, "Experience must not exceed 60 years."],
    },
    education: { type: [{ degree: String, field: String, institution: String, year: String }], default: [], _id: false },
    certifications: { type: [String], default: [] },
    projects: {
      type: [{ name: String, description: String, technologies: [String], url: String }],
      default: [],
      _id: false,
    },
    portfolioUrl: { type: String, default: null, validate: validators.httpUrl },
    githubUrl: { type: String, default: null, validate: validators.httpUrl },
    linkedinUrl: { type: String, default: null, validate: validators.httpUrl },
    leetcodeUrl: { type: String, default: null, validate: validators.httpUrl },
    openToWork: { type: Boolean, default: true },
  },
  baseSchemaOptions,
);

candidateProfileSchema.plugin(basePlugin);
candidateProfileSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false }, name: "candidate_profiles_user_idx" });
// Multikey index: powers "find candidates who know X" without a collection scan.
candidateProfileSchema.index({ skills: 1 }, { name: "candidate_profiles_skills_idx" });
candidateProfileSchema.index({ experienceYears: -1 }, { name: "candidate_profiles_experience_idx" });
candidateProfileSchema.index({ skills: 1, experienceYears: -1 }, { name: "candidate_profiles_skill_experience_idx" });

export const CandidateProfile: Model<CandidateProfileDocument> =
  models.CandidateProfile ?? model<CandidateProfileDocument>("CandidateProfile", candidateProfileSchema);

/**
 * HR PROFILES
 * -----------
 * Employment record for a recruiter. Provisioned exclusively by the CEO -
 * there is no public HR registration path.
 * Relationships : 1-1 User | N-1 Company
 */
export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"] as const;

export interface HrPermissions {
  manageJobs: boolean;
  viewCandidates: boolean;
  scheduleInterviews: boolean;
  shortlistCandidates: boolean;
  viewAnalytics: boolean;
}

export interface HrProfileDocument extends BaseDocumentFields {
  userId: Types.ObjectId;
  companyId?: Types.ObjectId | null;
  employeeId: string;
  department: string;
  designation: string;
  branch?: string | null;
  officeLocation?: string | null;
  joiningDate?: Date | null;
  employmentType: (typeof EMPLOYMENT_TYPES)[number];
  reportingManager?: string | null;
  permissions: HrPermissions;
  profilePhotoUrl?: string | null;
  invitedAt?: Date | null;
}

const hrProfileSchema = new Schema<HrProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: [true, "userId is required."] },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", default: null },
    employeeId: {
      type: String,
      required: [true, "Employee ID is required."],
      uppercase: true,
      match: [/^HR-\d{4,}$/, "Employee ID must look like HR-0001."],
    },
    department: {
      type: String,
      required: [true, "Department is required."],
      trim: true,
      maxlength: [80, "Department must not exceed 80 characters."],
    },
    designation: {
      type: String,
      required: [true, "Designation is required."],
      trim: true,
      maxlength: [80, "Designation must not exceed 80 characters."],
    },
    branch: { type: String, default: null, maxlength: 80 },
    officeLocation: { type: String, default: null, maxlength: 120 },
    joiningDate: { type: Date, default: null },
    employmentType: {
      type: String,
      enum: { values: [...EMPLOYMENT_TYPES], message: "`{VALUE}` is not a valid employment type." },
      default: "FULL_TIME",
    },
    reportingManager: { type: String, default: null, maxlength: 80 },
    permissions: {
      manageJobs: { type: Boolean, default: true },
      viewCandidates: { type: Boolean, default: true },
      scheduleInterviews: { type: Boolean, default: true },
      shortlistCandidates: { type: Boolean, default: true },
      viewAnalytics: { type: Boolean, default: true },
    },
    profilePhotoUrl: { type: String, default: null, validate: validators.httpUrl },
    invitedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

hrProfileSchema.plugin(basePlugin);
hrProfileSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false }, name: "hr_profiles_user_idx" });
hrProfileSchema.index({ employeeId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false }, name: "hr_profiles_employee_id_idx" });
hrProfileSchema.index({ department: 1 }, { name: "hr_profiles_department_idx" });
hrProfileSchema.index({ companyId: 1, department: 1 }, { name: "hr_profiles_company_department_idx" });

export const HrProfile: Model<HrProfileDocument> =
  models.HrProfile ?? model<HrProfileDocument>("HrProfile", hrProfileSchema);
