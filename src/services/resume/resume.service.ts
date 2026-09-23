import { runResumeAnalysisWorkflow } from "@/ai/workflows/resume-analysis.workflow";
import { uploadConfig } from "@/config/upload.config";
import { analysisRepository, resumeRepository } from "@/db/repositories/resume.repository";
import { jobRepository } from "@/db/repositories/job.repository";
import { notificationRepository } from "@/db/repositories/platform.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { textExtractionService } from "@/services/resume/text-extraction.service";
import type { JobContext } from "@/services/ai/deterministic/resume-engine";
import { mlScoringService } from "@/services/ai/ml-scoring.service";
import { detectAcademicStage, extractAcademicEvidence } from "@/services/academic/academic-year.service";
import { generateCareerRoadmap } from "@/services/career-roadmap";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { connectMongo } from "@/db/mongo/connection";
import type { Resume, ResumeAnalysis } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";

export interface ResumeWithAnalysis {
  resume: Resume;
  analysis: ResumeAnalysis | null;
}

/**
 * Blind-recruitment boundary.
 *
 * A resume document contains the candidate's real identity; the bias report
 * enumerates precisely which identity signals were stripped. Both are feedback
 * for the candidate alone. Anyone who is not the owner receives only the
 * anonymised text and the merit scores, so a reviewer can never see - or
 * reconstruct - who they are evaluating.
 */
function redactForReviewer(resume: Resume, analysis: ResumeAnalysis | null): ResumeWithAnalysis {
  return {
    resume: {
      ...resume,
      // File names routinely embed the candidate's name (e.g. "priya-sharma-cv.pdf").
      fileName: `Candidate resume v${resume.revision}`,
      rawText: "",
      parsedText: "",
      storageKey: null,
      anonymizedText: resume.anonymizedText,
    },
    analysis: analysis ? { ...analysis, biasFindings: [] } : null,
  };
}

function assertFileIsSafe(file: File): void {
  if (file.size <= 0) throw new ValidationError("The uploaded file is empty.");
  if (file.size > uploadConfig.maxSize) {
    throw new ValidationError(`File exceeds the ${(uploadConfig.maxSize / (1024 * 1024)).toFixed(1)}MB limit.`);
  }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const allowedExtensions: readonly string[] = uploadConfig.allowedExtensions;
  const allowedMimeTypes: readonly string[] = uploadConfig.allowedMimeTypes;
  if (!allowedExtensions.includes(extension)) {
    throw new ValidationError(`Unsupported file extension ".${extension}". Allowed: ${allowedExtensions.join(", ")}.`);
  }
  if (file.type && !allowedMimeTypes.includes(file.type)) {
    throw new ValidationError(`Unsupported file type "${file.type}".`);
  }
  // Path traversal / unsafe filename guard.
  if (/[\\/]|\.\./.test(file.name)) throw new ValidationError("Invalid file name.");
}

async function jobContextFor(jobId?: string): Promise<JobContext | undefined> {
  if (!jobId) return undefined;
  const job = await jobRepository.findById(jobId);
  if (!job) return undefined;
  return {
    title: job.title,
    description: job.description,
    requiredSkills: job.requiredSkills,
    niceToHaveSkills: job.niceToHaveSkills,
    experienceRequired: job.experienceRequired,
  };
}

async function analyzeAndPersist(resume: Resume, jobId?: string): Promise<ResumeAnalysis> {
  await resumeRepository.setStatus(resume.id, "PROCESSING");
  try {
    const job = await jobContextFor(jobId);
    const result = await runResumeAnalysisWorkflow({
      rawText: resume.parsedText || resume.rawText,
      job,
      userId: resume.candidateId,
    });

    await resumeRepository.update(resume.id, { anonymizedText: result.anonymizedText, status: "COMPLETED" });

    // Compute ML-assisted candidate scoring and confidence
    const mlAssessment = await mlScoringService.predict({
      skills_score: result.analysis.categoryScores.technicalSkills,
      project_score: result.analysis.categoryScores.projects,
      experience_score: result.analysis.categoryScores.experience,
      education_score: result.analysis.categoryScores.education,
      certification_score: result.analysis.categoryScores.certifications,
      achievement_score: result.analysis.categoryScores.achievements,
      structure_score: result.analysis.categoryScores.structure,
      relevance_score: result.analysis.categoryScores.roleRelevance,
    });

    const analysis = await analysisRepository.create({
      resumeId: resume.id,
      candidateId: resume.candidateId,
      jobId: jobId ?? null,
      overallScore: result.analysis.fairHireScore,
      fairhireScore: result.analysis.fairHireScore,
      atsScore: result.analysis.atsScore,
      skillScore: result.analysis.skillScore,
      experienceScore: result.analysis.experienceScore,
      educationScore: result.analysis.educationScore,
      projectScore: result.analysis.projectScore,
      biasScore: result.analysis.biasScore,
      skills: result.analysis.skills,
      matchedSkills: result.analysis.matchedSkills,
      missingSkills: result.analysis.missingSkills,
      strengths: result.analysis.strengths,
      weaknesses: result.analysis.weaknesses,
      suggestions: result.analysis.suggestions,
      biasFindings: result.analysis.biasFindings,
      experienceYears: result.analysis.experienceYears,
      educationSummary: result.analysis.educationSummary,
      recommendation: result.analysis.recommendation,
      explanation: result.analysis.explanation,
      engine: result.engine,
      modelUsed: result.model,
      tokensUsed: result.tokensUsed,
      processingTimeMs: result.processingTimeMs,
      /* Phase 2: HackVerse structured evaluation */
      categoryScores: result.analysis.categoryScores,
      scoreBreakdown100: result.analysis.scoreBreakdown100,
      structuredData: result.analysis.structuredData,
      mlAssessment,
      rating: result.analysis.rating,
      jobReadiness: result.analysis.jobReadiness,
      scoreVersion: result.analysis.scoreVersion,
      calculatedAt: new Date(),
      internships: result.analysis.internships,
      achievements: result.analysis.achievements,
      department: result.analysis.department,
      degree: result.analysis.degree,
      graduationYear: result.analysis.graduationYear,
      studentStatus: result.analysis.studentStatus,
    });

    // Keep the candidate profile in sync with the freshest extracted evidence.
    await userRepository.upsertProfile(resume.candidateId, {
      skills: result.analysis.skills.slice(0, 60),
      experienceYears: result.analysis.experienceYears,
      education: result.analysis.structuredData?.education || [],
      projects: result.analysis.structuredData?.projects || [],
      certifications: result.analysis.structuredData?.certifications || [],
    });

    // Automatically generate (or refresh) the candidate's career roadmap from
    // the detected academic stage and the real skill gaps - deterministic, no AI.
    try {
      await connectMongo();
      const stage = detectAcademicStage(extractAcademicEvidence(result.analysis));
      const targetRole = result.analysis.degree ?? "Software Engineer";
      const generated = await generateCareerRoadmap(
        resume.candidateId,
        targetRole,
        result.analysis.missingSkills,
        stage,
      );
      const existing = await CareerRoadmap.findOne({ candidateId: resume.candidateId, isDeleted: false }).exec();
      if (existing) {
        existing.targetRole = generated.targetRole;
        existing.steps = generated.steps;
        existing.progress = generated.progress;
        await existing.save();
      } else {
        await CareerRoadmap.create([
          {
            candidateId: resume.candidateId,
            targetRole: generated.targetRole,
            steps: generated.steps,
            progress: generated.progress,
          },
        ]);
      }
    } catch (roadmapError) {
      // Roadmap generation is best-effort - never fail the whole analysis.
      logger.warn("resume.roadmap_skip", {
        candidateId: resume.candidateId,
        message: roadmapError instanceof Error ? roadmapError.message : "roadmap generation failed",
      });
    }

    await notificationRepository.create({
      userId: resume.candidateId,
      title: "Resume analysis ready",
      message: `FairHire score ${result.analysis.fairHireScore}/100 - ${result.analysis.recommendation}.`,
      type: "SYSTEM",
      link: `/candidate/resumes/${resume.id}`,
    });

    return analysis;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    await resumeRepository.setStatus(resume.id, "FAILED", message.slice(0, 400));
    logger.error("resume.analysis_failed", { resumeId: resume.id, message });
    throw error;
  }
}

export const resumeService = {
  /** Full upload pipeline: validate -> extract -> OCR fallback -> analyse -> persist. */
  async uploadAndAnalyze(candidateId: string, file: File, jobId?: string): Promise<ResumeWithAnalysis> {
    assertFileIsSafe(file);
    const buffer = await file.arrayBuffer();
    const extraction = await textExtractionService.extract(buffer, file.type, file.name);

    if (extraction.text.trim().length < 120) {
      throw new ValidationError("We extracted too little text from this file to evaluate it fairly.");
    }

    const revision = await resumeRepository.nextRevision(candidateId);
    const resume = await resumeRepository.create({
      candidateId,
      fileName: file.name.slice(0, 160),
      fileType: file.type || `application/${file.name.split(".").pop() ?? "octet-stream"}`,
      fileSize: file.size,
      storageKey: null,
      rawText: extraction.text.slice(0, 120_000),
      parsedText: extraction.text.slice(0, 120_000),
      usedOcr: extraction.usedOcr,
      revision,
      status: "UPLOADED",
    });

    const analysis = await analyzeAndPersist(resume, jobId);
    const updated = await resumeRepository.findById(resume.id);
    return { resume: updated ?? resume, analysis };
  },

  /** Text-first ingestion (paste flow) - same pipeline, no file storage. */
  async ingestText(candidateId: string, fileName: string, content: string, jobId?: string): Promise<ResumeWithAnalysis> {
    const revision = await resumeRepository.nextRevision(candidateId);
    const resume = await resumeRepository.create({
      candidateId,
      fileName: fileName.slice(0, 160),
      fileType: "text/plain",
      fileSize: content.length,
      rawText: content.slice(0, 120_000),
      parsedText: content.slice(0, 120_000),
      revision,
      status: "UPLOADED",
    });
    const analysis = await analyzeAndPersist(resume, jobId);
    const updated = await resumeRepository.findById(resume.id);
    return { resume: updated ?? resume, analysis };
  },

  /** Re-analysis rewrites stored evaluations, so only the owner (or the CEO for
   * support purposes) may trigger it - never a reviewing recruiter. */
  async reanalyze(session: SessionPayload, resumeId: string, jobId?: string): Promise<ResumeAnalysis> {
    const resume = await resumeRepository.findById(resumeId);
    if (!resume) throw new NotFoundError("Resume not found.");
    if (resume.candidateId !== session.sub && session.role !== "SUPER_ADMIN") throw new ForbiddenError();
    return analyzeAndPersist(resume, jobId);
  },

  async listForCandidate(candidateId: string): Promise<ResumeWithAnalysis[]> {
    const resumes = await resumeRepository.listByCandidate(candidateId);
    return Promise.all(
      resumes.map(async (resume) => ({ resume, analysis: await analysisRepository.latestForResume(resume.id) })),
    );
  },

  /** Owners get the full document; reviewers get the anonymised, merit-only view. */
  async getDetail(session: SessionPayload, resumeId: string): Promise<ResumeWithAnalysis> {
    const resume = await resumeRepository.findById(resumeId);
    if (!resume) throw new NotFoundError("Resume not found.");

    const isOwner = resume.candidateId === session.sub;
    if (!isOwner && session.role === "CANDIDATE") throw new ForbiddenError();

    const analysis = await analysisRepository.latestForResume(resume.id);
    return isOwner ? { resume, analysis } : redactForReviewer(resume, analysis);
  },

  /** Destructive: restricted to the owner, plus the CEO for data-subject requests. */
  async remove(session: SessionPayload, resumeId: string): Promise<void> {
    const resume = await resumeRepository.findById(resumeId);
    if (!resume) throw new NotFoundError("Resume not found.");
    if (resume.candidateId !== session.sub && session.role !== "SUPER_ADMIN") throw new ForbiddenError();
    await resumeRepository.remove(resumeId);
  },
};
