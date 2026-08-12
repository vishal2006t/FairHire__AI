import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { CompanyManager, type CompanyView } from "@/features/companies/components/company-manager";
import { authService } from "@/services/auth/auth.service";
import { companyService } from "@/services/company/company.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Companies · FairHire" };

export default async function CompaniesPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/login");

  const companies = await companyService.list();
  const rows: CompanyView[] = companies.map((company) => ({
    id: company.id,
    name: company.name,
    slug: company.slug,
    website: company.website,
    industry: company.industry,
    employees: company.employees,
    logoUrl: company.logoUrl,
    hrCount: company.hrCount,
    jobCount: company.jobCount,
    createdAt: company.createdAt.toISOString(),
  }));

  return (
    <div>
      <SectionHeading title="Company management" description="Tenants that scope recruiter accounts and job postings." />
      <CompanyManager initial={rows} />
    </div>
  );
}
