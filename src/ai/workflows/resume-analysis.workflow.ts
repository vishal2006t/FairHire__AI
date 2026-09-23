import { runBiasAgent } from "@/ai/agents/bias.agent";
import { runRecommendationAgent } from "@/ai/agents/recommendation.agent";
import { runResumeAgent } from "@/ai/agents/resume.agent";
import { runSkillAgent } from "@/ai/agents/skill.agent";
import type { ResumeAnalysisResult } from "@/ai/schemas";
import type { AiEngine } from "@/config/ai.config";
import type { JobContext } from "@/services/ai/deterministic/resume-engine";
import { cleanExtractedText } from "@/services/resume/anonymizer.service";

export interface ResumeWorkflowInput {
  rawText: string;
  job?: JobContext;
  userId?: string | null;
}

export interface ResumeWorkflowOutput {
  anonymizedText: string;
  analysis: ResumeAnalysisResult;
  engine: AiEngine;
  model: string | null;
  tokensUsed: number;
  processingTimeMs: number;
}

/**
 * Orchestrates the multi-agent resume pipeline:
 * clean -> BiasAgent (mask) -> ResumeAgent (score) -> SkillAgent (match) -> RecommendationAgent.
 * Each stage is independent and individually logged.
 */
export async function runResumeAnalysisWorkflow(input: ResumeWorkflowInput): Promise<ResumeWorkflowOutput> {
  const startedAt = Date.now();
  const cleaned = cleanExtractedText(input.rawText);

  const bias = await runBiasAgent(cleaned, input.userId);
  const biasFindings = bias.data.findings.map((finding) => `${finding.category}: ${finding.evidence}`);

  const resume = await runResumeAgent({
    anonymizedText: bias.data.anonymizedText,
    biasScore: bias.data.biasScore,
    biasFindings,
    job: input.job,
    userId: input.userId,
  });

  let analysis = resume.data;

  if (input.job?.requiredSkills.length) {
    const skillMatch = await runSkillAgent({
      text: bias.data.anonymizedText,
      requiredSkills: input.job.requiredSkills,
      userId: input.userId,
    });
    analysis = {
      ...analysis,
      skills: [...new Set([...analysis.skills, ...skillMatch.data.skills])],
      matchedSkills: skillMatch.data.matchedSkills,
      missingSkills: skillMatch.data.missingSkills,
    };
  }

  const recommendation = await runRecommendationAgent({ analysis, userId: input.userId });
  analysis = {
    ...analysis,
    recommendation: recommendation.data.recommendation,
    explanation: `${analysis.explanation} ${recommendation.data.rationale.join(" ")}`.trim(),
  };

  return {
    anonymizedText: bias.data.anonymizedText,
    analysis,
    engine: resume.engine,
    model: resume.model,
    tokensUsed: resume.tokensUsed + recommendation.tokensUsed,
    processingTimeMs: Date.now() - startedAt,
  };
}
