import { runInterviewEvaluationAgent, runInterviewQuestionAgent } from "@/ai/agents/interview.agent";
import { interviewRepository, notificationRepository } from "@/db/repositories/platform.repository";
import { jobRepository } from "@/db/repositories/job.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import type { Interview } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";

export const interviewService = {
  async create(session: SessionPayload, input: { role: string; jobId?: string; focusSkills: string[]; questionCount: number }): Promise<Interview> {
    const [profile, analysis] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.latestForCandidate(session.sub),
    ]);
    const job = input.jobId ? await jobRepository.findById(input.jobId) : null;

    const skills = [
      ...new Set([
        ...input.focusSkills,
        ...(job?.requiredSkills ?? []),
        ...(analysis?.skills ?? []).slice(0, 8),
        ...(profile?.skills ?? []).slice(0, 8),
      ]),
    ].filter(Boolean);

    const generated = await runInterviewQuestionAgent({
      role: job?.title ?? input.role,
      skills,
      count: input.questionCount,
      jobContext: job ? `${job.title}: ${job.description.slice(0, 800)}` : undefined,
      userId: session.sub,
    });

    return interviewRepository.create({
      candidateId: session.sub,
      jobId: input.jobId ?? null,
      role: job?.title ?? input.role,
      questions: generated.data,
      engine: generated.engine,
    });
  },

  /**
   * Interview transcripts are free text and can contain self-identifying detail,
   * so they stay with the candidate. Reviewers consume the score through the
   * pipeline instead.
   */
  async detail(session: SessionPayload, interviewId: string): Promise<Interview> {
    const interview = await interviewRepository.findById(interviewId);
    if (!interview) throw new NotFoundError("Interview not found.");
    if (interview.candidateId !== session.sub && session.role !== "SUPER_ADMIN") throw new ForbiddenError();
    return interview;
  },

  async listForCandidate(candidateId: string): Promise<Interview[]> {
    return interviewRepository.listForCandidate(candidateId);
  },

  async submitAnswers(session: SessionPayload, interviewId: string, submitted: { questionId: string; answer: string }[]): Promise<Interview> {
    const interview = await this.detail(session, interviewId);
    const evaluation = await runInterviewEvaluationAgent({
      role: interview.role,
      questions: interview.questions,
      submitted,
      userId: session.sub,
    });

    await interviewRepository.saveAnswers(interviewId, evaluation.data.answers, "COMPLETED");
    const completed = await interviewRepository.complete(interviewId, {
      overallScore: evaluation.data.overallScore,
      recommendation: evaluation.data.recommendation,
      feedback: evaluation.data.feedback,
    });

    await notificationRepository.create({
      userId: session.sub,
      title: "Interview evaluated",
      message: `You scored ${evaluation.data.overallScore}/100 - ${evaluation.data.recommendation}.`,
      type: "INTERVIEW",
      link: `/candidate/interview/${interviewId}`,
    });

    if (!completed) throw new NotFoundError("Interview not found.");
    return completed;
  },
};
