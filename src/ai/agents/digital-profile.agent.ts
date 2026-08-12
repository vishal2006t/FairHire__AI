import { digitalProfilePrompt } from "@/ai/prompts";
import { digitalProfileAnalysisSchema, type DigitalProfileAnalysis } from "@/ai/schemas";
import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { openRouterService } from "@/services/ai/openrouter.service";
import type { DigitalProvider } from "@/constants";

/**
 * DigitalProfileAgent - turns raw proof-of-work data (GitHub, LeetCode,
 * portfolio, pasted LinkedIn summary) into an explainable score.
 * The deterministic scorer is supplied by each external service.
 */
export async function runDigitalProfileAgent(input: {
  provider: DigitalProvider;
  payload: string;
  deterministic: DigitalProfileAnalysis;
  userId?: string | null;
}): Promise<AgentResult<DigitalProfileAnalysis>> {
  return runAgent<DigitalProfileAnalysis>({
    agentName: "DigitalProfileAgent",
    userId: input.userId,
    inputSummary: `provider=${input.provider}`,
    remote: async () => {
      const prompt = digitalProfilePrompt({ provider: input.provider, payload: input.payload.slice(0, 10_000) });
      const { data, model, tokensUsed } = await openRouterService.completeJson(
        [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        digitalProfileAnalysisSchema,
      );
      return { data, model, tokensUsed };
    },
    fallback: () => input.deterministic,
    summarize: (data) => `score=${data.score}`,
  });
}
