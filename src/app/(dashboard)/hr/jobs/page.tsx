import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { JobManager, type JobRow } from "@/features/jobs/components/job-manager";
import { authService } from "@/services/auth/auth.service";
import { jobService } from "@/services/job/job.service";
import { hrPermissionsFor } from "@/middleware/permissions";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function HrJobsPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role === "CANDIDATE") redirect("/candidate");

  const permissions = await hrPermissionsFor(session);
  if (!permissions.manageJobs) {
    return (
      <div>
        <SectionHeading title="Job management" description="Restricted." />
        <EmptyState
          title="You cannot manage jobs"
          description="Your administrator has not granted the manage jobs permission for this account."
        />
      </div>
    );
  }

  const { items } = await jobService.list({ createdBy: session.role === "HR" ? session.sub : undefined, limit: 60 });
  const jobs: JobRow[] = items.map((job) => ({
    id: job.id,
    title: job.title,
    status: job.status,
    requiredSkills: job.requiredSkills,
    experienceRequired: job.experienceRequired,
    workMode: job.workMode,
    applicationCount: job.applicationCount,
    createdAt: job.createdAt.toISOString(),
  }));

  return (
    <div>
      <SectionHeading title="Job management" description="Roles you own, with live application counts." />
      <JobManager jobs={jobs} />
    </div>
  );
}
