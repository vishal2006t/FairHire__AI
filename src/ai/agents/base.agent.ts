import { agentLogRepository } from "@/db/repositories/platform.repository";
import { logger } from "@/lib/logger";
import { openRouterService } from "@/services/ai/openrouter.service";
import type { AiAgentName } from "@/constants";
import type { AiEngine } from "@/config/ai.config";

export interface AgentResult<T> {
  data: T;
  engine: AiEngine;
  model: string | null;
  tokensUsed: number;
  executionTimeMs: number;
}

export interface AgentDefinition<T> {
  agentName: AiAgentName;
  userId?: string | null;
  inputSummary?: string;
  /** Remote (LLM) execution path. Omit to force the deterministic engine. */
  remote?: () => Promise<{ data: T; model: string; tokensUsed: number }>;
  /** Deterministic execution path - always available, never throws for provider reasons. */
  fallback: () => Promise<T> | T;
  summarize?: (data: T) => string;
}

/**
 * Executes an agent with observability and graceful degradation:
 * remote LLM first (when configured), deterministic engine otherwise.
 */
export async function runAgent<T>(definition: AgentDefinition<T>): Promise<AgentResult<T>> {
  const startedAt = Date.now();
  let engine: AiEngine = "deterministic";
  let model: string | null = null;
  let tokensUsed = 0;
  let data: T;
  let status = "SUCCESS";

  if (definition.remote && openRouterService.enabled) {
    try {
      const remote = await definition.remote();
      data = remote.data;
      engine = "openrouter";
      model = remote.model;
      tokensUsed = remote.tokensUsed;
    } catch (error) {
      status = "FALLBACK";
      logger.warn("agent.remote_failed", {
        agent: definition.agentName,
        message: error instanceof Error ? error.message : "unknown",
      });
      data = await definition.fallback();
    }
  } else {
    data = await definition.fallback();
  }

  const executionTimeMs = Date.now() - startedAt;
  try {
    await agentLogRepository.record({
      agentName: definition.agentName,
      userId: definition.userId ?? null,
      status,
      engine,
      modelUsed: model,
      inputSummary: definition.inputSummary,
      outputSummary: definition.summarize?.(data),
      tokensUsed,
      executionTimeMs,
    });
  } catch (error) {
    logger.warn("agent.log_failed", { agent: definition.agentName, message: error instanceof Error ? error.message : "unknown" });
  }

  return { data, engine, model, tokensUsed, executionTimeMs };
}
