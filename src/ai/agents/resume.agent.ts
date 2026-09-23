import { resumeAnalysisSchema, type ResumeAnalysisResult } from "@/ai/schemas";
import { resumeAnalysisPrompt } from "@/ai/prompts";
import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { analyzeResumeDeterministic, type JobContext } from "@/services/ai/deterministic/resume-engine";
import { openRouterService } from "@/services/ai/openrouter.service";

export interface ResumeAgentInput {
  anonymizedText: string;
  biasScore: number;
  biasFindings: string[];
  job?: JobContext;
  userId?: string | null;
}

function jobContextToText(job?: JobContext): string | undefined {
  if (!job) return undefined;
  return [
    job.title ? `Title: ${job.title}` : "",
    job.requiredSkills.length ? `Required skills: ${job.requiredSkills.join(", ")}` : "",
    job.niceToHaveSkills?.length ? `Nice to have: ${job.niceToHaveSkills.join(", ")}` : "",
    typeof job.experienceRequired === "number" ? `Experience required: ${job.experienceRequired} years` : "",
    job.description ? `Description: ${job.description.slice(0, 2500)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** ResumeAgent - full merit evaluation of an anonymised resume. */
export async function runResumeAgent(input: ResumeAgentInput): Promise<AgentResult<ResumeAnalysisResult>> {
  const deterministic = () =>
    analyzeResumeDeterministic({
      anonymizedText: input.anonymizedText,
      biasScore: input.biasScore,
      biasFindings: input.biasFindings,
      job: input.job,
    });

  return runAgent<ResumeAnalysisResult>({
    agentName: "ResumeAgent",
    userId: input.userId,
    inputSummary: `chars=${input.anonymizedText.length} job=${input.job?.title ?? "none"}`,
    remote: async () => {
      const prompt = resumeAnalysisPrompt({
        resumeText: input.anonymizedText.slice(0, 14_000),
        jobContext: jobContextToText(input.job),
      });
      const { data, model, tokensUsed } = await openRouterService.completeJson(
        [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        resumeAnalysisSchema,
      );
      // Bias findings and ALL structured scores are authoritative from the
      // deterministic engine - the LLM only explains them, never decides them.
      const det = deterministic();
      return {
        data: {
          ...data,
          biasScore: input.biasScore,
          biasFindings: input.biasFindings,
          fairHireScore: det.fairHireScore,
          categoryScores: det.categoryScores,
          rating: det.rating,
          jobReadiness: det.jobReadiness,
          scoreVersion: det.scoreVersion,
          internships: det.internships,
          achievements: det.achievements,
          department: det.department,
          degree: det.degree,
          graduationYear: det.graduationYear,
          studentStatus: det.studentStatus,
        },
        model,
        tokensUsed,
      };
    },
    fallback: deterministic,
    summarize: (data) => `fairHire=${data.fairHireScore} ats=${data.atsScore} rec=${data.recommendation}`,
  });
}
