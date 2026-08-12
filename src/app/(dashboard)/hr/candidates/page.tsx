import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { CandidateSearch } from "@/features/jobs/components/candidate-search";
import { authService } from "@/services/auth/auth.service";
import { jobService } from "@/services/job/job.service";
import { hrPermissionsFor } from "@/middleware/permissions";
import { EmptyState } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function HrCandidatesPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role === "CANDIDATE") redirect("/candidate");

  const permissions = await hrPermissionsFor(session);
  if (!permissions.viewCandidates) {
    return (
      <div>
        <SectionHeading title="Candidate search" description="Restricted." />
        <EmptyState
          title="You cannot view candidates"
          description="Your administrator has not granted the view candidates permission for this account."
        />
      </div>
    );
  }

  const [candidates, { items: jobs }] = await Promise.all([
    jobService.rankCandidates({ limit: 40 }),
    jobService.list({ createdBy: session.role === "HR" ? session.sub : undefined, limit: 50 }),
  ]);

  return (
    <div>
      <SectionHeading title="Candidate search" description="Identity stays hidden until you shortlist. Ranking uses merit signals only." />
      <CandidateSearch initial={candidates} jobs={jobs.map((job) => ({ id: job.id, title: job.title }))} />
    </div>
  );
}
