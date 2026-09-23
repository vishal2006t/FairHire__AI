import { redirect } from "next/navigation";
import { authService } from "@/services/auth/auth.service";
import { resumeService } from "@/services/resume/resume.service";
import { jobRepository } from "@/db/repositories/job.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { resumeRepository } from "@/db/repositories/resume.repository";
import { resumeBuilderService } from "@/services/resume/resume-builder.service";
import { ResumeBuilderView } from "@/features/resume-builder/components/resume-builder-view";
import type { ResumeBuilderInput } from "@/features/resume-builder/types";

export const dynamic = "force-dynamic";

export default async function ResumeBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; importResumeId?: string }>;
}) {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const { id, importResumeId } = await searchParams;

  const user = await userRepository.findById(session.sub);
  const profile = await userRepository.findProfile(session.sub);

  let initialData: ResumeBuilderInput | null = null;
  let existingResumeId: string | null = null;

  if (id) {
    const existing = await resumeRepository.findById(id);
    if (existing && existing.candidateId === session.sub && existing.isBuiltResume) {
      existingResumeId = existing.id;
      initialData = {
        title: existing.title || "My Resume",
        template: existing.template || "modern",
        personalInfo: existing.personalInfo || {
          fullName: user?.name || "",
          email: user?.email || "",
          phone: user?.phone || "",
          professionalTitle: profile?.professionalTitle || "",
          location: "",
        },
        summary: existing.summary || "",
        education: existing.education || [],
        skills: existing.skills || [],
        projects: existing.projects || [],
        experience: existing.experience || [],
        certifications: existing.certifications || [],
        achievements: existing.achievements || [],
        languages: existing.languages || [],
        optionalSections: existing.optionalSections,
      };
    }
  } else if (importResumeId) {
    try {
      initialData = await resumeBuilderService.fromParsedResume(session.sub, importResumeId);
    } catch {
      // fallback
    }
  }

  // Load candidate's existing parsed resumes for quick import
  const candidateResumes = await resumeService.listForCandidate(session.sub);
  const parsedResumes = candidateResumes.map(({ resume }) => ({
    id: resume.id,
    fileName: resume.fileName,
    revision: resume.revision,
    status: resume.status,
    createdAt: resume.createdAt.toISOString(),
  }));

  // Load active platform jobs for "Optimize for Job"
  const jobsList = await jobRepository.list({ status: "PUBLISHED", limit: 30 });
  const platformJobs = jobsList.items.map((j) => ({
    id: j.id,
    title: j.title,
    companyName: undefined,
  }));

  return (
    <ResumeBuilderView
      initialData={initialData}
      existingResumeId={existingResumeId}
      parsedResumes={parsedResumes}
      platformJobs={platformJobs}
      userProfileName={user?.name || ""}
      userEmail={user?.email || ""}
    />
  );
}
