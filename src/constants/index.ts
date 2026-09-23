/** Global, non-configurable domain constants. */
export const USER_ROLES = ["CANDIDATE", "HR", "ADMIN", "SUPER_ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const RESUME_STATUSES = ["UPLOADED", "PROCESSING", "COMPLETED", "FAILED"] as const;
export type ResumeStatus = (typeof RESUME_STATUSES)[number];

export const APPLICATION_STATUSES = [
  "APPLIED",
  "SCREENING",
  "SHORTLISTED",
  "INTERVIEW",
  "FINAL_REVIEW",
  "SELECTED",
  "REJECTED",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const JOB_STATUSES = ["DRAFT", "PUBLISHED", "CLOSED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const INTERVIEW_STATUSES = ["CREATED", "IN_PROGRESS", "COMPLETED"] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const NOTIFICATION_TYPES = ["SYSTEM", "INTERVIEW", "MESSAGE", "APPLICATION"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const DIGITAL_PROVIDERS = ["GITHUB", "LINKEDIN", "LEETCODE", "PORTFOLIO"] as const;
export type DigitalProvider = (typeof DIGITAL_PROVIDERS)[number];

export const AI_AGENTS = [
  "ResumeAgent",
  "SkillAgent",
  "BiasAgent",
  "RecommendationAgent",
  "InterviewAgent",
  "CareerAgent",
  "ChatAgent",
  "DigitalProfileAgent",
] as const;
export type AiAgentName = (typeof AI_AGENTS)[number];

export const MESSAGE_ROLES = ["USER", "ASSISTANT", "SYSTEM"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

/** Attributes that must never influence an evaluation. */
export const PROTECTED_ATTRIBUTES = [
  "name",
  "gender",
  "age",
  "date of birth",
  "religion",
  "photo",
  "address",
  "nationality",
  "marital status",
  "caste",
  "race",
  "location",
  "college ranking",
] as const;

/**
 * Landing route per role, resolved server side after authentication.
 * `ADMIN` is a reserved role with no workspace provisioned yet - it resolves to
 * the no-access page so the user gets a clear explanation instead of being
 * redirected into an area the authorisation layer will reject.
 */
export const DASHBOARD_HOME: Record<UserRole, string> = {
  CANDIDATE: "/candidate",
  HR: "/hr",
  ADMIN: "/403",
  SUPER_ADMIN: "/admin",
};
