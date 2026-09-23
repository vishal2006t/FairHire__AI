import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { ResumeWorkspace, type ResumeListItem } from "@/features/resume/components/resume-workspace";
import { authService } from "@/services/auth/auth.service";
import { resumeService } from "@/services/resume/resume.service";

export const dynamic = "force-dynamic";

export default async function ResumesPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const records = await resumeService.listForCandidate(session.sub);
  const resumes: ResumeListItem[] = records.map(({ resume, analysis }) => ({
    id: resume.id,
    fileName: resume.fileName,
    fileType: resume.fileType,
    revision: resume.revision,
    status: resume.status,
    usedOcr: resume.usedOcr,
    createdAt: resume.createdAt.toISOString(),
    fairhireScore: analysis?.fairhireScore ?? null,
    atsScore: analysis?.atsScore ?? null,
    biasSignals: analysis?.biasFindings.length ?? 0,
    recommendation: analysis?.recommendation ?? null,
    isBuiltResume: Boolean(resume.isBuiltResume),
  }));

  return (
    <div>
      <SectionHeading title="Resume intelligence" description="Every upload is anonymised, parsed and scored on merit signals only." />
      <ResumeWorkspace resumes={resumes} />
    </div>
  );
}
