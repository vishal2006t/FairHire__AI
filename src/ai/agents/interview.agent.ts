import { nanoid } from "nanoid";
import { interviewEvaluationPrompt, interviewQuestionsPrompt } from "@/ai/prompts";
import { interviewEvaluationSchema, interviewQuestionsSchema } from "@/ai/schemas";
import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { evaluateInterviewDeterministic, generateInterviewQuestions } from "@/services/ai/deterministic/interview-bank";
import { openRouterService } from "@/services/ai/openrouter.service";
import { roundScore } from "@/lib/utils";
import type { InterviewAnswer, InterviewQuestion } from "@/db/schema";
import type { RecommendationLevel } from "@/config/scoring.config";

export async function runInterviewQuestionAgent(input: {
  role: string;
  skills: string[];
  count: number;
  jobContext?: string;
  userId?: string | null;
}): Promise<AgentResult<InterviewQuestion[]>> {
  return runAgent<InterviewQuestion[]>({
    agentName: "InterviewAgent",
    userId: input.userId,
    inputSummary: `role=${input.role} count=${input.count}`,
    remote: async () => {
      const prompt = interviewQuestionsPrompt(input);
      const { data, model, tokensUsed } = await openRouterService.completeJson(
        [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        interviewQuestionsSchema,
      );
      return {
        data: data.questions.slice(0, input.count).map((q) => ({ id: nanoid(10), ...q })),
        model,
        tokensUsed,
      };
    },
    fallback: () => generateInterviewQuestions(input),
    summarize: (data) => `questions=${data.length}`,
  });
}

export interface InterviewEvaluation {
  answers: InterviewAnswer[];
  overallScore: number;
  recommendation: RecommendationLevel;
  feedback: string;
}

export async function runInterviewEvaluationAgent(input: {
  role: string;
  questions: InterviewQuestion[];
  submitted: { questionId: string; answer: string }[];
  userId?: string | null;
}): Promise<AgentResult<InterviewEvaluation>> {
  return runAgent<InterviewEvaluation>({
    agentName: "InterviewAgent",
    userId: input.userId,
    inputSummary: `answers=${input.submitted.length}`,
    remote: async () => {
      const transcript = input.submitted
        .map((entry) => {
          const question = input.questions.find((q) => q.id === entry.questionId);
          return `Question id: ${entry.questionId}\nCategory: ${question?.category ?? "Technical"}\nQ: ${question?.question ?? "unknown"}\nA: ${entry.answer}`;
        })
        .join("\n\n");
      const prompt = interviewEvaluationPrompt({ role: input.role, transcript });
      const { data, model, tokensUsed } = await openRouterService.completeJson(
        [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        interviewEvaluationSchema,
      );
      const answers: InterviewAnswer[] = input.submitted.map((entry) => {
        const evaluation = data.evaluations.find((e) => e.questionId === entry.questionId);
        return {
          questionId: entry.questionId,
          answer: entry.answer,
          score: roundScore(evaluation?.score ?? 0),
          feedback: evaluation?.feedback ?? "No feedback returned for this answer.",
        };
      });
      return {
        data: { answers, overallScore: roundScore(data.overallScore), recommendation: data.recommendation, feedback: data.feedback },
        model,
        tokensUsed,
      };
    },
    fallback: () => evaluateInterviewDeterministic(input.questions, input.submitted),
    summarize: (data) => `score=${data.overallScore} rec=${data.recommendation}`,
  });
}
