import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { HrManagement } from "@/features/hr-management/components/hr-management";
import { authService } from "@/services/auth/auth.service";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "HR management · FairHire" };

/** CEO-only module. The edge middleware already blocks every other role. */
export default async function HrManagementPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/login");

  const { items, total } = await hrService.list({ limit: 50 });

  return (
    <div>
      <SectionHeading
        title="HR management"
        description="Only the CEO can provision recruiter accounts. HR users can never self-register."
      />
      <HrManagement initial={items} total={total} />
    </div>
  );
}
