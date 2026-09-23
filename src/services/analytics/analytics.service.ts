import { applicationRepository, jobRepository } from "@/db/repositories/job.repository";
import { agentLogRepository, digitalScoreRepository, interviewRepository, notificationRepository } from "@/db/repositories/platform.repository";
import { analysisRepository, resumeRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { chatRepository } from "@/db/repositories/chat.repository";
import { jobService } from "@/services/job/job.service";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { AssessmentHistory, TrainingRecommendation } from "@/db/mongo/models/platform.model";
import type { SessionPayload } from "@/services/auth/token.service";
import { connectMongo } from "@/db/mongo/connection";
import { AcademicStage, detectAcademicStage, extractAcademicEvidence, getAcademicStageLabel } from "@/services/academic/academic-year.service";

export interface CandidateDashboard {
  profileCompletion: number;
  fairhireScore: number;
  atsScore: number;
  digitalScore: number;
  biasSignalsRemoved: number;
  resumeCount: number;
  latestAnalysisId: string | null;
  latestResumeId: string | null;
  recommendation: string | null;
  scoreTrend: { label: string; fairhire: number; ats: number }[];
  skillRadar: { subject: string; score: number }[];
  categoryBreakdown: { category: string; score: number }[];
  topSkills: string[];
  missingSkills: string[];
  suggestions: string[];
  applications: { total: number; byStatus: Record<string, number> };
  recommendedJobs: { id: string; title: string; matchScore: number; requiredSkills: string[]; workMode: string }[];
  unreadNotifications: number;
  interviewCount: number;
  chatCount: number;
  /* Phase 2: Imports real Phase-2 data points */
  jobReadiness: number;
  rating: string | null;
  department: string | null;
  degree: string | null;
  studentStatus: string | null;
  targetJobRole: string | null;
  academicStage: string;
  stageLabel: string;
  roadmap: {
    steps: number;
    completedSteps: number;
    progress: number;
    details: {
      id: string;
      title: string;
      description: string;
      skills: string[];
      estimatedDuration: string;
      status: string;
    }[];
  } | null;
  trainingRecommendations: { courseName: string; courseId: string | null; matchScore: number; status: string }[];
  assessmentHistory: { score: number; rating: string | null; improvement: number | null; date: Date }[];
}

export interface HrDashboard {
  totalJobs: number;
  publishedJobs: number;
  totalApplications: number;
  interviews: number;
  pipeline: Record<string, number>;
  averageFairhireScore: number;
  averageAtsScore: number;
  topCandidates: { candidateId: string; displayName: string; fairhireScore: number; skillMatch: number; recommendation: string }[];
  skillDemand: { skill: string; count: number }[];
  applicationTrend: { date: string; value: number }[];
}

export interface AdminDashboard {
  totalUsers: number;
  usersByRole: Record<string, number>;
  totalResumes: number;
  totalAnalyses: number;
  totalJobs: number;
  totalApplications: number;
  aiRequests: number;
  agentUsage: { agent: string; value: number }[];
  engineUsage: { engine: string; value: number }[];
  signupTrend: { date: string; value: number }[];
  averageScores: { fairhire: number; ats: number; bias: number };
  recentAgentLogs: { agentName: string; engine: string; status: string; executionTimeMs: number; createdAt: string }[];
}

export const analyticsService = {
  async candidateDashboard(session: SessionPayload): Promise<CandidateDashboard> {
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();

    const [profile, analyses, resumes, applications, digitalScore, unread, interviews, chats] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.listForCandidate(session.sub, 8),
      resumeRepository.listByCandidate(session.sub),
      applicationRepository.listForCandidate(session.sub),
      digitalScoreRepository.find(session.sub),
      notificationRepository.unreadCount(session.sub),
      interviewRepository.listForCandidate(session.sub),
      chatRepository.listChats(session.sub, 50),
    ]);

    const latest = analyses[0] ?? null;
    const completionChecks = [
      Boolean(profile?.professionalTitle),
      Boolean(profile?.summary),
      (profile?.skills.length ?? 0) >= 5,
      resumes.length > 0,
      Boolean(profile?.githubUrl),
      Boolean(profile?.linkedinUrl || profile?.portfolioUrl || profile?.leetcodeUrl),
    ];
    const profileCompletion = Math.round((completionChecks.filter(Boolean).length / completionChecks.length) * 100);

    const byStatus: Record<string, number> = {};
    for (const row of applications) byStatus[row.application.status] = (byStatus[row.application.status] ?? 0) + 1;

    const { items: openJobs } = await jobRepository.list({ status: "PUBLISHED", limit: 50 });
    const ownedSkills = new Set((latest?.skills ?? profile?.skills ?? []).map((s) => s.toLowerCase()));
    const appliedJobIds = new Set(applications.map((row) => row.job.id));
    const recommendedJobs = openJobs
      .filter((job) => !appliedJobIds.has(job.id))
      .map((job) => {
        const required = job.requiredSkills.map((s) => s.toLowerCase());
        const matched = required.filter((skill) => ownedSkills.has(skill));
        return {
          id: job.id,
          title: job.title,
          matchScore: required.length ? Math.round((matched.length / required.length) * 100) : 50,
          requiredSkills: job.requiredSkills.slice(0, 6),
          workMode: job.workMode,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5);

    // Phase 2: real roadmap, training recommendations, and assessment history
    const [roadmap, trainings, assessments] = await Promise.all([
      CareerRoadmap.findOne({ candidateId: session.sub, isDeleted: false }).lean().exec(),
      TrainingRecommendation.find({ candidateId: session.sub, isDeleted: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
        .exec(),
      AssessmentHistory.find({ candidateId: session.sub, isDeleted: false })
        .sort({ createdAt: -1 })
        .limit(8)
        .lean()
        .exec(),
    ]);

    return {
      profileCompletion,
      fairhireScore: latest?.fairhireScore ?? 0,
      atsScore: latest?.atsScore ?? 0,
      digitalScore: digitalScore?.totalScore ?? latest?.fairhireScore ?? 0,
      biasSignalsRemoved: latest?.biasFindings.length ?? 0,
      resumeCount: resumes.length,
      latestAnalysisId: latest?.id ?? null,
      latestResumeId: resumes[0]?.id ?? null,
      recommendation: latest?.recommendation ?? null,
      scoreTrend: [...analyses]
        .reverse()
        .map((analysis, index) => ({ label: `v${index + 1}`, fairhire: analysis.fairhireScore, ats: analysis.atsScore })),
      skillRadar: latest
        ? [
            { subject: "Skills", score: latest.skillScore },
            { subject: "Experience", score: latest.experienceScore },
            { subject: "Projects", score: latest.projectScore },
            { subject: "Education", score: latest.educationScore },
            { subject: "ATS", score: latest.atsScore },
          ]
        : [],
      categoryBreakdown: latest?.categoryScores
        ? [
            { category: "Technical Skills", score: latest.categoryScores.technicalSkills },
            { category: "Projects", score: latest.categoryScores.projects },
            { category: "Evidenced Experience", score: latest.categoryScores.experience },
            { category: "Education Quality", score: latest.categoryScores.education },
            { category: "Certifications", score: latest.categoryScores.certifications },
            { category: "Achievements", score: latest.categoryScores.achievements },
            { category: "ATS Structure", score: latest.categoryScores.structure },
            { category: "Role Relevance", score: latest.categoryScores.roleRelevance },
          ]
        : latest
        ? [
            { category: "Technical Skills", score: latest.skillScore },
            { category: "Projects", score: latest.projectScore },
            { category: "Experience", score: latest.experienceScore },
            { category: "Education", score: latest.educationScore },
            { category: "ATS Structure", score: latest.atsScore },
          ]
        : [],
      topSkills: latest?.skills.slice(0, 12) ?? profile?.skills.slice(0, 12) ?? [],
      missingSkills: latest?.missingSkills.slice(0, 8) ?? [],
      suggestions: latest?.suggestions ?? [],
      applications: { total: applications.length, byStatus },
      recommendedJobs,
      unreadNotifications: unread,
      interviewCount: interviews.length,
      chatCount: chats.length,
      jobReadiness: latest?.jobReadiness ?? 0,
      rating: latest?.rating ?? null,
      department: latest?.department ?? (profile as any)?.department ?? null,
      degree: latest?.degree ?? (profile as any)?.degree ?? null,
      studentStatus: latest?.studentStatus ?? null,
      targetJobRole: (profile as any)?.targetJobRole ?? profile?.professionalTitle ?? roadmap?.targetRole ?? null,
      roadmap: roadmap
        ? {
            steps: roadmap.steps.length,
            completedSteps: roadmap.steps.filter((s) => s.status === "COMPLETED").length,
            progress: roadmap.progress,
            details: roadmap.steps.map((step) => ({
              id: step.id,
              title: step.title,
              description: step.description,
              skills: step.skills ?? [],
              estimatedDuration: step.estimatedDuration,
              status: step.status,
            })),
          }
        : null,
      /* Phase 2: Add academic stage detection from resume analysis */
      academicStage: latest
        ? detectAcademicStage(extractAcademicEvidence(latest))
        : profile
        ? detectAcademicStage(extractAcademicEvidence(profile))
        : ("unknown" as AcademicStage),
      stageLabel: latest
        ? getAcademicStageLabel(detectAcademicStage(extractAcademicEvidence(latest)))
        : profile
        ? getAcademicStageLabel(detectAcademicStage(extractAcademicEvidence(profile)))
        : "Academic Stage Unknown",
      trainingRecommendations: trainings.map((t) => ({
        courseName: t.courseName,
        courseId: t.courseId?.toString() ?? null,
        matchScore: t.matchScore,
        status: t.status,
      })),
      assessmentHistory: assessments.map((a) => ({
        score: a.score,
        rating: a.rating ?? null,
        improvement: a.scoreDelta ?? null,
        date: a.createdAt,
      })),
    };
  },

  async hrDashboard(session: SessionPayload, options: { days?: number } = {}): Promise<HrDashboard> {
    const days = Math.max(1, Math.min(365, options.days ?? 14));
    const since = new Date(Date.now() - days * 86_400_000);
    const { items: jobs } = await jobRepository.list({ createdBy: session.role === "HR" ? session.sub : undefined, limit: 100 });
    const jobIds = jobs.map((job) => job.id);
    const [pipeline, averages, ranked, applicationRows, interviews] = await Promise.all([
      applicationRepository.statusCounts(jobIds),
      analysisRepository.averages(),
      jobService.rankCandidates({ limit: 6 }),
      applicationRepository.listForJobs(jobIds),
      interviewRepository.countAll(),
    ]);

    const skillCounts = new Map<string, number>();
    for (const job of jobs) {
      for (const skill of job.requiredSkills) skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
    }

    const trendMap = new Map<string, number>();
    for (const row of applicationRows) {
      if (row.application.createdAt >= since) {
        const key = row.application.createdAt.toISOString().slice(0, 10);
        trendMap.set(key, (trendMap.get(key) ?? 0) + 1);
      }
    }

    const applicationTrend: { date: string; value: number }[] = [];
    for (let offset = 0; offset < days; offset += 1) {
      const date = new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
      applicationTrend.unshift({ date, value: trendMap.get(date) ?? 0 });
    }

    return {
      totalJobs: jobs.length,
      publishedJobs: jobs.filter((job) => job.status === "PUBLISHED").length,
      totalApplications: applicationRows.length,
      interviews,
      pipeline,
      averageFairhireScore: averages.fairhire,
      averageAtsScore: averages.ats,
      topCandidates: ranked.map((candidate) => ({
        candidateId: candidate.candidateId,
        displayName: candidate.displayName,
        fairhireScore: candidate.fairhireScore,
        skillMatch: candidate.skillMatch,
        recommendation: candidate.recommendation,
      })),
      skillDemand: [...skillCounts.entries()].map(([skill, count]) => ({ skill, count })).sort((a, b) => b.count - a.count).slice(0, 8),
      applicationTrend,
    };
  },

  async adminDashboard(options: { days?: number } = {}): Promise<AdminDashboard> {
    const days = Math.max(1, Math.min(365, options.days ?? 14));
    const [usersByRole, totalResumes, averages, engineUsage, agentUsage, aiRequests, signupTrend, totalJobs, totalApplications, recentLogs] =
      await Promise.all([
        userRepository.countByRole(),
        resumeRepository.countAll(),
        analysisRepository.averages(),
        analysisRepository.engineUsage(),
        agentLogRepository.usageByAgent(),
        agentLogRepository.countAll(),
        userRepository.signupTrend(days),
        jobRepository.countAll(),
        applicationRepository.countAll(),
        agentLogRepository.recent(12),
      ]);

    return {
      totalUsers: Object.values(usersByRole).reduce((sum, value) => sum + value, 0),
      usersByRole,
      totalResumes,
      totalAnalyses: averages.total,
      totalJobs,
      totalApplications,
      aiRequests,
      agentUsage,
      engineUsage,
      signupTrend,
      averageScores: { fairhire: averages.fairhire, ats: averages.ats, bias: averages.bias },
      recentAgentLogs: recentLogs.map((log) => ({
        agentName: log.agentName,
        engine: log.engine,
        status: log.status,
        executionTimeMs: log.executionTimeMs,
        createdAt: log.createdAt.toISOString(),
      })),
    };
  },
};
