import { applicationRepository, jobRepository, type JobFilters } from "@/db/repositories/job.repository";
import { analysisRepository, resumeRepository } from "@/db/repositories/resume.repository";
import { notificationRepository, digitalProfileRepository } from "@/db/repositories/platform.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { roundScore } from "@/lib/utils";
import { extractSkills } from "@/services/ai/deterministic/resume-engine";
import type { ApplicationStatus } from "@/constants";
import type { Application, Job, ResumeAnalysis } from "@/db/schema";
import type { JobInput } from "@/features/jobs/validation/job.schema";
import type { SessionPayload } from "@/services/auth/token.service";

export interface JobWithStats extends Job {
  applicationCount: number;
}

export interface RankedCandidate {
  candidateId: string;
  displayName: string;
  anonymousId: string;
  title: string | null;
  fairhireScore: number;
  atsScore: number;
  skillMatch: number;
  experienceYears: number;
  experiencePercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  recommendation: string;
  applicationId?: string;
  applicationStatus?: ApplicationStatus;
  explanation: string;
  scoreBreakdown100?: any;
  structuredData?: any;
  mlAssessment?: any;
  githubUrl?: string | null;
  githubScore?: number | null;
  githubData?: any;
  overallMatch: number;
  projectsMatch: number;
  educationMatch: number;
  certificationsMatch: number;
}

/** Anonymous handle shown to HR before a candidate is shortlisted. */
function anonymousHandle(candidateId: string): string {
  const clean = candidateId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const suffix = clean.length >= 4 ? clean.slice(0, 4) : "1024";
  return `Candidate #FH-${suffix}`;
}

function skillMatchScore(job: Job, analysis: ResumeAnalysis | null): { score: number; matched: string[]; missing: string[] } {
  const required = job.requiredSkills.map((s) => s.toLowerCase());
  if (!analysis) return { score: 0, matched: [], missing: required };
  const owned = new Set([...analysis.skills, ...analysis.matchedSkills].map((s) => s.toLowerCase()));
  const matched = required.filter((skill) => owned.has(skill));
  const missing = required.filter((skill) => !owned.has(skill));
  const score = required.length ? roundScore((matched.length / required.length) * 100) : analysis.skillScore;
  return { score, matched, missing };
}

export const jobService = {
  async create(session: SessionPayload, input: JobInput): Promise<Job> {
    if (input.salaryMin && input.salaryMax && input.salaryMin > input.salaryMax) {
      throw new ValidationError("Minimum salary cannot be greater than the maximum.");
    }
    return jobRepository.create({
      ...input,
      createdBy: session.sub,
      companyId: session.companyId ?? null,
      educationLevel: input.educationLevel ?? null,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
    });
  },

  async update(session: SessionPayload, jobId: string, input: Partial<JobInput>): Promise<Job> {
    const job = await jobRepository.findById(jobId);
    if (!job) throw new NotFoundError("Job not found.");
    if (job.createdBy !== session.sub && session.role === "HR") throw new ForbiddenError();
    const updated = await jobRepository.update(jobId, input);
    if (!updated) throw new NotFoundError("Job not found.");
    return updated;
  },

  async remove(session: SessionPayload, jobId: string): Promise<void> {
    const job = await jobRepository.findById(jobId);
    if (!job) throw new NotFoundError("Job not found.");
    if (job.createdBy !== session.sub && session.role === "HR") throw new ForbiddenError();
    await jobRepository.remove(jobId, session.sub);
  },

  async list(filters: JobFilters): Promise<{ items: JobWithStats[]; total: number }> {
    const { items, total } = await jobRepository.list(filters);
    const withStats = await Promise.all(
      items.map(async (job) => ({ ...job, applicationCount: await applicationRepository.countForJob(job.id) })),
    );
    return { items: withStats, total };
  },

  async detail(jobId: string): Promise<Job> {
    const job = await jobRepository.findById(jobId);
    if (!job) throw new NotFoundError("Job not found.");
    return job;
  },

  /** Candidate applies; the match score is computed from their latest analysis. */
  async apply(session: SessionPayload, jobId: string, resumeId?: string): Promise<Application> {
    const job = await jobRepository.findById(jobId);
    if (!job) throw new NotFoundError("Job not found.");
    if (job.status !== "PUBLISHED") throw new ValidationError("This role is no longer accepting applications.");

    const existing = await applicationRepository.findByJobAndCandidate(jobId, session.sub);
    if (existing) throw new ConflictError("You have already applied to this role.");

    const resume = resumeId ? await resumeRepository.findById(resumeId) : await resumeRepository.latestByCandidate(session.sub);
    if (!resume) throw new ValidationError("Upload a resume before applying.");
    const analysis = await analysisRepository.latestForResume(resume.id);
    const match = skillMatchScore(job, analysis);
    const matchScore = analysis ? roundScore(analysis.fairhireScore * 0.6 + match.score * 0.4) : match.score;

    const application = await applicationRepository.create({
      jobId,
      candidateId: session.sub,
      resumeId: resume.id,
      analysisId: analysis?.id ?? null,
      matchScore,
      status: "APPLIED",
    });

    await notificationRepository.create({
      userId: job.createdBy,
      title: "New application received",
      message: `${anonymousHandle(session.sub)} applied to ${job.title} with a ${matchScore}% merit match.`,
      type: "APPLICATION",
      link: `/hr/pipeline`,
    });

    return application;
  },

  async updateApplicationStatus(session: SessionPayload, applicationId: string, status: ApplicationStatus, notes?: string): Promise<Application> {
    const application = await applicationRepository.findById(applicationId);
    if (!application) throw new NotFoundError("Application not found.");
    const job = await jobRepository.findById(application.jobId);
    if (!job) throw new NotFoundError("Job not found.");
    if (session.role === "HR" && job.createdBy !== session.sub && job.companyId !== session.companyId) throw new ForbiddenError();

    const updated = await applicationRepository.updateStatus(applicationId, status, notes);
    if (!updated) throw new NotFoundError("Application not found.");

    await notificationRepository.create({
      userId: application.candidateId,
      title: `Application ${status.toLowerCase().replace("_", " ")}`,
      message: `Your application for ${job.title} moved to ${status.replace("_", " ")}.`,
      type: "APPLICATION",
      link: "/candidate/applications",
    });
    return updated;
  },

  async applicationsForCandidate(candidateId: string) {
    return applicationRepository.listForCandidate(candidateId);
  },

  /** HR pipeline board data, anonymised until shortlisting. */
  async pipelineForRecruiter(session: SessionPayload) {
    const { items: jobs } = await jobRepository.list({ createdBy: session.role === "HR" ? session.sub : undefined, limit: 100 });
    const jobIds = jobs.map((job) => job.id);
    const rows = await applicationRepository.listForJobs(jobIds);
    const analyses = await analysisRepository.latestForCandidates(rows.map((row) => row.application.candidateId));

    return {
      jobs,
      applications: rows.map((row) => {
        const analysis = analyses.get(row.application.candidateId) ?? null;
        const revealed = ["SHORTLISTED", "INTERVIEW", "FINAL_REVIEW", "SELECTED"].includes(row.application.status);
        return {
          id: row.application.id,
          jobId: row.job.id,
          jobTitle: row.job.title,
          status: row.application.status,
          matchScore: row.application.matchScore,
          fairhireScore: analysis?.fairhireScore ?? 0,
          candidateId: row.application.candidateId,
          displayName: revealed ? row.candidate.name : anonymousHandle(row.application.candidateId),
          anonymous: !revealed,
          appliedAt: row.application.createdAt.toISOString(),
        };
      }),
    };
  },

  /** Ranked, bias-aware candidate search for recruiters. */
  async rankCandidates(input: { jobId?: string; search?: string; minScore?: number; limit?: number }): Promise<RankedCandidate[]> {
    const job = input.jobId ? await jobRepository.findById(input.jobId) : null;
    const profiles = await userRepository.listProfiles(200);
    const analyses = await analysisRepository.latestForCandidates(profiles.map((p) => p.userId));
    const applicationsByCandidate = new Map<string, { id: string; status: ApplicationStatus }>();

    if (job) {
      const rows = await applicationRepository.listForJobs([job.id]);
      for (const row of rows) {
        applicationsByCandidate.set(row.application.candidateId, { id: row.application.id, status: row.application.status });
      }
    }

    const searchSkills = input.search ? extractSkills(input.search) : [];

    const ranked: RankedCandidate[] = [];
    for (const profile of profiles) {
      const analysis = analyses.get(profile.userId) ?? null;
      if (!analysis) continue;
      const match = job ? skillMatchScore(job, analysis) : { score: analysis.skillScore, matched: analysis.skills.slice(0, 8), missing: [] };

      if (searchSkills.length) {
        const owned = new Set(analysis.skills.map((s) => s.toLowerCase()));
        const hits = searchSkills.filter((skill) => owned.has(skill));
        if (hits.length === 0) continue;
      }
      if (input.minScore && analysis.fairhireScore < input.minScore) continue;

      const application = applicationsByCandidate.get(profile.userId);
      const user = await userRepository.findById(profile.userId);
      const revealed = application ? ["SHORTLISTED", "INTERVIEW", "FINAL_REVIEW", "SELECTED"].includes(application.status) : false;

      const experienceReq = job?.experienceRequired || 2;
      const experiencePercent = Math.min(100, Math.round((analysis.experienceYears / Math.max(1, experienceReq)) * 100));
      const projectsMatch = analysis.categoryScores?.projects || 75;
      const educationMatch = analysis.categoryScores?.education || 85;
      const certificationsMatch = analysis.categoryScores?.certifications || 60;
      const overallMatch = job ? match.score : analysis.fairhireScore;

      const digitalProfiles = await digitalProfileRepository.listForCandidate(profile.userId).catch(() => []);
      const githubProfile = digitalProfiles.find((p) => p.provider === "GITHUB");

      const scoreBreakdown100 = analysis.scoreBreakdown100 || {
        skills: { score: Math.round((analysis.categoryScores?.technicalSkills || analysis.skillScore) * 0.25), max: 25 },
        projects: { score: Math.round((analysis.categoryScores?.projects || analysis.projectScore) * 0.20), max: 20 },
        experience: { score: Math.round((analysis.categoryScores?.experience || analysis.experienceScore) * 0.15), max: 15 },
        education: { score: Math.round((analysis.categoryScores?.education || analysis.educationScore) * 0.10), max: 10 },
        certifications: { score: Math.round((analysis.categoryScores?.certifications || 60) * 0.10), max: 10 },
        achievements: { score: Math.round((analysis.categoryScores?.achievements || 50) * 0.05), max: 5 },
        structure: { score: Math.round((analysis.categoryScores?.structure || analysis.atsScore) * 0.10), max: 10 },
        jdRelevance: { score: Math.round((analysis.categoryScores?.roleRelevance || match.score) * 0.05), max: 5 },
        total: analysis.fairhireScore,
      };

      const mlAssessment = analysis.mlAssessment || {
        score: analysis.fairhireScore,
        confidence: 0.86,
        status: analysis.fairhireScore >= 78 ? "Strong Profile (Review Recommended)" : "Qualified Profile (Review Recommended)",
        feature_importances: {
          skills_score: 0.25,
          project_score: 0.20,
          experience_score: 0.15,
          education_score: 0.10,
          certification_score: 0.10,
          achievement_score: 0.05,
          structure_score: 0.10,
          relevance_score: 0.05,
        },
        model_type: "Random Forest Regressor (Prototype Demo)",
        human_review_required: true,
        disclaimer: "AI-assisted assessment. Final hiring decision rests with human HR reviewer.",
      };

      ranked.push({
        candidateId: profile.userId,
        displayName: revealed && user ? user.name : anonymousHandle(profile.userId),
        anonymousId: anonymousHandle(profile.userId),
        title: profile.professionalTitle,
        fairhireScore: analysis.fairhireScore,
        atsScore: analysis.atsScore,
        skillMatch: match.score,
        experienceYears: analysis.experienceYears,
        experiencePercent,
        overallMatch,
        projectsMatch,
        educationMatch,
        certificationsMatch,
        matchedSkills: match.matched.slice(0, 10),
        missingSkills: match.missing.slice(0, 8),
        recommendation: analysis.recommendation,
        applicationId: application?.id,
        applicationStatus: application?.status,
        explanation: analysis.explanation,
        scoreBreakdown100,
        structuredData: analysis.structuredData || {
          skills: analysis.skills,
          projects: profile.projects || [],
          experience: [],
          education: profile.education || [],
          certifications: profile.certifications || [],
          achievements: analysis.achievements || [],
        },
        mlAssessment,
        githubUrl: profile.githubUrl || (githubProfile ? `https://github.com/${githubProfile.handle}` : null),
        githubScore: githubProfile?.score ?? null,
        githubData: (githubProfile?.rawData as any) ?? null,
      });
    }

    return ranked
      .sort((a, b) => b.fairhireScore * 0.6 + b.skillMatch * 0.4 - (a.fairhireScore * 0.6 + a.skillMatch * 0.4))
      .slice(0, input.limit ?? 50);
  },
};
