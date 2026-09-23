import { Schema, model, models, type Model, type Types } from "mongoose";
import { basePlugin, baseSchemaOptions, validators, type BaseDocumentFields } from "@/db/mongo/plugins/base.plugin";

/**
 * NOTIFICATIONS - in-app activity feed.
 * Relationships : N-1 User
 */
export const NOTIFICATION_TYPES = ["SYSTEM", "INTERVIEW", "MESSAGE", "APPLICATION"] as const;

export interface NotificationDocument extends BaseDocumentFields {
  userId: Types.ObjectId;
  title: string;
  message: string;
  type: (typeof NOTIFICATION_TYPES)[number];
  link?: string | null;
  read: boolean;
}

const notificationSchema = new Schema<NotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: [true, "Title is required."], maxlength: 160 },
    message: { type: String, required: [true, "Message is required."], maxlength: 800 },
    type: { type: String, enum: { values: [...NOTIFICATION_TYPES], message: "`{VALUE}` is not a valid notification type." }, default: "SYSTEM" },
    link: { type: String, default: null },
    read: { type: Boolean, default: false },
  },
  baseSchemaOptions,
);

notificationSchema.plugin(basePlugin);
// Compound: the unread badge query - by user, unread first, newest first.
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 }, { name: "notifications_user_read_created_idx" });

export const Notification: Model<NotificationDocument> =
  models.Notification ?? model<NotificationDocument>("Notification", notificationSchema);

/**
 * AUDIT LOGS - immutable security trail.
 *
 * Append-only: the soft-delete plugin is disabled because an audit record must
 * never be hidden or removed. `changes` holds a field-level diff with secrets
 * already masked by the repository.
 */
export interface AuditLogDocument {
  _id: Types.ObjectId;
  userId?: Types.ObjectId | null;
  action: string;
  collectionName?: string | null;
  documentId?: string | null;
  changes?: Record<string, { from: unknown; to: unknown }> | null;
  ipAddress?: string | null;
  device?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    action: { type: String, required: [true, "Audit action is required."], maxlength: 120 },
    collectionName: { type: String, default: null, maxlength: 80 },
    documentId: { type: String, default: null },
    changes: { type: Schema.Types.Mixed, default: null },
    ipAddress: { type: String, default: null, maxlength: 64 },
    device: { type: String, default: null, maxlength: 250 },
    metadata: { type: Schema.Types.Mixed, default: null },
  },
  baseSchemaOptions,
);

auditLogSchema.plugin(basePlugin, { softDelete: false });
auditLogSchema.index({ createdAt: -1 }, { name: "audit_logs_created_idx" });
auditLogSchema.index({ userId: 1, createdAt: -1 }, { name: "audit_logs_user_created_idx" });
auditLogSchema.index({ collectionName: 1, documentId: 1, createdAt: -1 }, { name: "audit_logs_collection_doc_idx" });

export const AuditLog: Model<AuditLogDocument> = models.AuditLog ?? model<AuditLogDocument>("AuditLog", auditLogSchema);

/**
 * AI AGENT LOGS - per-invocation observability. Append-only.
 */
export interface AiAgentLogDocument {
  _id: Types.ObjectId;
  agentName: string;
  userId?: Types.ObjectId | null;
  status: string;
  engine: string;
  modelUsed?: string | null;
  inputSummary?: string | null;
  outputSummary?: string | null;
  tokensUsed: number;
  executionTimeMs: number;
  createdAt: Date;
  updatedAt: Date;
}

const aiAgentLogSchema = new Schema<AiAgentLogDocument>(
  {
    agentName: { type: String, required: true, maxlength: 60 },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    status: { type: String, default: "SUCCESS" },
    engine: { type: String, default: "deterministic" },
    modelUsed: { type: String, default: null },
    inputSummary: { type: String, default: null, maxlength: 500 },
    outputSummary: { type: String, default: null, maxlength: 900 },
    tokensUsed: { type: Number, default: 0, min: 0 },
    executionTimeMs: { type: Number, default: 0, min: 0 },
  },
  baseSchemaOptions,
);

aiAgentLogSchema.plugin(basePlugin, { softDelete: false });
aiAgentLogSchema.index({ agentName: 1, createdAt: -1 }, { name: "ai_agent_logs_agent_created_idx" });

export const AiAgentLog: Model<AiAgentLogDocument> =
  models.AiAgentLog ?? model<AiAgentLogDocument>("AiAgentLog", aiAgentLogSchema);

/**
 * AUTH TOKENS - single-use password reset / invitation tokens.
 *
 * Only the SHA-256 hash is stored, never the token itself. A TTL index lets
 * MongoDB expire documents automatically so stale tokens self-purge.
 */
export const TOKEN_PURPOSES = ["PASSWORD_RESET", "HR_INVITE"] as const;

export interface AuthTokenDocument {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  purpose: (typeof TOKEN_PURPOSES)[number];
  expiresAt: Date;
  consumedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const authTokenSchema = new Schema<AuthTokenDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, "Token hash must be a 64-character SHA-256 digest."],
      select: false,
    },
    purpose: { type: String, enum: { values: [...TOKEN_PURPOSES], message: "`{VALUE}` is not a valid token purpose." }, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

authTokenSchema.plugin(basePlugin, { softDelete: false });
authTokenSchema.index({ tokenHash: 1 }, { unique: true, name: "auth_tokens_hash_idx" });
authTokenSchema.index({ userId: 1, purpose: 1 }, { name: "auth_tokens_user_purpose_idx" });
// TTL: MongoDB removes the document once expiresAt passes - no cleanup job needed.
authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "auth_tokens_ttl_idx" });

export const AuthToken: Model<AuthTokenDocument> =
  models.AuthToken ?? model<AuthTokenDocument>("AuthToken", authTokenSchema);

/**
 * EMAIL OUTBOX - durable record of every outbound message.
 * Persisted before delivery so an invitation is never silently lost.
 */
export const EMAIL_STATUSES = ["QUEUED", "SENT", "FAILED"] as const;

export interface EmailOutboxDocument extends BaseDocumentFields {
  recipient: string;
  subject: string;
  body: string;
  status: (typeof EMAIL_STATUSES)[number];
  provider?: string | null;
  error?: string | null;
  sentAt?: Date | null;
}

const emailOutboxSchema = new Schema<EmailOutboxDocument>(
  {
    recipient: { type: String, required: true, lowercase: true, validate: validators.email },
    subject: { type: String, required: true, maxlength: 200 },
    body: { type: String, required: true },
    status: { type: String, enum: { values: [...EMAIL_STATUSES], message: "`{VALUE}` is not a valid email status." }, default: "QUEUED" },
    provider: { type: String, default: null },
    error: { type: String, default: null, maxlength: 500 },
    sentAt: { type: Date, default: null },
  },
  baseSchemaOptions,
);

emailOutboxSchema.plugin(basePlugin);
emailOutboxSchema.index({ status: 1, createdAt: -1 }, { name: "email_outbox_status_created_idx" });
emailOutboxSchema.index({ recipient: 1 }, { name: "email_outbox_recipient_idx" });

export const EmailOutbox: Model<EmailOutboxDocument> =
  models.EmailOutbox ?? model<EmailOutboxDocument>("EmailOutbox", emailOutboxSchema);

/**
 * DIGITAL PROFILES - verified proof of work (GitHub, LeetCode, portfolio, LinkedIn).
 */
export const DIGITAL_PROVIDERS = ["GITHUB", "LINKEDIN", "LEETCODE", "PORTFOLIO"] as const;

export interface DigitalProfileDocument extends BaseDocumentFields {
  candidateId: string;
  provider: (typeof DIGITAL_PROVIDERS)[number];
  handle: string;
  score: number;
  rawData?: Record<string, unknown> | null;
  analysis?: Record<string, unknown> | null;
  explanation?: string | null;
}

const digitalProfileSchema = new Schema<DigitalProfileDocument>(
  {
    candidateId: { type: String, ref: "User", required: true },
    provider: { type: String, enum: { values: [...DIGITAL_PROVIDERS], message: "`{VALUE}` is not a supported provider." }, required: true },
    handle: { type: String, required: true, maxlength: 200 },
    score: { type: Number, default: 0, min: 0, max: 100 },
    rawData: { type: Schema.Types.Mixed, default: null },
    analysis: { type: Schema.Types.Mixed, default: null },
    explanation: { type: String, default: null, maxlength: 2000 },
  },
  baseSchemaOptions,
);

digitalProfileSchema.plugin(basePlugin);
digitalProfileSchema.index(
  { candidateId: 1, provider: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false }, name: "digital_profiles_candidate_provider_idx" },
);

export const DigitalProfile: Model<DigitalProfileDocument> =
  models.DigitalProfile ?? model<DigitalProfileDocument>("DigitalProfile", digitalProfileSchema);

/**
 * CHATS + MESSAGES - AI assistant conversation memory.
 */
export const MESSAGE_ROLES = ["USER", "ASSISTANT", "SYSTEM"] as const;

export interface ChatDocument extends BaseDocumentFields {
  userId: Types.ObjectId;
  title: string;
  modelUsed?: string | null;
}

const chatSchema = new Schema<ChatDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, default: "New conversation", maxlength: 120 },
    modelUsed: { type: String, default: null },
  },
  baseSchemaOptions,
);
chatSchema.plugin(basePlugin);
chatSchema.index({ userId: 1, updatedAt: -1 }, { name: "chats_user_updated_idx" });
export const Chat: Model<ChatDocument> = models.Chat ?? model<ChatDocument>("Chat", chatSchema);

export interface ChatMessageDocument extends BaseDocumentFields {
  chatId: Types.ObjectId;
  role: (typeof MESSAGE_ROLES)[number];
  content: string;
}

const chatMessageSchema = new Schema<ChatMessageDocument>(
  {
    chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
    role: { type: String, enum: { values: [...MESSAGE_ROLES], message: "`{VALUE}` is not a valid message role." }, required: true },
    content: { type: String, required: [true, "Message content is required."], maxlength: 20000 },
  },
  baseSchemaOptions,
);
chatMessageSchema.plugin(basePlugin);
chatMessageSchema.index({ chatId: 1, createdAt: 1 }, { name: "chat_messages_chat_created_idx" });
export const ChatMessage: Model<ChatMessageDocument> =
  models.ChatMessage ?? model<ChatMessageDocument>("ChatMessage", chatMessageSchema);

/**
 * TRAINING COURSES - catalog of available courses (admin-managed).
 */
export const TRAINING_COURSE_LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export type TrainingCourseLevelType = (typeof TRAINING_COURSE_LEVELS)[number];

export interface TrainingCourseDocument extends BaseDocumentFields {
  name: string;
  title: string;
  description?: string | null;
  skillsCovered: string[];
  duration: string;
  level: TrainingCourseLevelType;
  content: string;
  status: "ACTIVE" | "ARCHIVED";
}

const trainingCourseSchema = new Schema<TrainingCourseDocument>(
  {
    name: { type: String, required: [true, "Course name is required."], maxlength: 160 },
    title: { type: String, default: "" },
    description: { type: String, default: null, maxlength: 2000 },
    skillsCovered: { type: [String], default: [], validate: { validator: (v: string[]) => v.length <= 80, message: "Too many skills." } },
    duration: { type: String, default: "0 weeks", maxlength: 60 },
    level: { type: String, enum: { values: [...TRAINING_COURSE_LEVELS], message: "`{VALUE}` is not a valid level." }, default: "BEGINNER" },
    content: { type: String, default: "", maxlength: 10000 },
    status: { type: String, enum: { values: ["ACTIVE", "ARCHIVED"], message: "`{VALUE}` is not a valid course status." }, default: "ACTIVE" },
  },
  baseSchemaOptions,
);

trainingCourseSchema.plugin(basePlugin);
trainingCourseSchema.index({ skillsCovered: 1 }, { name: "training_courses_skills_idx" });
trainingCourseSchema.index({ status: 1 }, { name: "training_courses_status_idx" });
trainingCourseSchema.index({ name: 1 }, { name: "training_courses_name_idx" });

export const TrainingCourse: Model<TrainingCourseDocument> =
  models.TrainingCourse ?? model<TrainingCourseDocument>("TrainingCourse", trainingCourseSchema);

/**
 * TRAINING RECOMMENDATIONS - courses recommended for a candidate.
 */
export type TrainingRecommendationStatusType = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export interface TrainingRecommendationDocument extends BaseDocumentFields {
  candidateId: string;
  courseId: Types.ObjectId;
  courseName: string;
  matchedSkills: string[];
  skillsCovered: string[];
  matchScore: number;
  reason: string;
  status: TrainingRecommendationStatusType;
}

const trainingRecommendationSchema = new Schema<TrainingRecommendationDocument>(
  {
    candidateId: { type: String, ref: "User", required: [true, "candidateId is required."] },
    courseId: { type: Schema.Types.ObjectId, ref: "TrainingCourse", required: [true, "courseId is required."] },
    courseName: { type: String, required: [true, "Course name is required."], maxlength: 160 },
    matchedSkills: { type: [String], default: [] },
    skillsCovered: { type: [String], default: [] },
    matchScore: { type: Number, default: 0, min: 0, max: 100 },
    reason: { type: String, default: "", maxlength: 1000 },
    status: { type: String, enum: { values: ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"], message: "`{VALUE}` is not a valid status." }, default: "NOT_STARTED" },
  },
  baseSchemaOptions,
);

trainingRecommendationSchema.plugin(basePlugin);
trainingRecommendationSchema.index({ candidateId: 1, courseId: 1 }, { name: "training_recs_candidate_course_idx" });
trainingRecommendationSchema.index({ candidateId: 1, status: 1 }, { name: "training_recs_candidate_status_idx" });

export const TrainingRecommendation: Model<TrainingRecommendationDocument> =
  models.TrainingRecommendation ?? model<TrainingRecommendationDocument>("TrainingRecommendation", trainingRecommendationSchema);

/**
 * ASSESSMENT HISTORY - immutable score snapshots (for reassessment).
 */
export interface AssessmentHistoryDocument extends BaseDocumentFields {
  candidateId: string;
  resumeId?: Types.ObjectId | null;
  score: number;
  rating: string;
  skillGap: string[];
  recommendation: string;
  notes?: string | null;
  previousScore?: number | null;
  scoreDelta?: number | null;
}

const assessmentHistorySchema = new Schema<AssessmentHistoryDocument>(
  {
    candidateId: { type: String, ref: "User", required: [true, "candidateId is required."] },
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", default: null },
    score: { type: Number, required: [true, "Score is required."], min: 0, max: 100 },
    rating: { type: String, default: "Needs Improvement", maxlength: 30 },
    skillGap: { type: [String], default: [] },
    recommendation: { type: String, default: "Needs Improvement", maxlength: 40 },
    notes: { type: String, default: null, maxlength: 2000 },
    previousScore: { type: Number, default: null, min: 0, max: 100 },
    scoreDelta: { type: Number, default: null },
  },
  baseSchemaOptions,
);

assessmentHistorySchema.plugin(basePlugin);
assessmentHistorySchema.index({ candidateId: 1, createdAt: -1 }, { name: "assessments_candidate_created_idx" });

export const AssessmentHistory: Model<AssessmentHistoryDocument> =
  models.AssessmentHistory ?? model<AssessmentHistoryDocument>("AssessmentHistory", assessmentHistorySchema);
