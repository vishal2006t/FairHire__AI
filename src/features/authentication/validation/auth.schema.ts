import { z } from "zod";

const passwordRule = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");

/** Public registration is limited to candidates - see auth.service.register. */
export const registerSchema = z.object({
  name: z.string().min(2, "Name is too short").max(80),
  email: z.string().email("Enter a valid email"),
  password: passwordRule,
});

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordRule,
});

export const profileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  phone: z.string().max(24).optional(),
  professionalTitle: z.string().max(120).optional(),
  summary: z.string().max(2000).optional(),
  skills: z.array(z.string().min(1).max(60)).max(80).optional(),
  experienceYears: z.number().min(0).max(60).optional(),
  certifications: z.array(z.string().max(160)).max(40).optional(),
  education: z
    .array(z.object({ degree: z.string().max(120), field: z.string().max(120).optional(), institution: z.string().max(160).optional(), year: z.string().max(12).optional() }))
    .max(20)
    .optional(),
  projects: z
    .array(z.object({ name: z.string().max(140), description: z.string().max(1200).optional(), technologies: z.array(z.string().max(60)).max(30).optional(), url: z.string().url().optional() }))
    .max(30)
    .optional(),
  portfolioUrl: z.string().url().optional().or(z.literal("")),
  githubUrl: z.string().url().optional().or(z.literal("")),
  linkedinUrl: z.string().url().optional().or(z.literal("")),
  leetcodeUrl: z.string().url().optional().or(z.literal("")),
  openToWork: z.boolean().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
