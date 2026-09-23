import { z } from "zod";

export const companySchema = z.object({
  name: z.string().min(2, "Company name is too short").max(120),
  website: z.string().url("Enter a valid URL").optional().or(z.literal("")),
  industry: z.string().max(80).optional().or(z.literal("")),
  employees: z.coerce.number().int().min(0).max(5_000_000).optional(),
  logoUrl: z.string().url("Enter a valid image URL").optional().or(z.literal("")),
});

export const updateCompanySchema = companySchema.partial();
export type CompanyValues = z.infer<typeof companySchema>;
