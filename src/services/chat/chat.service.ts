import { runChatAgent } from "@/ai/agents/chat.agent";
import { chatRepository } from "@/db/repositories/chat.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import type { Chat, ChatMessage } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";

export interface ChatTurnResult {
  chat: Chat;
  messages: ChatMessage[];
  engine: string;
}

function titleFromMessage(message: string): string {
  const clean = message.replace(/\s+/g, " ").trim();
  return clean.length <= 48 ? clean : `${clean.slice(0, 45)}...`;
}

export const chatService = {
  async listChats(userId: string): Promise<Chat[]> {
    return chatRepository.listChats(userId);
  },

  async getMessages(session: SessionPayload, chatId: string): Promise<{ chat: Chat; messages: ChatMessage[] }> {
    const chat = await chatRepository.findChat(chatId);
    if (!chat) throw new NotFoundError("Conversation not found.");
    if (chat.userId !== session.sub) throw new ForbiddenError();
    return { chat, messages: await chatRepository.listMessages(chatId) };
  },

  /** Sends a message, persists both turns and returns the updated thread. */
  async sendMessage(session: SessionPayload, message: string, chatId?: string): Promise<ChatTurnResult> {
    let chat: Chat | null = chatId ? await chatRepository.findChat(chatId) : null;
    if (chat && chat.userId !== session.sub) throw new ForbiddenError();
    if (!chat) chat = await chatRepository.createChat(session.sub, titleFromMessage(message));

    const history = await chatRepository.listMessages(chat.id, 24);
    await chatRepository.addMessage(chat.id, "USER", message);

    // Personal context keeps answers relevant without exposing identity attributes.
    const [profile, analysis] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.latestForCandidate(session.sub),
    ]);
    const context = [
      profile?.professionalTitle ? `Target role: ${profile.professionalTitle}` : "",
      profile?.skills.length ? `Skills: ${profile.skills.slice(0, 25).join(", ")}` : "",
      analysis ? `Latest FairHire score: ${analysis.fairhireScore}/100, ATS ${analysis.atsScore}/100.` : "",
      analysis?.missingSkills.length ? `Known gaps: ${analysis.missingSkills.slice(0, 8).join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const result = await runChatAgent({
      userId: session.sub,
      userName: session.name,
      role: session.role,
      message,
      history: history.map((entry) => ({ role: entry.role, content: entry.content })),
      context,
    });

    await chatRepository.addMessage(chat.id, "ASSISTANT", result.data);
    await chatRepository.touchChat(chat.id, result.model ?? "offline-knowledge-base");

    return {
      chat,
      messages: await chatRepository.listMessages(chat.id),
      engine: result.engine,
    };
  },

  async rename(session: SessionPayload, chatId: string, title: string): Promise<void> {
    const chat = await chatRepository.findChat(chatId);
    if (!chat) throw new NotFoundError("Conversation not found.");
    if (chat.userId !== session.sub) throw new ForbiddenError();
    await chatRepository.renameChat(chatId, title);
  },

  async remove(session: SessionPayload, chatId: string): Promise<void> {
    const chat = await chatRepository.findChat(chatId);
    if (!chat) throw new NotFoundError("Conversation not found.");
    if (chat.userId !== session.sub) throw new ForbiddenError();
    await chatRepository.removeChat(chatId);
  },
};
