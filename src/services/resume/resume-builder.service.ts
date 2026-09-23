import { newId } from "@/db/repositories/base.repository";
import { jobRepository } from "@/db/repositories/job.repository";
import { analysisRepository, resumeRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { extractSkills } from "@/services/ai/deterministic/resume-engine";
import { openRouterService } from "@/services/ai/openrouter.service";
import type {
  Resume,
  ResumeAchievementItem,
  ResumeCertificationItem,
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumeLanguageItem,
  ResumeOptionalSections,
  ResumePersonalInfo,
  ResumeProjectItem,
  ResumeSkillCategory,
  ResumeTemplateId,
} from "@/db/schema";

export interface ResumeBuilderInput {
  title?: string;
  template?: ResumeTemplateId;
  personalInfo: ResumePersonalInfo;
  summary: string;
  education: ResumeEducationItem[];
  skills: ResumeSkillCategory[];
  projects: ResumeProjectItem[];
  experience: ResumeExperienceItem[];
  certifications: ResumeCertificationItem[];
  achievements: ResumeAchievementItem[];
  languages: ResumeLanguageItem[];
  optionalSections?: ResumeOptionalSections;
}

export interface JobOptimizationResult {
  jobTitle: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  suggestions: string[];
}

export interface AiAssistResult {
  original: string;
  suggestion: string;
  reason: string;
}

/**
 * Serializes builder resume data into clean text for FairHire processing and scoring.
 */
export function serializeResumeToText(data: ResumeBuilderInput): string {
  const parts: string[] = [];

  // Personal Info
  const p = data.personalInfo;
  parts.push(`FULL NAME: ${p.fullName || "Candidate"}`);
  if (p.professionalTitle) parts.push(`TITLE: ${p.professionalTitle}`);
  if (p.email) parts.push(`EMAIL: ${p.email}`);
  if (p.phone) parts.push(`PHONE: ${p.phone}`);
  if (p.location) parts.push(`LOCATION: ${p.location}`);
  if (p.linkedinUrl) parts.push(`LINKEDIN: ${p.linkedinUrl}`);
  if (p.githubUrl) parts.push(`GITHUB: ${p.githubUrl}`);
  if (p.portfolioUrl) parts.push(`PORTFOLIO: ${p.portfolioUrl}`);
  parts.push("");

  // Summary
  if (data.summary?.trim()) {
    parts.push("PROFESSIONAL SUMMARY");
    parts.push(data.summary.trim());
    parts.push("");
  }

  // Skills
  if (data.skills?.length) {
    parts.push("TECHNICAL SKILLS");
    for (const cat of data.skills) {
      if (cat.skills?.length) {
        parts.push(`${cat.category}: ${cat.skills.join(", ")}`);
      }
    }
    parts.push("");
  }

  // Experience
  if (data.experience?.length) {
    parts.push("EXPERIENCE & INTERNSHIPS");
    for (const exp of data.experience) {
      const dates = `${exp.startDate || ""} - ${exp.current ? "Present" : exp.endDate || ""}`.trim();
      parts.push(`${exp.title} at ${exp.company}${exp.location ? ` (${exp.location})` : ""} | ${dates}`);
      if (exp.description) parts.push(exp.description);
      if (exp.keyContributions?.length) {
        for (const c of exp.keyContributions) parts.push(`- ${c}`);
      }
      parts.push("");
    }
  }

  // Projects
  if (data.projects?.length) {
    parts.push("PROJECTS");
    for (const proj of data.projects) {
      parts.push(`${proj.name} ${proj.technologies?.length ? `[${proj.technologies.join(", ")}]` : ""}`);
      if (proj.description) parts.push(proj.description);
      if (proj.githubUrl) parts.push(`Repository: ${proj.githubUrl}`);
      if (proj.liveDemoUrl) parts.push(`Demo: ${proj.liveDemoUrl}`);
      if (proj.keyContributions?.length) {
        for (const c of proj.keyContributions) parts.push(`- ${c}`);
      }
      parts.push("");
    }
  }

  // Education
  if (data.education?.length) {
    parts.push("EDUCATION");
    for (const edu of data.education) {
      const years = `${edu.startYear || ""} - ${edu.endYear || ""}`.trim();
      parts.push(`${edu.degree}, ${edu.institution}${edu.location ? ` (${edu.location})` : ""} | ${years}`);
      if (edu.cgpa) parts.push(`Grade / CGPA: ${edu.cgpa}`);
      if (edu.relevantCoursework) parts.push(`Relevant Coursework: ${edu.relevantCoursework}`);
      parts.push("");
    }
  }

  // Certifications
  if (data.certifications?.length) {
    parts.push("CERTIFICATIONS");
    for (const cert of data.certifications) {
      parts.push(`${cert.name} - ${cert.issuer}${cert.issueDate ? ` (${cert.issueDate})` : ""}`);
    }
    parts.push("");
  }

  // Achievements
  if (data.achievements?.length) {
    parts.push("ACHIEVEMENTS & HONORS");
    for (const ach of data.achievements) {
      parts.push(`${ach.title}: ${ach.description}`);
    }
    parts.push("");
  }

  // Languages
  if (data.languages?.length) {
    parts.push("LANGUAGES");
    parts.push(data.languages.map((l) => `${l.language} (${l.proficiency})`).join(", "));
    parts.push("");
  }

  // Optional
  if (data.optionalSections?.publications?.length) {
    parts.push("PUBLICATIONS");
    for (const pub of data.optionalSections.publications) {
      parts.push(`${pub.title}${pub.publisher ? ` - ${pub.publisher}` : ""}${pub.date ? ` (${pub.date})` : ""}`);
    }
    parts.push("");
  }

  if (data.optionalSections?.volunteer?.length) {
    parts.push("VOLUNTEER EXPERIENCE");
    for (const vol of data.optionalSections.volunteer) {
      parts.push(`${vol.role}${vol.organization ? ` at ${vol.organization}` : ""}: ${vol.description || ""}`);
    }
    parts.push("");
  }

  if (data.optionalSections?.interests?.length) {
    parts.push("INTERESTS");
    parts.push(data.optionalSections.interests.join(", "));
    parts.push("");
  }

  return parts.join("\n").trim();
}

/** Extract all skills mentioned across the builder input */
export function getAllSkillsFromBuilder(data: ResumeBuilderInput): string[] {
  const set = new Set<string>();

  // Direct categories
  for (const cat of data.skills || []) {
    for (const s of cat.skills || []) {
      const clean = s.trim();
      if (clean) set.add(clean.toLowerCase());
    }
  }

  // Projects technologies
  for (const p of data.projects || []) {
    for (const t of p.technologies || []) {
      const clean = t.trim();
      if (clean) set.add(clean.toLowerCase());
    }
  }

  // Extract from text sections
  const text = serializeResumeToText(data);
  const detected = extractSkills(text);
  for (const d of detected) set.add(d.toLowerCase());

  return Array.from(set);
}

export const resumeBuilderService = {
  /**
   * Create a new resume via builder.
   */
  async create(candidateId: string, input: ResumeBuilderInput): Promise<Resume> {
    if (!input.personalInfo?.fullName?.trim()) {
      throw new ValidationError("Full Name is required.");
    }
    if (!input.personalInfo?.email?.trim()) {
      throw new ValidationError("Email address is required.");
    }

    const plainText = serializeResumeToText(input);
    const revision = await resumeRepository.nextRevision(candidateId);
    const title = input.title?.trim() || `${input.personalInfo.fullName}'s Resume`;

    const resume = await resumeRepository.create({
      candidateId,
      fileName: `${title.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
      fileType: "application/pdf",
      fileSize: plainText.length,
      storageKey: null,
      rawText: plainText,
      parsedText: plainText,
      anonymizedText: plainText,
      usedOcr: false,
      revision,
      status: "COMPLETED",
      isBuiltResume: true,
      title,
      template: input.template || "modern",
      personalInfo: input.personalInfo,
      summary: input.summary || "",
      education: input.education || [],
      skills: input.skills || [],
      projects: input.projects || [],
      experience: input.experience || [],
      certifications: input.certifications || [],
      achievements: input.achievements || [],
      languages: input.languages || [],
      optionalSections: input.optionalSections || undefined,
    });

    return resume;
  },

  /**
   * Update an existing builder resume. IDOR-checked.
   */
  async update(candidateId: string, resumeId: string, input: Partial<ResumeBuilderInput>): Promise<Resume> {
    const existing = await resumeRepository.findById(resumeId);
    if (!existing) throw new NotFoundError("Resume not found.");
    if (existing.candidateId !== candidateId) throw new ForbiddenError("Unauthorized access to resume.");

    // Merge with existing
    const merged: ResumeBuilderInput = {
      title: input.title ?? existing.title,
      template: input.template ?? existing.template ?? "modern",
      personalInfo: input.personalInfo ?? existing.personalInfo ?? { fullName: "", email: "" },
      summary: input.summary ?? existing.summary ?? "",
      education: input.education ?? existing.education ?? [],
      skills: input.skills ?? existing.skills ?? [],
      projects: input.projects ?? existing.projects ?? [],
      experience: input.experience ?? existing.experience ?? [],
      certifications: input.certifications ?? existing.certifications ?? [],
      achievements: input.achievements ?? existing.achievements ?? [],
      languages: input.languages ?? existing.languages ?? [],
      optionalSections: input.optionalSections ?? existing.optionalSections,
    };

    const plainText = serializeResumeToText(merged);
    const title = merged.title?.trim() || existing.title || "My Resume";

    const updated = await resumeRepository.update(resumeId, {
      fileName: `${title.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
      rawText: plainText,
      parsedText: plainText,
      anonymizedText: plainText,
      fileSize: plainText.length,
      isBuiltResume: true,
      title,
      template: merged.template,
      personalInfo: merged.personalInfo,
      summary: merged.summary,
      education: merged.education,
      skills: merged.skills,
      projects: merged.projects,
      experience: merged.experience,
      certifications: merged.certifications,
      achievements: merged.achievements,
      languages: merged.languages,
      optionalSections: merged.optionalSections,
    });

    if (!updated) throw new NotFoundError("Failed to update resume.");
    return updated;
  },

  /**
   * Get a resume by ID with IDOR check.
   */
  async getById(candidateId: string, resumeId: string): Promise<Resume> {
    const resume = await resumeRepository.findById(resumeId);
    if (!resume) throw new NotFoundError("Resume not found.");
    if (resume.candidateId !== candidateId) throw new ForbiddenError("Unauthorized access to resume.");
    return resume;
  },

  /**
   * Delete a resume with IDOR check.
   */
  async delete(candidateId: string, resumeId: string): Promise<void> {
    const resume = await resumeRepository.findById(resumeId);
    if (!resume) throw new NotFoundError("Resume not found.");
    if (resume.candidateId !== candidateId) throw new ForbiddenError("Unauthorized access to resume.");
    await resumeRepository.remove(resumeId);
  },

  /**
   * Pre-fill the Resume Builder from an uploaded and parsed resume.
   * Preserves real parsed data without fabricating any unextracted fields.
   */
  async fromParsedResume(candidateId: string, parsedResumeId: string): Promise<ResumeBuilderInput> {
    const resume = await resumeRepository.findById(parsedResumeId);
    if (!resume) throw new NotFoundError("Parsed resume not found.");
    if (resume.candidateId !== candidateId) throw new ForbiddenError("Unauthorized access to resume.");

    const analysis = await analysisRepository.latestForResume(parsedResumeId);
    const user = await userRepository.findById(candidateId);
    const profile = await userRepository.findProfile(candidateId);

    const structured = analysis?.structuredData;

    // Categorize skills into logical buckets
    const allSkills = Array.from(
      new Set([...(structured?.skills || []), ...(analysis?.skills || []), ...(profile?.skills || [])]),
    );

    const skillCategories: ResumeSkillCategory[] = [
      {
        category: "Technical Skills",
        skills: allSkills.slice(0, 20),
      },
    ];

    const education: ResumeEducationItem[] = (structured?.education || []).map((e) => ({
      id: newId(),
      degree: e.degree || "",
      institution: e.institution || "",
      location: "",
      startYear: "",
      endYear: e.year || "",
      cgpa: "",
      relevantCoursework: e.field || "",
    }));

    // If structured education was empty, check analysis degree or candidate profile
    if (education.length === 0 && (analysis?.degree || analysis?.educationSummary)) {
      education.push({
        id: newId(),
        degree: analysis.degree || "Degree",
        institution: analysis.educationSummary || "",
        location: "",
        startYear: "",
        endYear: analysis.graduationYear ? String(analysis.graduationYear) : "",
        cgpa: "",
        relevantCoursework: analysis.department || "",
      });
    }

    const projects: ResumeProjectItem[] = (structured?.projects || []).map((p) => ({
      id: newId(),
      name: p.name || "Project",
      description: p.description || "",
      technologies: p.technologies || [],
      githubUrl: p.url || "",
      liveDemoUrl: "",
      keyContributions: p.description ? [p.description] : [],
    }));

    const experience: ResumeExperienceItem[] = (structured?.experience || []).map((e) => ({
      id: newId(),
      title: e.title || "Role",
      company: e.company || "Company",
      location: "",
      startDate: e.duration || "",
      endDate: "",
      current: /present|current|now/i.test(e.duration || ""),
      description: e.description || "",
      keyContributions: e.description ? [e.description] : [],
    }));

    const certifications: ResumeCertificationItem[] = (structured?.certifications || []).map((c) => ({
      id: newId(),
      name: c,
      issuer: "",
      issueDate: "",
    }));

    const achievements: ResumeAchievementItem[] = (
      structured?.achievements?.length ? structured.achievements : analysis?.achievements || []
    ).map((a) => ({
      id: newId(),
      title: a,
      description: "",
    }));

    return {
      title: `${user?.name || "Candidate"}'s Resume`,
      template: "modern",
      personalInfo: {
        fullName: user?.name || "",
        email: user?.email || "",
        phone: user?.phone || "",
        professionalTitle: profile?.professionalTitle || analysis?.degree || "",
        location: "",
        linkedinUrl: profile?.linkedinUrl || "",
        githubUrl: profile?.githubUrl || "",
        portfolioUrl: profile?.portfolioUrl || "",
      },
      summary: profile?.summary || "",
      education,
      skills: skillCategories,
      projects,
      experience,
      certifications,
      achievements,
      languages: [],
    };
  },

  /**
   * Pre-fill the Resume Builder from candidate's profile.
   */
  async fromCandidateProfile(candidateId: string): Promise<ResumeBuilderInput> {
    const user = await userRepository.findById(candidateId);
    const profile = await userRepository.findProfile(candidateId);

    const skills: ResumeSkillCategory[] = [
      {
        category: "Programming & Frameworks",
        skills: profile?.skills || [],
      },
    ];

    const education: ResumeEducationItem[] = (profile?.education || []).map((e) => ({
      id: newId(),
      degree: e.degree,
      institution: e.institution || "",
      location: "",
      startYear: "",
      endYear: e.year || "",
      relevantCoursework: e.field || "",
    }));

    const projects: ResumeProjectItem[] = (profile?.projects || []).map((p) => ({
      id: newId(),
      name: p.name,
      description: p.description || "",
      technologies: p.technologies || [],
      githubUrl: p.url || "",
      keyContributions: [],
    }));

    const certifications: ResumeCertificationItem[] = (profile?.certifications || []).map((c) => ({
      id: newId(),
      name: c,
      issuer: "",
      issueDate: "",
    }));

    return {
      title: `${user?.name || "Candidate"}'s Resume`,
      template: "modern",
      personalInfo: {
        fullName: user?.name || "",
        email: user?.email || "",
        phone: user?.phone || "",
        professionalTitle: profile?.professionalTitle || "",
        location: "",
        linkedinUrl: profile?.linkedinUrl || "",
        githubUrl: profile?.githubUrl || "",
        portfolioUrl: profile?.portfolioUrl || "",
      },
      summary: profile?.summary || "",
      education,
      skills,
      projects,
      experience: [],
      certifications,
      achievements: [],
      languages: [],
    };
  },

  /**
   * Optimize the resume against a Job Description.
   * Matches candidate skills with the target JD, reporting missing areas and constructive suggestions.
   * Strictly avoids fabricating fake skills or qualifications.
   */
  async optimizeForJob(
    candidateId: string,
    resumeData: ResumeBuilderInput,
    options: { jobId?: string; customTitle?: string; customDescription?: string },
  ): Promise<JobOptimizationResult> {
    let jobTitle = options.customTitle || "Target Job";
    let requiredSkills: string[] = [];

    if (options.jobId) {
      const job = await jobRepository.findById(options.jobId);
      if (job) {
        jobTitle = job.title;
        requiredSkills = [...job.requiredSkills, ...(job.niceToHaveSkills || [])];
      }
    } else if (options.customDescription) {
      const extracted = extractSkills(options.customDescription);
      requiredSkills = extracted;
    }

    if (requiredSkills.length === 0) {
      requiredSkills = ["Problem Solving", "Communication", "Teamwork"];
    }

    const candidateSkills = getAllSkillsFromBuilder(resumeData);
    const candidateSkillSet = new Set(candidateSkills.map((s) => s.toLowerCase()));

    const matched: string[] = [];
    const missing: string[] = [];

    for (const req of requiredSkills) {
      if (candidateSkillSet.has(req.toLowerCase())) {
        matched.push(req);
      } else {
        missing.push(req);
      }
    }

    const total = requiredSkills.length;
    const matchScore = total > 0 ? Math.round((matched.length / total) * 100) : 75;

    const suggestions: string[] = [];
    if (missing.length > 0) {
      suggestions.push(
        `High-impact missing areas: ${missing.slice(0, 4).join(", ")}. If you possess genuine hands-on experience or academic exposure in these technologies, make sure to highlight them under your Projects or Technical Skills section.`,
      );
    }
    if (!resumeData.summary?.trim()) {
      suggestions.push("Add a targeted 2-3 sentence Professional Summary emphasizing your technical focus and strengths.");
    }
    if (resumeData.projects.length < 2) {
      suggestions.push("Recruiters strongly favor seeing at least 2 structured technical projects with active repository links.");
    }
    suggestions.push("Always keep project bullet points focused on quantifiable outcomes (e.g., 'Engineered X using Y, achieving Z').");

    return {
      jobTitle,
      matchScore,
      matchedSkills: matched,
      missingSkills: missing,
      suggestions,
    };
  },

  /**
   * AI Assistance for improving summaries and bullet points.
   * If remote AI is disabled/offline, gracefully falls back to deterministic refinement.
   * CRITICAL: Strictly forbids hallucinating or fabricating facts.
   */
  async improveWithAi(
    action: "summary" | "bullet" | "readability",
    text: string,
    context?: { title?: string; role?: string; technologies?: string[] },
  ): Promise<AiAssistResult> {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new ValidationError("Please enter text first to improve with AI.");
    }

    if (openRouterService.enabled) {
      try {
        const systemPrompt = `You are an elite, truthful ATS resume editor and career advisor.
YOUR CRITICAL CONSTRAINT:
- NEVER invent, fabricate, or hallucinate credentials, degrees, employers, metrics, or technologies that the candidate did not mention.
- Do NOT make up numbers or percentages out of thin air.
- Only polish, clarify, streamline, and strengthen the candidate's existing words using strong active verbs and concise language.
- Format strictly as JSON with keys: "suggestion" and "reason".`;

        let userPrompt = "";
        if (action === "summary") {
          userPrompt = `Improve this candidate's professional summary. Make it punchy, engaging, and professional without inventing new facts:\n\nCandidate Title: ${context?.title || "Professional"}\nCandidate Summary:\n"${trimmed}"`;
        } else if (action === "bullet") {
          userPrompt = `Improve this single resume bullet point. Start with a strong action verb, remove passive phrasing, and make the contribution crisp:\n\nBullet: "${trimmed}"`;
        } else {
          userPrompt = `Analyze the readability and impact of this resume text and propose an improved version with reasons:\n\n"${trimmed}"`;
        }

        const completion = await openRouterService.complete(
          [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          { temperature: 0.2, maxTokens: 400, json: true },
        );

        try {
          const parsed = JSON.parse(completion.content);
          if (parsed.suggestion) {
            return {
              original: trimmed,
              suggestion: parsed.suggestion.trim(),
              reason: parsed.reason || "Polished for stronger active verbs and professional ATS clarity.",
            };
          }
        } catch {
          // If response was plain text
          if (completion.content) {
            return {
              original: trimmed,
              suggestion: completion.content.replace(/^["']|["']$/g, "").trim(),
              reason: "Refined with active verbs and concise structure.",
            };
          }
        }
      } catch (err) {
        logger.warn("resume_builder.ai_fallback", {
          message: err instanceof Error ? err.message : "AI service unavailable",
        });
      }
    }

    // Deterministic fallback (always works offline)
    if (action === "bullet") {
      let polished = trimmed
        .replace(/^(i was\s+)?responsible for\s+/i, "Spearheaded ")
        .replace(/^(i\s+)?worked on\s+/i, "Engineered ")
        .replace(/^(i\s+)?helped with\s+/i, "Collaborated on ")
        .replace(/^(i\s+)?assisted in\s+/i, "Contributed to ")
        .replace(/^(i\s+)?created\s+/i, "Architected and built ")
        .replace(/^(i\s+)?did\s+/i, "Executed ");

      if (!/^[A-Z]/.test(polished)) {
        polished = polished.charAt(0).toUpperCase() + polished.slice(1);
      }
      if (!/[.!?]$/.test(polished)) {
        polished += ".";
      }

      return {
        original: trimmed,
        suggestion: polished,
        reason: "Applied strong action verbs and professional active-voice structure (rule-based engine).",
      };
    }

    if (action === "summary") {
      const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
      const cleaned = sentences
        .map((s) => s.trim())
        .filter((s) => !/^(i am a|seeking a position where)/i.test(s))
        .join(" ");

      const suggestion = cleaned.length > 20 ? cleaned : `${context?.title ? `${context.title} with a focus on ` : ""}${trimmed}`;

      return {
        original: trimmed,
        suggestion,
        reason: "Eliminated generic phrasing and strengthened focus on candidate's technical profile.",
      };
    }

    return {
      original: trimmed,
      suggestion: trimmed,
      reason: "Text is readable and concise.",
    };
  },
};
