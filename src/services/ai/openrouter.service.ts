import { z } from "zod";
import { aiConfig } from "@/config/ai.config";
import { appConfig } from "@/config/app.config";
import { ExternalServiceError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessagePart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

export interface ChatMessage {
  role: ChatRole;
  content: string | ChatMessagePart[];
}

export interface CompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeout?: number;
  json?: boolean;
}

export interface CompletionResult {
  content: string;
  model: string;
  tokensUsed: number;
}

const completionResponseSchema = z.object({
  model: z.string().optional(),
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable().optional() }).optional() })).min(1),
  usage: z.object({ total_tokens: z.number().optional() }).optional(),
});

function extractJsonBlock(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] ?? raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return candidate.trim();
  return candidate.slice(start, end + 1).trim();
}

async function requestOnce(messages: ChatMessage[], options: CompletionOptions): Promise<CompletionResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout ?? aiConfig.timeout);
  try {
    const response = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiConfig.apiKey}`,
        "HTTP-Referer": appConfig.url,
        "X-Title": appConfig.name,
      },
      body: JSON.stringify({
        model: options.model ?? aiConfig.model,
        messages,
        temperature: options.temperature ?? aiConfig.temperature,
        max_tokens: options.maxTokens ?? aiConfig.maxTokens,
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new ExternalServiceError(
        response.status === 429 ? "AI provider rate limit reached. Please retry shortly." : "AI provider request failed.",
        detail.slice(0, 300),
      );
    }

    const parsed = completionResponseSchema.parse(await response.json());
    const content = parsed.choices[0]?.message?.content ?? "";
    if (!content.trim()) throw new ExternalServiceError("AI provider returned an empty response.");
    return { content, model: parsed.model ?? options.model ?? aiConfig.model, tokensUsed: parsed.usage?.total_tokens ?? 0 };
  } finally {
    clearTimeout(timeout);
  }
}

export const openRouterService = {
  get enabled(): boolean {
    return aiConfig.isRemoteEnabled;
  },

  /** Chat completion with bounded retries and exponential backoff. */
  async complete(messages: ChatMessage[], options: CompletionOptions = {}): Promise<CompletionResult> {
    if (!aiConfig.isRemoteEnabled) throw new ExternalServiceError("AI provider is not configured.");
    let lastError: unknown;
    for (let attempt = 0; attempt <= aiConfig.retryCount; attempt += 1) {
      try {
        return await requestOnce(messages, options);
      } catch (error) {
        lastError = error;
        logger.warn("openrouter.retry", { attempt, message: error instanceof Error ? error.message : "unknown" });
        if (attempt < aiConfig.retryCount) await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
      }
    }
    throw lastError instanceof ExternalServiceError ? lastError : new ExternalServiceError("AI provider unreachable.");
  },

  /** Completion + strict schema validation. Throws when the model breaks contract. */
  async completeJson<T>(messages: ChatMessage[], schema: z.ZodType<T>, options: CompletionOptions = {}): Promise<{ data: T; model: string; tokensUsed: number }> {
    const result = await this.complete(messages, { ...options, json: true });
    let payload: unknown;
    try {
      payload = JSON.parse(extractJsonBlock(result.content));
    } catch {
      throw new ExternalServiceError("AI provider returned malformed JSON.");
    }
    const parsed = schema.safeParse(payload);
    if (!parsed.success) throw new ExternalServiceError("AI response failed schema validation.", parsed.error.issues.slice(0, 3));
    return { data: parsed.data, model: result.model, tokensUsed: result.tokensUsed };
  },
};
