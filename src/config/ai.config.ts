import { env } from "@/config/env";

export type AiEngine = "openrouter" | "deterministic";

/** All AI runtime knobs live here, sourced from the environment. */
export const aiConfig = {
  get provider() {
    return "openrouter" as const;
  },
  get baseUrl() {
    return env().OPENROUTER_BASE_URL;
  },
  get apiKey() {
    return env().OPENROUTER_API_KEY ?? "";
  },
  get model() {
    return env().OPENROUTER_MODEL;
  },
  get visionModel() {
    return env().OPENROUTER_VISION_MODEL;
  },
  get timeout() {
    return env().AI_TIMEOUT;
  },
  get maxTokens() {
    return env().AI_MAX_TOKENS;
  },
  get temperature() {
    return env().AI_TEMPERATURE;
  },
  get retryCount() {
    return env().AI_RETRY_COUNT;
  },
  /** When no provider key is configured the deterministic engine is used. */
  get isRemoteEnabled() {
    return Boolean(env().OPENROUTER_API_KEY);
  },
} as const;
