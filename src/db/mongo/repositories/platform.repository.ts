import type { Types } from "mongoose";
import {
  AiAgentLog,
  AuditLog,
  AuthToken,
  EmailOutbox,
  Notification,
  type AuditLogDocument,
  type EmailOutboxDocument,
  type NotificationDocument,
} from "@/db/mongo/models/platform.model";
import { logger } from "@/lib/logger";

/** NOTIFICATION REPOSITORY */
export const mongoNotificationRepository = {
  async create(payload: Partial<NotificationDocument>): Promise<void> {
    await Notification.create(payload);
  },

  async list(userId: string | Types.ObjectId, limit = 25): Promise<NotificationDocument[]> {
    return Notification.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean<NotificationDocument[]>().exec();
  },

  async unreadCount(userId: string | Types.ObjectId): Promise<number> {
    return Notification.countDocuments({ userId, read: false }).exec();
  },

  async markAllRead(userId: string | Types.ObjectId): Promise<void> {
    await Notification.updateMany({ userId, read: false }, { $set: { read: true } }).exec();
  },
};

/**
 * AUDIT REPOSITORY - append-only security trail.
 */
export interface AuditEntry {
  userId?: string | Types.ObjectId | null;
  action: string;
  collectionName?: string;
  documentId?: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
  ipAddress?: string;
  device?: string;
  metadata?: Record<string, unknown>;
}

export const mongoAuditRepository = {
  /**
   * Writes an audit record. Never throws: losing observability must not roll
   * back or block the business operation that triggered it.
   */
  async record(entry: AuditEntry): Promise<void> {
    try {
      await AuditLog.create({
        userId: entry.userId ?? null,
        action: entry.action,
        collectionName: entry.collectionName ?? null,
        documentId: entry.documentId ?? null,
        changes: entry.changes && Object.keys(entry.changes).length > 0 ? entry.changes : null,
        ipAddress: entry.ipAddress ?? null,
        device: entry.device?.slice(0, 250) ?? null,
        metadata: entry.metadata ?? null,
      });
    } catch (error) {
      logger.error("audit.write_failed", { action: entry.action, message: error instanceof Error ? error.message : "unknown" });
    }
  },

  async recent(limit = 60): Promise<AuditLogDocument[]> {
    return AuditLog.find({}).sort({ createdAt: -1 }).limit(limit).lean<AuditLogDocument[]>().exec();
  },

  /** Full change history for one document. */
  async forDocument(collectionName: string, documentId: string, limit = 50): Promise<AuditLogDocument[]> {
    return AuditLog.find({ collectionName, documentId }).sort({ createdAt: -1 }).limit(limit).lean<AuditLogDocument[]>().exec();
  },
};

/** EMAIL OUTBOX REPOSITORY */
export const mongoEmailRepository = {
  async queue(payload: { recipient: string; subject: string; body: string }): Promise<EmailOutboxDocument> {
    const created = await EmailOutbox.create(payload);
    return created.toObject() as EmailOutboxDocument;
  },

  async markSent(id: string | Types.ObjectId, provider: string): Promise<void> {
    await EmailOutbox.updateOne({ _id: id }, { $set: { status: "SENT", provider, sentAt: new Date() } }).exec();
  },

  async markFailed(id: string | Types.ObjectId, error: string): Promise<void> {
    await EmailOutbox.updateOne({ _id: id }, { $set: { status: "FAILED", error: error.slice(0, 500) } }).exec();
  },

  async list(limit = 50): Promise<EmailOutboxDocument[]> {
    return EmailOutbox.find({}).sort({ createdAt: -1 }).limit(limit).lean<EmailOutboxDocument[]>().exec();
  },
};

/** AUTH TOKEN REPOSITORY - single-use, hashed, TTL-expired. */
export const mongoTokenRepository = {
  async issue(payload: { userId: string | Types.ObjectId; tokenHash: string; purpose: "PASSWORD_RESET" | "HR_INVITE"; expiresAt: Date }) {
    // One live token per user per purpose.
    await AuthToken.deleteMany({ userId: payload.userId, purpose: payload.purpose }).exec();
    return AuthToken.create(payload);
  },

  async findUsable(tokenHash: string, purpose: "PASSWORD_RESET" | "HR_INVITE") {
    return AuthToken.findOne({ tokenHash, purpose, consumedAt: null, expiresAt: { $gt: new Date() } })
      .select("+tokenHash")
      .exec();
  },

  async consume(id: string | Types.ObjectId): Promise<void> {
    await AuthToken.updateOne({ _id: id }, { $set: { consumedAt: new Date() } }).exec();
  },
};

/** AI AGENT LOG REPOSITORY - per-invocation observability. */
export const mongoAgentLogRepository = {
  async record(entry: {
    agentName: string;
    userId?: string | Types.ObjectId | null;
    status?: string;
    engine?: string;
    modelUsed?: string | null;
    tokensUsed?: number;
    executionTimeMs?: number;
  }): Promise<void> {
    try {
      await AiAgentLog.create(entry);
    } catch (error) {
      logger.warn("agent_log.write_failed", { message: error instanceof Error ? error.message : "unknown" });
    }
  },

  async usageByAgent(): Promise<{ agent: string; value: number }[]> {
    const rows = await AiAgentLog.aggregate<{ _id: string; value: number }>([
      { $group: { _id: "$agentName", value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]).exec();
    return rows.map((row) => ({ agent: row._id, value: row.value }));
  },

  async countAll(): Promise<number> {
    return AiAgentLog.countDocuments({}).exec();
  },
};
