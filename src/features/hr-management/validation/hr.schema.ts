import { z } from "zod";

const permissionsSchema = z
  .object({
    manageJobs: z.boolean(),
    viewCandidates: z.boolean(),
    scheduleInterviews: z.boolean(),
    shortlistCandidates: z.boolean(),
    viewAnalytics: z.boolean(),
  })
  .partial();

export const HR_STATUSES = ["ACTIVE", "SUSPENDED", "INACTIVE"] as const;
export const HR_EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"] as const;

export const createHrSchema = z.object({
  fullName: z.string().min(2, "Full name is too short").max(80),
  email: z.string().email("Enter a valid official company email"),
  phone: z.string().min(6).max(24).optional().or(z.literal("")),
  department: z.string().min(2, "Department is required").max(80),
  designation: z.string().min(2, "Designation is required").max(80),
  branch: z.string().max(80).optional().or(z.literal("")),
  officeLocation: z.string().max(120).optional().or(z.literal("")),
  joiningDate: z.string().max(40).optional().or(z.literal("")),
  employmentType: z.enum(HR_EMPLOYMENT_TYPES).default("FULL_TIME"),
  reportingManager: z.string().max(80).optional().or(z.literal("")),
  permissions: permissionsSchema.optional(),
  status: z.enum(HR_STATUSES).default("ACTIVE"),
  profilePhotoUrl: z.string().url("Enter a valid image URL").optional().or(z.literal("")),
  companyName: z.string().max(120).optional().or(z.literal("")),
  sendInvite: z.boolean().default(true),
});

export const updateHrSchema = createHrSchema.omit({ email: true, sendInvite: true }).partial();

export const hrStatusSchema = z.object({ status: z.enum(HR_STATUSES) });

export const hrListQuerySchema = z.object({
  search: z.string().max(120).optional(),
  department: z.string().max(80).optional(),
  status: z.enum(HR_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateHrValues = z.infer<typeof createHrSchema>;
export type UpdateHrValues = z.infer<typeof updateHrSchema>;
