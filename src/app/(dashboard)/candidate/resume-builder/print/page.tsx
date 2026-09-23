import { redirect } from "next/navigation";
import { authService } from "@/services/auth/auth.service";
import { resumeRepository } from "@/db/repositories/resume.repository";
import { ResumeSheet } from "@/features/resume-builder/components/resume-templates";
import { DEFAULT_RESUME_DATA, type ResumeBuilderInput } from "@/features/resume-builder/types";

export const dynamic = "force-dynamic";

export default async function ResumePrintPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; template?: string }>;
}) {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const { id, template: templateParam } = await searchParams;

  let resumeData: ResumeBuilderInput = DEFAULT_RESUME_DATA;
  let template = (templateParam as any) || "modern";

  if (id) {
    const existing = await resumeRepository.findById(id);
    if (existing && existing.candidateId === session.sub) {
      resumeData = {
        title: existing.title || "Resume",
        template: existing.template || "modern",
        personalInfo: existing.personalInfo || DEFAULT_RESUME_DATA.personalInfo,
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
      if (!templateParam && existing.template) {
        template = existing.template;
      }
    }
  }

  return (
    <div className="bg-white min-h-screen text-black p-0 m-0">
      <ResumeSheet data={resumeData} template={template} />
    </div>
  );
}
