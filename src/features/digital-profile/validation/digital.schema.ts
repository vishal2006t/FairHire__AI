import { z } from "zod";

export const githubSchema = z.object({
  username: z
    .string()
    .min(1, "GitHub username is required")
    .max(60)
    .transform((value) => value.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\/$/, "")),
});

export const leetcodeSchema = z.object({
  username: z
    .string()
    .min(1, "LeetCode username is required")
    .max(60)
    .transform((value) => value.trim().replace(/^https?:\/\/(www\.)?leetcode\.com\/(u\/)?/i, "").replace(/\/$/, "")),
});

export const portfolioSchema = z.object({ url: z.string().url("Enter a valid portfolio URL") });

export const linkedinSchema = z.object({
  profileUrl: z.string().url("Enter a valid LinkedIn URL").optional(),
  /** LinkedIn forbids scraping - candidates paste their own exported summary. */
  publicSummary: z.string().min(80, "Paste at least 80 characters from your public profile").max(20_000),
});
