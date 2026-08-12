/**
 * Model registry.
 *
 * Importing this module registers every schema with Mongoose, which is required
 * before `syncIndexes()` or any `populate()` across collections.
 */
export * from "@/db/mongo/models/user.model";
export * from "@/db/mongo/models/company.model";
export * from "@/db/mongo/models/resume.model";
export * from "@/db/mongo/models/recruitment.model";
export * from "@/db/mongo/models/platform.model";
