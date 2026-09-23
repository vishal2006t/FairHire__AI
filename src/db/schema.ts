/**
 * MongoDB document types.
 *
 * This file replaces the former Drizzle/PostgreSQL schema. It defines the
 * TypeScript interfaces for every MongoDB document plus the collection names,
 * preserving the camelCase field names the rest of the application already
 * uses. IDs are stored as strings (`_id` mirrors `id`).
 *
 * STRING IDs: the application expects `id` to be a string everywhere. MongoDB
 * stores the primary key in `_id`; documents carry both `_id` and `id`.
 */

import type {
  UserRole,
  ApplicationStatus,
  JobStatus,
  ResumeStatus,
  InterviewStatus,
  NotificationType,
  DigitalProvider,
} from "@/constants";

/* ------------------------------------------------------------- collections */

export const COLLECTIONS = {
  companies: "companies",
  users: "users",
  candidateProfiles: "candidate_profiles",
  resumes: "resumes",
  resumeAnalyses: "resume_analyses",
  jobs: "jobs",
  applications: "applications",
  interviews: "interviews",
  chats: "chats",
  chatMessages: "chat_messages",
  digitalProfiles: "digital_profiles",
  digitalScores: "digital_scores",
  hrProfiles: "hr_profiles",
  authTokens: "auth_tokens",
  emailOutbox: "email_outbox",
  notifications: "notifications",
  auditLogs: "audit_logs",
  aiAgentLogs: "ai_agent_logs",
  careerRoadmaps: "career_roadmaps",
  jobMatches: "job_matches",
  assessments: "assessments",
  trainingCourses: "training_courses",
  trainingRecommendations: "training_recommendations",
  chartHistory: "chart_history",
} as const;

/* ------------------------------------------------------------- governance */

/** Governance columns present on every soft-deletable business collection. */
export interface GovernanceColumns {
  createdBy: string | null;
  updatedBy: string | null;
  isDeleted: boolean;
  deletedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/* -------------------------------------------------------------- companies */

export interface Company extends GovernanceColumns {
  _id: string;
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  website: string | null;
  industry: string | null;
  employees: number | null;
}

export type NewCompany = Partial<
  Omit<Company, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  name: string;
  slug: string;
};

/* ------------------------------------------------------------------ users */

export interface User extends GovernanceColumns {
  _id: string;
  id: string;
  companyId: string | null;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl: string | null;
  phone: string | null;
  isVerified: boolean;
  isActive: boolean;
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  /** Forces the password change on the next sign-in (HR first login, CEO reset). */
  mustChangePassword: boolean;
  passwordChangedAt: Date | null;
  lastLoginAt: Date | null;
}

export type NewUser = Partial<
  Omit<User, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version" | "lastLoginAt">
>;

/* ----------------------------------------------------- candidate profiles */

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

export interface CandidateProfile extends GovernanceColumns {
  _id: string;
  id: string;
  userId: string;
  professionalTitle: string | null;
  summary: string | null;
  skills: string[];
  experienceYears: number;
  education: EducationEntry[];
  certifications: string[];
  projects: ProjectEntry[];
  portfolioUrl: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  leetcodeUrl: string | null;
  openToWork: boolean;
}

export type NewCandidateProfile = Partial<
  Omit<CandidateProfile, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
>;

/* ---------------------------------------------------------------- resumes */

export type ResumeTemplateId = "classic" | "modern" | "minimal";

export interface ResumePersonalInfo {
  fullName: string;
  professionalTitle?: string;
  email: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
}

export interface ResumeEducationItem {
  id: string;
  degree: string;
  institution: string;
  location?: string;
  startYear?: string;
  endYear?: string;
  cgpa?: string;
  relevantCoursework?: string;
}

export interface ResumeSkillCategory {
  category: string;
  skills: string[];
}

export interface ResumeProjectItem {
  id: string;
  name: string;
  description: string;
  technologies: string[];
  githubUrl?: string;
  liveDemoUrl?: string;
  keyContributions?: string[];
}

export interface ResumeExperienceItem {
  id: string;
  title: string;
  company: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  description?: string;
  keyContributions?: string[];
}

export interface ResumeCertificationItem {
  id: string;
  name: string;
  issuer: string;
  issueDate?: string;
  credentialId?: string;
  credentialUrl?: string;
}

export interface ResumeAchievementItem {
  id: string;
  title: string;
  description?: string;
}

export interface ResumeLanguageItem {
  id: string;
  language: string;
  proficiency: string;
}

export interface ResumeOptionalSections {
  publications?: Array<{ id: string; title: string; publisher?: string; date?: string; url?: string }>;
  volunteer?: Array<{ id: string; role: string; organization?: string; description?: string }>;
  interests?: string[];
}

export interface Resume extends GovernanceColumns {
  _id: string;
  id: string;
  candidateId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storageKey: string | null;
  rawText: string;
  parsedText: string;
  anonymizedText: string;
  usedOcr: boolean;
  /** Domain revision: "resume v1, v2, v3" for this candidate. Distinct from `version`. */
  revision: number;
  status: ResumeStatus;
  errorMessage: string | null;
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

export type NewResume = Partial<
  Omit<Resume, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
>;

/* -------------------------------------------------------- resume analyses */

export interface AnalysisScoreBreakdown {
  skills: number;
  experience: number;
  projects: number;
  education: number;
  certifications: number;
}

/** The full 8-category deterministic breakdown (each 0-100). */
export interface CategoryScoreBreakdown {
  technicalSkills: number;
  projects: number;
  experience: number;
  education: number;
  certifications: number;
  achievements: number;
  structure: number;
  roleRelevance: number;
}

export type ResumeRating = "Excellent" | "Good" | "Needs Improvement" | "Weak";

export type StudentStatus = "FINAL_YEAR" | "STUDENT" | "GRADUATE" | "UNKNOWN";

export interface ResumeAnalysis {
  _id: string;
  id: string;
  resumeId: string;
  candidateId: string;
  jobId: string | null;
  overallScore: number;
  fairhireScore: number;
  atsScore: number;
  skillScore: number;
  experienceScore: number;
  educationScore: number;
  projectScore: number;
  biasScore: number;
  breakdown: AnalysisScoreBreakdown | null;
  categoryScores: CategoryScoreBreakdown | null;
  rating: ResumeRating;
  jobReadiness: number;
  scoreVersion: string;
  calculatedAt: Date;
  department: string | null;
  degree: string | null;
  graduationYear: number | null;
  studentStatus: StudentStatus;
  skills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  biasFindings: string[];
  experienceYears: number;
  educationSummary: string | null;
  recommendation: string;
  explanation: string;
  engine: string;
  modelUsed: string | null;
  tokensUsed: number;
  processingTimeMs: number;
  internships: string[];
  achievements: string[];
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
  createdAt: Date;
}

export type NewAnalysis = Partial<Omit<ResumeAnalysis, "_id" | "id" | "createdAt">>;

/* ------------------------------------------------------------- career data */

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

export interface CareerRoadmap extends GovernanceColumns {
  _id: string;
  id: string;
  candidateId: string;
  targetRole: string;
  steps: RoadmapStep[];
  /** Dynamically derived % (0-100) from actual step statuses. */
  progress: number;
  createdAt: Date;
  updatedAt: Date;
}

export type NewCareerRoadmap = Partial<
  Omit<CareerRoadmap, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  candidateId: string;
  targetRole: string;
  steps: RoadmapStep[];
};

export interface JobMatch extends GovernanceColumns {
  _id: string;
  id: string;
  candidateId: string;
  jobId: string;
  companyId: string | null;
  companyName: string | null;
  jobTitle: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  relevantProjects: string[];
  relevantExperience: string;
  qualificationMatch: string | null;
  recommendations: string[];
  explanation: string;
  calculatedAt: Date;
}

export type NewJobMatch = Partial<
  Omit<JobMatch, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  candidateId: string;
  jobId: string;
  jobTitle: string;
  matchScore: number;
};

export type AssessmentType = "INITIAL" | "REASSESSMENT";

export interface AssessmentRecord extends GovernanceColumns {
  _id: string;
  id: string;
  candidateId: string;
  resumeId: string;
  assessmentType: AssessmentType;
  overallScore: number;
  resumeScore: number;
  jobReadiness: number;
  rating: ResumeRating;
  skillGap: string[];
  createdAt: Date;
}

export type NewAssessment = Partial<
  Omit<AssessmentRecord, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  candidateId: string;
  resumeId: string;
};

export type TrainingCourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export interface TrainingCourse {
  _id: string;
  id: string;
  name: string;
  description: string;
  skillsCovered: string[];
  duration: string;
  level: TrainingCourseLevel;
  content: string;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: Date;
  updatedAt: Date;
}

export type NewTrainingCourse = Partial<
  Omit<TrainingCourse, "_id" | "id" | "createdAt" | "updatedAt">
> & {
  name: string;
  skillsCovered: string[];
};

export type TrainingRecommendationStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export interface TrainingRecommendation {
  _id: string;
  id: string;
  candidateId: string;
  courseId: string;
  courseName: string;
  matchScore: number;
  matchedSkills: string[];
  reason: string;
  status: TrainingRecommendationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type NewTrainingRecommendation = Partial<
  Omit<TrainingRecommendation, "_id" | "id" | "createdAt" | "updatedAt">
> & {
  candidateId: string;
  courseId: string;
  courseName: string;
};

/* ------------------------------------------------------------------- jobs */

export interface Job extends GovernanceColumns {
  _id: string;
  id: string;
  companyId: string | null;
  /** Owning recruiter - stricter than the nullable audit default above. */
  createdBy: string;
  title: string;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  experienceRequired: number;
  educationLevel: string | null;
  employmentType: string;
  workMode: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  status: JobStatus;
}

export type NewJob = Partial<
  Omit<Job, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  title: string;
  description: string;
};

/* ----------------------------------------------------------- applications */

export interface Application extends GovernanceColumns {
  _id: string;
  id: string;
  jobId: string;
  candidateId: string;
  resumeId: string | null;
  analysisId: string | null;
  status: ApplicationStatus;
  matchScore: number;
  notes: string | null;
}

export type NewApplication = Partial<
  Omit<Application, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  jobId: string;
  candidateId: string;
};

/* ------------------------------------------------------------- interviews */

export interface InterviewQuestion {
  id: string;
  question: string;
  category: "Technical" | "Behavioral" | "System Design" | "Coding";
  difficulty: "Easy" | "Medium" | "Hard";
  expectedSignals?: string[];
}

export interface InterviewAnswer {
  questionId: string;
  answer: string;
  score: number;
  feedback: string;
}

export interface Interview {
  _id: string;
  id: string;
  candidateId: string;
  jobId: string | null;
  applicationId: string | null;
  role: string;
  status: InterviewStatus;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  overallScore: number;
  recommendation: string | null;
  feedback: string | null;
  engine: string;
  createdAt: Date;
  updatedAt: Date;
}

/* ------------------------------------------------------------------- chat */

export interface Chat {
  _id: string;
  id: string;
  userId: string;
  title: string;
  modelUsed: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  _id: string;
  id: string;
  chatId: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt: Date;
}

/* -------------------------------------------------------- digital profile */

export interface DigitalProfileRow {
  _id: string;
  id: string;
  candidateId: string;
  provider: DigitalProvider;
  handle: string;
  score: number;
  rawData: Record<string, unknown> | null;
  analysis: Record<string, unknown> | null;
  explanation: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DigitalScoreRow {
  _id: string;
  id: string;
  candidateId: string;
  resumeScore: number;
  githubScore: number;
  leetcodeScore: number;
  linkedinScore: number;
  portfolioScore: number;
  totalScore: number;
  updatedAt: Date;
}

/* ------------------------------------------------------------ hr profiles */

export interface HrPermissions {
  manageJobs: boolean;
  viewCandidates: boolean;
  scheduleInterviews: boolean;
  shortlistCandidates: boolean;
  viewAnalytics: boolean;
}

export const HR_DEFAULT_PERMISSIONS: HrPermissions = {
  manageJobs: true,
  viewCandidates: true,
  scheduleInterviews: true,
  shortlistCandidates: true,
  viewAnalytics: true,
};

export interface HrProfile extends GovernanceColumns {
  _id: string;
  id: string;
  userId: string;
  companyId: string | null;
  employeeId: string;
  department: string;
  designation: string;
  branch: string | null;
  officeLocation: string | null;
  joiningDate: Date | null;
  employmentType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN";
  reportingManager: string | null;
  permissions: HrPermissions;
  profilePhotoUrl: string | null;
  invitedAt: Date | null;
}

export type NewHrProfile = Partial<
  Omit<HrProfile, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
>;

/* -------------------------------------------------------- security tokens */

export type TokenPurpose = "PASSWORD_RESET" | "HR_INVITE";

/** Single-use, hashed tokens for password reset and HR invitation flows. */
export interface AuthToken {
  _id: string;
  id: string;
  userId: string;
  tokenHash: string;
  purpose: TokenPurpose;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

/* ------------------------------------------------------------ email queue */

export type EmailStatus = "QUEUED" | "SENT" | "FAILED";

export interface EmailOutboxRow {
  _id: string;
  id: string;
  recipient: string;
  subject: string;
  body: string;
  status: EmailStatus;
  provider: string | null;
  error: string | null;
  sentAt: Date | null;
  createdAt: Date;
}

/* --------------------------------------------------- observability entries */

export interface AiAgentLogRow {
  _id: string;
  id: string;
  agentName: string;
  userId: string | null;
  status: string;
  engine: string;
  modelUsed: string | null;
  inputSummary: string | null;
  outputSummary: string | null;
  tokensUsed: number;
  executionTimeMs: number;
  createdAt: Date;
}

export interface NotificationRow {
  _id: string;
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  link: string | null;
  read: boolean;
  createdAt: Date;
}

export interface AuditLogRow {
  _id: string;
  id: string;
  userId: string | null;
  action: string;
  collectionName: string | null;
  documentId: string | null;
  changes: Record<string, { from: unknown; to: unknown }> | null;
  ipAddress: string | null;
  device: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

/* -------------------------------------------------------- chart history */

export interface ChartHistory extends GovernanceColumns {
  _id: string;
  id: string;
  userId: string;
  role: UserRole;
  title: string;
  description: string | null;
  chartType: string;
  dashboard: "CANDIDATE" | "HR" | "SUPER_ADMIN" | "GENERAL";
  dateRange: string;
  filters: Record<string, unknown> | null;
  chartConfig: Record<string, unknown> | null;
  dataSnapshot: Record<string, unknown>[] | Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewChartHistory = Partial<
  Omit<ChartHistory, "_id" | "id" | "createdAt" | "updatedAt" | "isDeleted" | "deletedAt" | "version">
> & {
  userId: string;
  role: UserRole;
  title: string;
  chartType: string;
  dashboard: "CANDIDATE" | "HR" | "SUPER_ADMIN" | "GENERAL";
};

