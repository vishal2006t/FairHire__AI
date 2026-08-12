import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { anonymizeResumeText, type AnonymizationResult } from "@/services/resume/anonymizer.service";

/**
 * BiasAgent - strips identity signals before any evaluation happens.
 * Deterministic by design: fairness must never depend on a probabilistic model.
 */
export async function runBiasAgent(rawText: string, userId?: string | null): Promise<AgentResult<AnonymizationResult>> {
  return runAgent<AnonymizationResult>({
    agentName: "BiasAgent",
    userId,
    inputSummary: `chars=${rawText.length}`,
    fallback: () => anonymizeResumeText(rawText),
    summarize: (data) => `findings=${data.findings.length} biasScore=${data.biasScore}`,
  });
}
