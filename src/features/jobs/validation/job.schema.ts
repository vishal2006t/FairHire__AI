import { z } from "zod";
import { APPLICATION_STATUSES, JOB_STATUSES } from "@/constants";

export const jobSchema = z.object({
  title: z.string().min(3, "Title is too short").max(140),
  description: z.string().min(40, "Describe the role in at least 40 characters").max(8000),
  requiredSkills: z.array(z.string().min(1).max(60)).min(1, "Add at least one required skill").max(40),
  niceToHaveSkills: z.array(z.string().min(1).max(60)).max(40).default([]),
  experienceRequired: z.number().min(0).max(40).default(0),
  educationLevel: z.string().max(120).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"]).default("FULL_TIME"),
  workMode: z.enum(["REMOTE", "HYBRID", "ONSITE"]).default("REMOTE"),
  salaryMin: z.number().int().min(0).max(10_000_000).optional(),
  salaryMax: z.number().int().min(0).max(10_000_000).optional(),
  currency: z.string().min(1).max(6).default("USD"),
  status: z.enum(JOB_STATUSES).default("PUBLISHED"),
});

export const applicationSchema = z.object({
  jobId: z.string().uuid(),
  resumeId: z.string().uuid().optional(),
});

export const applicationStatusSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(APPLICATION_STATUSES),
  notes: z.string().max(1000).optional(),
});

export type JobInput = z.infer<typeof jobSchema>;
