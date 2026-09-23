import { chatSystemPrompt } from "@/ai/prompts";
import { runAgent, type AgentResult } from "@/ai/agents/base.agent";
import { buildOfflineAnswer } from "@/services/ai/deterministic/knowledge-base";
import { openRouterService, type ChatMessage } from "@/services/ai/openrouter.service";
import { formatTimeIST, isTimeQuestion, buildTimeAnswer } from "@/lib/time";

export interface ChatAgentInput {
  userId: string;
  userName: string;
  role: string;
  message: string;
  history: { role: "USER" | "ASSISTANT" | "SYSTEM"; content: string }[];
  context?: string;
  /** Optional note describing the conversation state (e.g. a follow-up reference). */
  followUpNote?: string;
}

/** ChatAgent - conversational assistant with memory, degrading to the offline KB. */
export async function runChatAgent(input: ChatAgentInput): Promise<AgentResult<string>> {
  return runAgent<string>({
    agentName: "ChatAgent",
    userId: input.userId,
    inputSummary: input.message.slice(0, 160),
    remote: async () => {
      // The real current time in IST is always injected as structured context so
      // the model reports the correct time instead of guessing.
      const currentTime = formatTimeIST();
      const messages: ChatMessage[] = [
        { role: "system", content: chatSystemPrompt({ userName: input.userName, role: input.role, context: input.context, nowIST: currentTime }) },
        ...input.history.slice(-12).map((entry) => ({
          role: entry.role === "USER" ? ("user" as const) : entry.role === "ASSISTANT" ? ("assistant" as const) : ("system" as const),
          content: entry.content,
        })),
        { role: "user", content: input.followUpNote ? `[Context: ${input.followUpNote}]\n${input.message}` : input.message },
      ];
      const result = await openRouterService.complete(messages, { temperature: 0.6 });
      return { data: result.content, model: result.model, tokensUsed: result.tokensUsed };
    },
    fallback: () => {
      // Time questions are answered from the real clock even without the LLM.
      if (isTimeQuestion(input.message)) return buildTimeAnswer();
      return buildOfflineAnswer(input.message, input.userName);
    },
    summarize: (data) => `chars=${data.length}`,
  });
}
