import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { JobsBoard, type ApplicationView, type JobCardView } from "@/features/jobs/components/jobs-board";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { authService } from "@/services/auth/auth.service";
import { jobService } from "@/services/job/job.service";

export const dynamic = "force-dynamic";

export default async function CandidateJobsPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const [{ items }, applications, analysis] = await Promise.all([
    jobService.list({ status: "PUBLISHED", limit: 60 }),
    jobService.applicationsForCandidate(session.sub),
    analysisRepository.latestForCandidate(session.sub),
  ]);

  const owned = new Set((analysis?.skills ?? []).map((skill) => skill.toLowerCase()));
  const appliedJobIds = new Set(applications.map((row) => row.job.id));

  const jobs: JobCardView[] = items.map((job) => {
    const required = job.requiredSkills.map((skill) => skill.toLowerCase());
    const matched = required.filter((skill) => owned.has(skill));
    return {
      id: job.id,
      title: job.title,
      description: job.description,
      requiredSkills: job.requiredSkills,
      experienceRequired: job.experienceRequired,
      workMode: job.workMode,
      employmentType: job.employmentType,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      matchScore: required.length ? Math.round((matched.length / required.length) * 100) : 50,
      applied: appliedJobIds.has(job.id),
      createdAt: job.createdAt.toISOString(),
    };
  });

  const applicationViews: ApplicationView[] = applications.map((row) => ({
    id: row.application.id,
    jobTitle: row.job.title,
    status: row.application.status,
    matchScore: row.application.matchScore,
    createdAt: row.application.createdAt.toISOString(),
  }));

  return (
    <div>
      <SectionHeading title="Open roles" description="Match percentages are computed from your evidenced skills only." />
      <JobsBoard jobs={jobs.sort((a, b) => b.matchScore - a.matchScore)} applications={applicationViews} />
    </div>
  );
}
