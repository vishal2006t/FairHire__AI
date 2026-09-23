import { Schema, model, models, type Model } from "mongoose";
import { basePlugin, baseSchemaOptions, validators, type BaseDocumentFields } from "@/db/mongo/plugins/base.plugin";

/**
 * COMPANIES
 * ---------
 * Tenant boundary for multi-company SaaS. Scopes HR accounts and job postings.
 * Relationships : 1-N User | 1-N HrProfile | 1-N Job
 */
export interface CompanyDocument extends BaseDocumentFields {
  name: string;
  slug: string;
  logoUrl?: string | null;
  website?: string | null;
  industry?: string | null;
  employees?: number | null;
}

const companySchema = new Schema<CompanyDocument>(
  {
    name: {
      type: String,
      required: [true, "Company name is required."],
      trim: true,
      minlength: [2, "Company name must be at least 2 characters."],
      maxlength: [120, "Company name must not exceed 120 characters."],
    },
    slug: {
      type: String,
      required: [true, "Slug is required."],
      lowercase: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric words separated by hyphens."],
    },
    logoUrl: { type: String, default: null, validate: validators.httpUrl },
    website: { type: String, default: null, validate: validators.httpUrl },
    industry: { type: String, default: null, maxlength: [80, "Industry must not exceed 80 characters."] },
    employees: { type: Number, default: null, min: [0, "Employee count cannot be negative."], validate: validators.nonNegativeInt },
  },
  baseSchemaOptions,
);

companySchema.plugin(basePlugin);
companySchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { isDeleted: false }, name: "companies_slug_idx" });
companySchema.index({ name: "text" }, { name: "companies_name_text_idx" });
companySchema.index({ createdAt: -1 }, { name: "companies_created_at_idx" });

export const Company: Model<CompanyDocument> = models.Company ?? model<CompanyDocument>("Company", companySchema);
