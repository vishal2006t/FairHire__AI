import type { ClientSession, QueryFilter, Types } from "mongoose";
import { User, type UserDocument, type UserStatus } from "@/db/mongo/models/user.model";
import { assertVersion, diffDocuments, paginate, type PaginatedResult } from "@/db/mongo/repositories/base.repository";
import { ConflictError } from "@/lib/errors";
import type { UserRole } from "@/constants";

/**
 * USER REPOSITORY
 * The only module permitted to query the `users` collection.
 */

export interface UserFilters {
  role?: UserRole;
  status?: UserStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export const mongoUserRepository = {
  /**
   * Live lookup by email.
   *
   * The soft-delete plugin scopes this to `isDeleted: false`, which is what
   * prevents a deleted account from authenticating. `passwordHash` is opt-in
   * so ordinary reads can never leak it.
   */
  async findByEmail(email: string, options: { withPassword?: boolean } = {}): Promise<UserDocument | null> {
    const query = User.findOne({ email: email.toLowerCase() });
    if (options.withPassword) query.select("+passwordHash");
    return query.lean<UserDocument>().exec();
  },

  async findById(id: string | Types.ObjectId): Promise<UserDocument | null> {
    return User.findById(id).lean<UserDocument>().exec();
  },

  /** Includes soft-deleted documents - restore and administration only. */
  async findByIdIncludingDeleted(id: string | Types.ObjectId): Promise<UserDocument | null> {
    return User.findById(id).setOptions({ withDeleted: true }).lean<UserDocument>().exec();
  },

  async create(payload: Partial<UserDocument>, session?: ClientSession): Promise<UserDocument> {
    const [created] = await User.create([{ ...payload, email: payload.email?.toLowerCase() }], { session, ordered: true });
    return created!.toObject() as UserDocument;
  },

  /**
   * Updates a live user and returns the field diff for the audit trail.
   * Pass `expectedVersion` to reject a stale write with 409.
   */
  async update(
    id: string | Types.ObjectId,
    payload: Partial<UserDocument>,
    options: { expectedVersion?: number; actorId?: string | Types.ObjectId | null; session?: ClientSession } = {},
  ): Promise<{ user: UserDocument | null; changes: Record<string, { from: unknown; to: unknown }> }> {
    const current = await User.findById(id).exec();
    if (!current) return { user: null, changes: {} };
    assertVersion(current.version, options.expectedVersion, "account");

    const changes = diffDocuments(current.toObject() as unknown as Record<string, unknown>, payload as Record<string, unknown>);
    current.set({ ...payload, ...(options.actorId ? { updatedBy: options.actorId } : {}) });
    await current.save({ session: options.session });
    return { user: current.toObject() as UserDocument, changes };
  },

  /** Soft delete: retained and restorable; the user can no longer sign in. */
  async softDelete(id: string | Types.ObjectId, actorId?: string | Types.ObjectId | null): Promise<UserDocument | null> {
    const doc = await User.findById(id).exec();
    if (!doc) return null;
    doc.set({ isDeleted: true, deletedAt: new Date(), isActive: false, status: "INACTIVE", updatedBy: actorId ?? null });
    await doc.save();
    return doc.toObject() as UserDocument;
  },

  /**
   * Reverses a soft delete.
   *
   * The email uniqueness index is partial (live documents only), so the address
   * may have been re-registered while this account was deleted. Restoring blindly
   * would raise a raw E11000 duplicate-key error, so the conflict is detected
   * first and reported as an actionable 409.
   */
  async restore(id: string | Types.ObjectId, actorId?: string | Types.ObjectId | null): Promise<UserDocument | null> {
    const doc = await User.findById(id).setOptions({ withDeleted: true }).exec();
    if (!doc || !doc.isDeleted) return null;

    const liveHolder = await User.findOne({ email: doc.email }).select("_id").lean().exec();
    if (liveHolder) {
      throw new ConflictError(
        `Cannot restore this account: ${doc.email} is now used by an active account. Remove or rename that account first.`,
      );
    }

    doc.set({ isDeleted: false, deletedAt: null, isActive: true, status: "ACTIVE", updatedBy: actorId ?? null });
    await doc.save();
    return doc.toObject() as UserDocument;
  },

  async listDeleted(limit = 50): Promise<UserDocument[]> {
    return User.find({ isDeleted: true })
      .setOptions({ withDeleted: true })
      .sort({ deletedAt: -1 })
      .limit(limit)
      .lean<UserDocument[]>()
      .exec();
  },

  /** Irreversible erasure - data-subject requests only. */
  async purge(id: string | Types.ObjectId): Promise<void> {
    await User.deleteOne({ _id: id }).setOptions({ withDeleted: true }).exec();
  },

  async list(filters: UserFilters): Promise<PaginatedResult<UserDocument>> {
    const query: QueryFilter<UserDocument> = {};
    if (filters.role) query.role = filters.role;
    if (filters.status) query.status = filters.status;
    if (filters.search) {
      const term = new RegExp(filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      Object.assign(query, { $or: [{ name: term }, { email: term }] });
    }
    // Projection: the list view never needs the heavy or secret fields.
    return paginate(User, query, filters, { projection: { name: 1, email: 1, role: 1, status: 1, isActive: 1, createdAt: 1, version: 1 } });
  },

  /** Aggregation runs in the database, never by loading rows into memory. */
  async countByRole(): Promise<Record<string, number>> {
    const rows = await User.aggregate<{ _id: string; value: number }>([
      { $group: { _id: "$role", value: { $sum: 1 } } },
    ]).exec();
    return Object.fromEntries(rows.map((row) => [row._id, row.value]));
  },

  async touchLogin(id: string | Types.ObjectId): Promise<void> {
    await User.updateOne({ _id: id }, { $set: { lastLoginAt: new Date() } }).exec();
  },
};
