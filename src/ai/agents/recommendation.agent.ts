import { scoringConfig, type RecommendationLevel } from "@/config/scoring.config";
import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import type { ResumeAnalysisResult } from "@/ai/schemas";

export interface HiringRecommendation {
  recommendation: RecommendationLevel;
  confidence: number;
  rationale: string[];
}

/** RecommendationAgent - converts merit signals into an explainable hiring call. */
export async function runRecommendationAgent(input: {
  analysis: ResumeAnalysisResult;
  digitalScore?: number;
  interviewScore?: number;
  userId?: string | null;
}): Promise<AgentResult<HiringRecommendation>> {
  return runAgent<HiringRecommendation>({
    agentName: "RecommendationAgent",
    userId: input.userId,
    inputSummary: `fairHire=${input.analysis.fairHireScore}`,
    fallback: () => {
      const weights = [
        { value: input.analysis.fairHireScore, weight: 0.6 },
        { value: input.digitalScore ?? input.analysis.fairHireScore, weight: 0.2 },
        { value: input.interviewScore ?? input.analysis.skillScore, weight: 0.2 },
      ];
      const composite = weights.reduce((sum, item) => sum + item.value * item.weight, 0);
      const { strongHire, hire, maybe } = scoringConfig.recommendationThresholds;
      const recommendation: RecommendationLevel =
        composite >= strongHire ? "Strong Hire" : composite >= hire ? "Hire" : composite >= maybe ? "Maybe Hire" : composite >= 35 ? "Needs Improvement" : "Not Recommended";

      const rationale = [
        `Merit score ${input.analysis.fairHireScore}/100 across skills, experience, projects and education.`,
        input.digitalScore !== undefined ? `Verified proof of work score ${input.digitalScore}/100.` : "No external proof-of-work connected yet.",
        input.interviewScore !== undefined ? `Structured interview score ${input.interviewScore}/100.` : "Interview not completed.",
        input.analysis.missingSkills.length ? `Gaps to probe in interview: ${input.analysis.missingSkills.slice(0, 4).join(", ")}.` : "No critical skill gaps detected.",
      ];
      return { recommendation, confidence: Math.round(composite), rationale };
    },
    summarize: (data) => `${data.recommendation} (${data.confidence})`,
  });
}
