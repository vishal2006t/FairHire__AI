import { z } from "zod";

export const analyzeResumeSchema = z.object({
  resumeId: z.string().uuid("A valid resume id is required"),
  jobId: z.string().uuid().optional(),
  jobDescription: z.string().max(8000).optional(),
});

export const pastedResumeSchema = z.object({
  fileName: z.string().min(2).max(160).default("pasted-resume.txt"),
  content: z.string().min(120, "Paste at least 120 characters of resume content").max(60_000),
  jobId: z.string().uuid().optional(),
});

export type AnalyzeResumeInput = z.infer<typeof analyzeResumeSchema>;
