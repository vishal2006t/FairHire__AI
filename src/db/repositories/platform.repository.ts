import { getCollection } from "@/db/connection";
import {
  isDuplicateKey,
  newId,
  normalizeId,
  normalizeIds,
  type WriteOptions,
} from "@/db/repositories/base.repository";
import { logger } from "@/lib/logger";
import {
  COLLECTIONS,
  type AiAgentLogRow,
  type AuditLogRow,
  type DigitalProfileRow,
  type DigitalScoreRow,
  type Interview,
  type NotificationRow,
  type InterviewAnswer,
  type InterviewQuestion,
} from "@/db/schema";
import type { AiAgentName, DigitalProvider, InterviewStatus, NotificationType } from "@/constants";

const agentLogsColl = getCollection<AiAgentLogRow>(COLLECTIONS.aiAgentLogs);
const notificationsColl = getCollection<NotificationRow>(COLLECTIONS.notifications);
const auditLogsColl = getCollection<AuditLogRow>(COLLECTIONS.auditLogs);
const digitalProfilesColl = getCollection<DigitalProfileRow>(COLLECTIONS.digitalProfiles);
const digitalScoresColl = getCollection<DigitalScoreRow>(COLLECTIONS.digitalScores);
const interviewsColl = getCollection<Interview>(COLLECTIONS.interviews);
const usersColl = getCollection<{ _id: string; id: string; name: string; email: string; role: string }>(COLLECTIONS.users);

export const agentLogRepository = {
  async record(entry: {
    agentName: AiAgentName;
    userId?: string | null;
    status?: string;
    engine?: string;
    modelUsed?: string | null;
    inputSummary?: string;
    outputSummary?: string;
    tokensUsed?: number;
    executionTimeMs?: number;
  }): Promise<void> {
    const id = newId();
    const doc: AiAgentLogRow = {
      _id: id,
      id,
      agentName: entry.agentName,
      userId: entry.userId ?? null,
      status: entry.status ?? "SUCCESS",
      engine: entry.engine ?? "deterministic",
      modelUsed: entry.modelUsed ?? null,
      inputSummary: entry.inputSummary?.slice(0, 500) ?? null,
      outputSummary: entry.outputSummary?.slice(0, 900) ?? null,
      tokensUsed: entry.tokensUsed ?? 0,
      executionTimeMs: entry.executionTimeMs ?? 0,
      createdAt: new Date(),
    };
    await agentLogsColl.insertOne(doc);
  },

  async recent(limit = 25) {
    const docs = await agentLogsColl.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async usageByAgent() {
    const rows = await agentLogsColl
      .aggregate<{ _id: string; value: number }>([
        { $group: { _id: "$agentName", value: { $sum: 1 } } },
      ])
      .toArray();
    return rows.map((row) => ({ agent: row._id, value: Number(row.value) }));
  },

  async countAll(): Promise<number> {
    return agentLogsColl.countDocuments({});
  },
};

export const notificationRepository = {
  async create(
    payload: { userId: string; title: string; message: string; type?: NotificationType; link?: string },
    options: WriteOptions = {},
  ): Promise<void> {
    const id = newId();
    const doc: NotificationRow = {
      _id: id,
      id,
      userId: payload.userId,
      title: payload.title,
      message: payload.message,
      type: payload.type ?? "SYSTEM",
      link: payload.link ?? null,
      read: false,
      createdAt: new Date(),
    };
    await notificationsColl.insertOne(doc, options.session ? { session: options.session } : undefined);
  },

  async list(userId: string, limit = 25): Promise<NotificationRow[]> {
    const docs = await notificationsColl.find({ userId }).sort({ createdAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async markRead(id: string, userId: string): Promise<void> {
    await notificationsColl.updateOne({ _id: id, userId }, { $set: { read: true } });
  },

  async markAllRead(userId: string): Promise<void> {
    await notificationsColl.updateMany({ userId }, { $set: { read: true } });
  },

  async unreadCount(userId: string): Promise<number> {
    return notificationsColl.countDocuments({ userId, read: false });
  },
};

export interface AuditEntry {
  userId?: string | null;
  action: string;
  /** Logical collection the action targeted, e.g. "users". */
  collectionName?: string;
  /** Primary key of the affected document. */
  documentId?: string;
  /** Field-level diff produced by diffRecords() - sensitive values pre-masked. */
  changes?: Record<string, { from: unknown; to: unknown }>;
  ipAddress?: string;
  device?: string;
  metadata?: Record<string, unknown>;
}

export const auditRepository = {
  /** Append an immutable audit record. Never throws - an observability failure
   *  must not roll back the business operation that triggered it. */
  async record(payload: AuditEntry): Promise<void> {
    try {
      const id = newId();
      const doc: AuditLogRow = {
        _id: id,
        id,
        userId: payload.userId ?? null,
        action: payload.action,
        collectionName: payload.collectionName ?? null,
        documentId: payload.documentId ?? null,
        changes: payload.changes && Object.keys(payload.changes).length > 0 ? payload.changes : null,
        ipAddress: payload.ipAddress ?? null,
        device: payload.device?.slice(0, 250) ?? null,
        metadata: payload.metadata ?? null,
        createdAt: new Date(),
      };
      await auditLogsColl.insertOne(doc);
    } catch (error) {
      logger.error("audit.write_failed", {
        action: payload.action,
        message: error instanceof Error ? error.message : "unknown",
      });
    }
  },

  async recent(limit = 30) {
    const docs = await auditLogsColl.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  /** Full change history for one document. */
  async forDocument(collectionName: string, documentId: string, limit = 50) {
    const docs = await auditLogsColl
      .find({ collectionName, documentId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return normalizeIds(docs);
  },

  /** Audit trail joined with the acting user, for the CEO security console. */
  async recentWithActor(limit = 60) {
    const rows = await auditLogsColl
      .aggregate<AuditLogRow & { actor: { name: string; email: string; role: string }[] }>([
        { $sort: { createdAt: -1 } },
        { $limit: limit },
        { $lookup: { from: COLLECTIONS.users, localField: "userId", foreignField: "_id", as: "actor" } },
      ])
      .toArray();
    return rows.map((row) => ({
      id: row.id ?? row._id,
      action: row.action,
      collectionName: row.collectionName,
      documentId: row.documentId,
      changes: row.changes,
      ipAddress: row.ipAddress,
      device: row.device,
      createdAt: row.createdAt,
      actorName: row.actor[0]?.name ?? null,
      actorEmail: row.actor[0]?.email ?? null,
      actorRole: row.actor[0]?.role ?? null,
    }));
  },
};

export const digitalProfileRepository = {
  async upsert(payload: {
    candidateId: string;
    provider: DigitalProvider;
    handle: string;
    score: number;
    rawData: Record<string, unknown>;
    analysis: Record<string, unknown>;
    explanation: string;
  }): Promise<DigitalProfileRow> {
    const existing = await digitalProfilesColl.findOne({
      candidateId: payload.candidateId,
      provider: payload.provider,
    });

    if (existing) {
      const { value } = await digitalProfilesColl.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: {
            candidateId: payload.candidateId,
            provider: payload.provider,
            handle: payload.handle,
            score: payload.score,
            rawData: payload.rawData,
            analysis: payload.analysis,
            explanation: payload.explanation,
            updatedAt: new Date(),
          },
        },
        { returnDocument: "after", includeResultMetadata: true },
      );
      return normalizeId(value)!;
    }

    const id = newId();
    const now = new Date();
    const doc: DigitalProfileRow = {
      _id: id,
      id,
      candidateId: payload.candidateId,
      provider: payload.provider,
      handle: payload.handle,
      score: payload.score,
      rawData: payload.rawData,
      analysis: payload.analysis,
      explanation: payload.explanation,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await digitalProfilesColl.insertOne(doc);
      return doc;
    } catch (error) {
      if (isDuplicateKey(error)) {
        const found = await digitalProfilesColl.findOne({
          candidateId: payload.candidateId,
          provider: payload.provider,
        });
        if (found) {
          const { value } = await digitalProfilesColl.findOneAndUpdate(
            { _id: found._id },
            { $set: { ...doc, updatedAt: new Date() } },
            { returnDocument: "after", includeResultMetadata: true },
          );
          return normalizeId(value)!;
        }
      }
      throw error;
    }
  },

  async listForCandidate(candidateId: string): Promise<DigitalProfileRow[]> {
    const docs = await digitalProfilesColl.find({ candidateId }).toArray();
    return normalizeIds(docs);
  },

  async remove(candidateId: string, provider: DigitalProvider): Promise<void> {
    await digitalProfilesColl.deleteOne({ candidateId, provider });
  },
};

export const digitalScoreRepository = {
  async upsert(
    candidateId: string,
    scores: { resumeScore: number; githubScore: number; leetcodeScore: number; linkedinScore: number; portfolioScore: number; totalScore: number },
  ) {
    const existing = await digitalScoresColl.findOne({ candidateId });
    if (existing) {
      const { value } = await digitalScoresColl.findOneAndUpdate(
        { candidateId },
        { $set: { ...scores, updatedAt: new Date() } },
        { returnDocument: "after", includeResultMetadata: true },
      );
      return normalizeId(value)!;
    }
    const id = newId();
    const doc: DigitalScoreRow = { _id: id, id, candidateId, ...scores, updatedAt: new Date() };
    try {
      await digitalScoresColl.insertOne(doc);
      return doc;
    } catch (error) {
      if (isDuplicateKey(error)) {
        const found = await digitalScoresColl.findOne({ candidateId });
        if (found) {
          const { value } = await digitalScoresColl.findOneAndUpdate(
            { candidateId },
            { $set: { ...scores, updatedAt: new Date() } },
            { returnDocument: "after", includeResultMetadata: true },
          );
          return normalizeId(value)!;
        }
      }
      throw error;
    }
  },

  async find(candidateId: string) {
    const doc = await digitalScoresColl.findOne({ candidateId });
    return normalizeId(doc);
  },
};

export const interviewRepository = {
  async create(
    payload: {
      candidateId: string;
      jobId?: string | null;
      applicationId?: string | null;
      role: string;
      questions: InterviewQuestion[];
      engine: string;
    },
    options: WriteOptions = {},
  ): Promise<Interview> {
    const id = newId();
    const now = new Date();
    const doc: Interview = {
      _id: id,
      id,
      candidateId: payload.candidateId,
      jobId: payload.jobId ?? null,
      applicationId: payload.applicationId ?? null,
      role: payload.role,
      status: "CREATED",
      questions: payload.questions,
      answers: [],
      overallScore: 0,
      recommendation: null,
      feedback: null,
      engine: payload.engine,
      createdAt: now,
      updatedAt: now,
    };
    await interviewsColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async findById(id: string): Promise<Interview | null> {
    const doc = await interviewsColl.findOne({ _id: id });
    return normalizeId(doc);
  },

  async listForCandidate(candidateId: string): Promise<Interview[]> {
    const docs = await interviewsColl.find({ candidateId }).sort({ createdAt: -1 }).toArray();
    return normalizeIds(docs);
  },

  async saveAnswers(id: string, answers: InterviewAnswer[], status: InterviewStatus): Promise<Interview | null> {
    const { value } = await interviewsColl.findOneAndUpdate(
      { _id: id },
      { $set: { answers, status, updatedAt: new Date() } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(value);
  },

  async complete(id: string, payload: { overallScore: number; recommendation: string; feedback: string }): Promise<Interview | null> {
    const { value } = await interviewsColl.findOneAndUpdate(
      { _id: id },
      { $set: { ...payload, status: "COMPLETED", updatedAt: new Date() } },
      { returnDocument: "after", includeResultMetadata: true },
    );
    return normalizeId(value);
  },

  async countAll(): Promise<number> {
    return interviewsColl.countDocuments({});
  },
};

