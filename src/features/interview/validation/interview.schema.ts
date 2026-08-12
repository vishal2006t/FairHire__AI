import { z } from "zod";

export const createInterviewSchema = z.object({
  role: z.string().min(2).max(120).default("Software Engineer"),
  jobId: z.string().uuid().optional(),
  focusSkills: z.array(z.string().min(1).max(60)).max(20).default([]),
  questionCount: z.number().int().min(3).max(10).default(5),
});

export const answerInterviewSchema = z.object({
  answers: z
    .array(z.object({ questionId: z.string().min(1), answer: z.string().min(1).max(6000) }))
    .min(1, "Answer at least one question"),
});
