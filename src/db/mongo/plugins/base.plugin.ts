import { Schema, type Query, type Types } from "mongoose";

/**
 * Governance plugin applied to EVERY collection.
 *
 * Guarantees, in one place, the columns and behaviour the enterprise standard
 * requires — so a new collection cannot accidentally ship without them:
 *
 *  - createdAt / updatedAt : automatic timestamps
 *  - createdBy / updatedBy : attribution for the audit trail
 *  - isDeleted / deletedAt : soft delete, with deleted docs hidden from reads
 *  - version               : optimistic concurrency token (Mongoose versionKey)
 *  - toJSON transform      : strips secrets and internal fields from responses
 */

export interface BaseDocumentFields {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  version: number;
}

/** Field names whose values must never leave the server. */
const SECRET_FIELDS = ["passwordHash", "tokenHash", "password", "secret", "apiKey"];

/** Read operations that must be scoped to live documents by default. */
const READ_OPERATIONS = [
  "find",
  "findOne",
  "findOneAndUpdate",
  "findOneAndDelete",
  "findOneAndReplace",
  "countDocuments",
  "updateOne",
  "updateMany",
  "distinct",
] as const;

export interface BasePluginOptions {
  /** Set false for append-only collections such as audit logs. */
  softDelete?: boolean;
}

export function basePlugin(schema: Schema, options: BasePluginOptions = {}): void {
  const softDelete = options.softDelete !== false;

  schema.add({
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    ...(softDelete
      ? {
          isDeleted: { type: Boolean, default: false, index: true },
          deletedAt: { type: Date, default: null },
        }
      : {}),
  });

  if (softDelete) {
    /**
     * Soft-delete read guard.
     *
     * Every read is scoped to live documents unless the caller explicitly opts
     * in with `.setOptions({ withDeleted: true })`. This is the security-critical
     * behaviour: without it a soft-deleted user would still be found by
     * `findOne({ email })` and could authenticate.
     */
    for (const operation of READ_OPERATIONS) {
      schema.pre(operation, function (this: Query<unknown, unknown>) {
        if (this.getOptions().withDeleted === true) return;
        const filter = this.getFilter();
        if (filter.isDeleted === undefined) this.where({ isDeleted: false });
      });
    }

    // Aggregation bypasses query middleware, so the stage is injected manually.
    schema.pre("aggregate", function () {
      const pipeline = this.pipeline();
      const first = pipeline[0] as unknown as Record<string, unknown> | undefined;
      const optedIn = first && "$match" in first && (first.$match as Record<string, unknown>).withDeleted === true;
      if (optedIn) {
        delete (first.$match as Record<string, unknown>).withDeleted;
        return;
      }
      pipeline.unshift({ $match: { isDeleted: false } });
    });

    /** Marks a document deleted while retaining it for restore and audit. */
    schema.methods.softDelete = function (actorId?: Types.ObjectId | string | null) {
      this.isDeleted = true;
      this.deletedAt = new Date();
      if (actorId) this.updatedBy = actorId;
      return this.save();
    };

    /** Reverses a soft delete. */
    schema.methods.restore = function (actorId?: Types.ObjectId | string | null) {
      this.isDeleted = false;
      this.deletedAt = null;
      if (actorId) this.updatedBy = actorId;
      return this.save();
    };
  }

  /**
   * Response hygiene.
   * `_id` is exposed as `id`; internal and secret fields are removed so a
   * password hash can never reach a client through an accidental `res.json(doc)`.
   */
  schema.set("toJSON", {
    virtuals: true,
    transform(_doc, ret: Record<string, unknown>) {
      ret.id = String(ret._id);
      delete ret._id;
      for (const field of SECRET_FIELDS) delete ret[field];
      return ret;
    },
  });

  schema.set("toObject", { virtuals: true });
}

/**
 * Standard schema options.
 *
 * `optimisticConcurrency` makes Mongoose include the current `version` in the
 * update filter and increment it on save; a concurrent write therefore fails
 * with a VersionError instead of silently overwriting newer data.
 */
export const baseSchemaOptions = {
  timestamps: true,
  versionKey: "version" as const,
  optimisticConcurrency: true,
  strict: true,
  minimize: false,
};

/** Reusable validators shared across collections. */
export const validators = {
  email: {
    validator: (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value),
    message: (props: { value: string }) => `"${props.value}" is not a valid email address.`,
  },
  httpUrl: {
    validator: (value: string | null | undefined) => !value || /^https?:\/\/.+/i.test(value),
    message: (props: { value: string }) => `"${props.value}" must be an http(s) URL.`,
  },
  /** Rejects a range where the lower bound exceeds the upper bound. */
  nonNegativeInt: {
    validator: (value: number | null | undefined) => value === null || value === undefined || (Number.isInteger(value) && value >= 0),
    message: "Value must be a non-negative whole number.",
  },
};
