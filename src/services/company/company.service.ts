import { companyRepository, type CompanyWithStats } from "@/db/repositories/company.repository";
import { auditRepository } from "@/db/repositories/platform.repository";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { slugify } from "@/lib/utils";
import type { Company } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";

export interface CompanyInput {
  name: string;
  website?: string;
  industry?: string;
  employees?: number;
  logoUrl?: string;
}

/**
 * Multi-tenant company governance. Restricted to the CEO (SUPER_ADMIN); every
 * mutation is written to the audit trail.
 */
export const companyService = {
  async list(search?: string): Promise<CompanyWithStats[]> {
    return companyRepository.listWithStats(search);
  },

  async create(session: SessionPayload, input: CompanyInput): Promise<Company> {
    const slug = slugify(input.name);
    if (!slug) throw new ValidationError("Company name must contain at least one alphanumeric character.");
    if (await companyRepository.findBySlug(slug)) throw new ConflictError("A company with this name already exists.");

    const company = await companyRepository.create({
      name: input.name,
      slug,
      website: input.website || null,
      industry: input.industry || null,
      employees: input.employees ?? null,
      logoUrl: input.logoUrl || null,
    });
    await auditRepository.record({ userId: session.sub, action: "COMPANY_CREATED", metadata: { companyId: company.id, slug } });
    return company;
  },

  async update(session: SessionPayload, id: string, input: Partial<CompanyInput>): Promise<Company> {
    const existing = await companyRepository.findById(id);
    if (!existing) throw new NotFoundError("Company not found.");

    let slug = existing.slug;
    if (input.name && input.name !== existing.name) {
      slug = slugify(input.name);
      const clash = await companyRepository.findBySlug(slug);
      if (clash && clash.id !== id) throw new ConflictError("Another company already uses this name.");
    }

    const updated = await companyRepository.update(id, {
      ...(input.name ? { name: input.name, slug } : {}),
      ...(input.website !== undefined ? { website: input.website || null } : {}),
      ...(input.industry !== undefined ? { industry: input.industry || null } : {}),
      ...(input.employees !== undefined ? { employees: input.employees ?? null } : {}),
      ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl || null } : {}),
    });
    if (!updated) throw new NotFoundError("Company not found.");
    await auditRepository.record({ userId: session.sub, action: "COMPANY_UPDATED", metadata: { companyId: id } });
    return updated;
  },

  /**
   * Tenants holding members cannot be deleted - detach the HR accounts first so
   * recruiters are never orphaned by an accidental removal.
   */
  async remove(session: SessionPayload, id: string): Promise<void> {
    const existing = await companyRepository.findById(id);
    if (!existing) throw new NotFoundError("Company not found.");

    const members = await companyRepository.memberCount(id);
    if (members > 0) {
      throw new ValidationError(`This company still has ${members} member(s). Reassign or delete them before removing the company.`);
    }
    await companyRepository.remove(id, session.sub);
    await auditRepository.record({ userId: session.sub, action: "COMPANY_DELETED", metadata: { companyId: id } });
  },
};
