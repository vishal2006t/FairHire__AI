import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { PipelineBoard, type PipelineCard } from "@/features/jobs/components/pipeline-board";
import { authService } from "@/services/auth/auth.service";
import { jobService } from "@/services/job/job.service";
import { hrPermissionsFor } from "@/middleware/permissions";
import { EmptyState } from "@/components/ui/feedback";
import type { ApplicationStatus } from "@/constants";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role === "CANDIDATE") redirect("/candidate");

  const permissions = await hrPermissionsFor(session);
  if (!permissions.viewCandidates) {
    return (
      <div>
        <SectionHeading title="Hiring pipeline" description="Restricted." />
        <EmptyState
          title="You cannot view the pipeline"
          description="Your administrator has not granted the view candidates permission for this account."
        />
      </div>
    );
  }

  const pipeline = await jobService.pipelineForRecruiter(session);
  const cards: PipelineCard[] = pipeline.applications.map((application) => ({
    id: application.id,
    jobId: application.jobId,
    jobTitle: application.jobTitle,
    status: application.status as ApplicationStatus,
    matchScore: application.matchScore,
    fairhireScore: application.fairhireScore,
    displayName: application.displayName,
    anonymous: application.anonymous,
    appliedAt: application.appliedAt,
  }));

  return (
    <div>
      <SectionHeading title="Hiring pipeline" description="Drag candidates between stages. Names unlock only after shortlisting." />
      <PipelineBoard cards={cards} />
    </div>
  );
}
