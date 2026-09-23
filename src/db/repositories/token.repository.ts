import { getCollection } from "@/db/connection";
import { newId, normalizeId, normalizeIds, type WriteOptions } from "@/db/repositories/base.repository";
import { COLLECTIONS, type AuthToken, type EmailOutboxRow, type TokenPurpose } from "@/db/schema";

const tokensColl = getCollection<AuthToken>(COLLECTIONS.authTokens);
const emailColl = getCollection<EmailOutboxRow>(COLLECTIONS.emailOutbox);

export { type TokenPurpose } from "@/db/schema";

export const tokenRepository = {
  /** A user may only hold one live token per purpose. */
  async issue(
    payload: { userId: string; tokenHash: string; purpose: TokenPurpose; expiresAt: Date },
    options: WriteOptions = {},
  ): Promise<AuthToken> {
    await tokensColl.deleteMany({ userId: payload.userId, purpose: payload.purpose });

    const id = newId();
    const doc: AuthToken = {
      _id: id,
      id,
      userId: payload.userId,
      tokenHash: payload.tokenHash,
      purpose: payload.purpose,
      expiresAt: payload.expiresAt,
      consumedAt: null,
      createdAt: new Date(),
    };
    await tokensColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async findUsable(tokenHash: string, purpose: TokenPurpose): Promise<AuthToken | null> {
    const doc = await tokensColl.findOne({
      tokenHash,
      purpose,
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    });
    return normalizeId(doc);
  },

  async consume(id: string): Promise<void> {
    await tokensColl.updateOne({ _id: id }, { $set: { consumedAt: new Date() } });
  },

  async purgeExpired(): Promise<void> {
    await tokensColl.deleteMany({ expiresAt: { $lt: new Date() } });
  },
};

export const emailRepository = {
  async queue(
    payload: { recipient: string; subject: string; body: string },
    options: WriteOptions = {},
  ): Promise<EmailOutboxRow> {
    const id = newId();
    const doc: EmailOutboxRow = {
      _id: id,
      id,
      recipient: payload.recipient,
      subject: payload.subject,
      body: payload.body,
      status: "QUEUED",
      provider: null,
      error: null,
      sentAt: null,
      createdAt: new Date(),
    };
    await emailColl.insertOne(doc, options.session ? { session: options.session } : undefined);
    return doc;
  },

  async markSent(id: string, provider: string): Promise<void> {
    await emailColl.updateOne({ _id: id }, { $set: { status: "SENT", provider, sentAt: new Date() } });
  },

  async markFailed(id: string, error: string): Promise<void> {
    await emailColl.updateOne({ _id: id }, { $set: { status: "FAILED", error: error.slice(0, 500) } });
  },

  async list(limit = 50): Promise<EmailOutboxRow[]> {
    const docs = await emailColl.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
    return normalizeIds(docs);
  },

  async statusCounts(): Promise<Record<string, number>> {
    const rows = await emailColl
      .aggregate<{ _id: string; value: number }>([
        { $group: { _id: "$status", value: { $sum: 1 } } },
      ])
      .toArray();
    return Object.fromEntries(rows.map((row) => [row._id, Number(row.value)]));
  },
};
