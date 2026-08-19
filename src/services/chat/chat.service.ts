import { runChatAgent } from "@/ai/agents/chat.agent";
import { chatRepository } from "@/db/repositories/chat.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { jobRepository } from "@/db/repositories/job.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { buildTimeAnswer, isTimeQuestion } from "@/lib/time";
import type { Chat, ChatMessage, ResumeAnalysis } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";
import { CareerRoadmap } from "@/db/mongo/models/resume.model";
import { TrainingRecommendation } from "@/db/mongo/models/platform.model";
import { connectMongo } from "@/db/mongo/connection";

export interface ChatTurnResult {
  chat: Chat;
  messages: ChatMessage[];
  engine: string;
}

/** Short replies that only make sense as a continuation of the previous turn. */
const SHORT_FOLLOWUPS = new Set([
  "yes", "y", "yeah", "yep", "sure", "ok", "okay", "alright", "go", "go ahead",
  "show me", "show it", "please", "yes please", "continue", "proceed", "tell me",
  "fine", "sounds good", "why", "how", "why?", "how?", "go on", "ok go",
]);

function titleFromMessage(message: string): string {
  const clean = message.replace(/\s+/g, " ").trim();
  return clean.length <= 48 ? clean : `${clean.slice(0, 45)}...`;
}

/** Deterministic job matching mirroring the platform's merit model (no AI). */
function matchJobSkills(job: { title: string; requiredSkills: string[] }, analysis: ResumeAnalysis | null): {
  title: string;
  matchScore: number;
  matched: string[];
  missing: string[];
} | null {
  const required = job.requiredSkills.map((s) => s.toLowerCase()).filter(Boolean);
  if (!analysis || required.length === 0) return null;
  const owned = new Set([...analysis.skills, ...analysis.matchedSkills].map((s) => s.toLowerCase()));
  const matched = required.filter((skill) => owned.has(skill));
  const missing = required.filter((skill) => !owned.has(skill));
  return {
    title: job.title,
    matchScore: Math.round((matched.length / required.length) * 100),
    matched,
    missing,
  };
}

/**
 * Real, current, role-appropriate context for the assistant. Only the logged-in
 * user's own data is loaded - never another user's information.
 */
async function buildChatContext(session: SessionPayload): Promise<string> {
  // Ensure MongoDB (Mongoose) connection is established before any model queries
  await connectMongo();

  const [profile, analysis] = await Promise.all([
    userRepository.findProfile(session.sub),
    analysisRepository.latestForCandidate(session.sub),
  ]);

  const lines: string[] = [`Logged in role: ${session.role}`];

  if (profile?.professionalTitle) lines.push(`Target role: ${profile.professionalTitle}`);
  if (profile?.skills.length) lines.push(`Profile skills: ${profile.skills.slice(0, 25).join(", ")}`);

    if (analysis) {
    lines.push(`Resume score: ${analysis.fairhireScore}/100 (ATS ${analysis.atsScore}/100).`);
    lines.push(`Resume rating: ${analysis.rating}.`);
    lines.push(`Job readiness: ${analysis.jobReadiness}/100.`);
    lines.push(`Resume strengths: ${analysis.strengths.slice(0, 4).join("; ") || "none recorded"}.`);
    lines.push(`Resume weaknesses: ${analysis.weaknesses.slice(0, 4).join("; ") || "none recorded"}.`);
    if (analysis.skills.length) lines.push(`Resume skills: ${analysis.skills.slice(0, 25).join(", ")}.`);
    if (analysis.missingSkills.length) lines.push(`Known skill gaps: ${analysis.missingSkills.slice(0, 10).join(", ")}.`);
    if (analysis.recommendation) lines.push(`Current recommendation: ${analysis.recommendation}.`);

    // Phase 2: Category scores for detailed score explanation
    if (analysis.categoryScores) {
      const cs = analysis.categoryScores;
      lines.push(`Category scores (0-100 each): technicalSkills=${cs.technicalSkills}, projects=${cs.projects}, experience=${cs.experience}, education=${cs.education}, certifications=${cs.certifications}, achievements=${cs.achievements}, structure=${cs.structure}, roleRelevance=${cs.roleRelevance}.`);
    }

    // Phase 2: Final-year / student status
    if (analysis.studentStatus) lines.push(`Student status: ${analysis.studentStatus}.`);
    if (analysis.department) lines.push(`Department: ${analysis.department}.`);
    if (analysis.degree) lines.push(`Degree: ${analysis.degree}.`);
    if (analysis.graduationYear) lines.push(`Expected graduation: ${analysis.graduationYear}.`);
    if (analysis.internships && analysis.internships.length) lines.push(`Internships: ${analysis.internships.slice(0, 5).join(", ")}.`);
    if (analysis.achievements && analysis.achievements.length) lines.push(`Achievements: ${analysis.achievements.slice(0, 5).join(", ")}.`);
  } else {
    lines.push("No resume analysis recorded for this user yet.");
  }

  // Real, published jobs matched against the candidate's actual skills.
  try {
    const { items } = await jobRepository.list({ status: "PUBLISHED", limit: 50 });
    const matches = items
      .map((job) => matchJobSkills(job, analysis))
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5);

    if (matches.length) {
      lines.push("Best matching published jobs (match % derived from real required skills):");
      for (const match of matches) {
        lines.push(`- ${match.title}: ${match.matchScore}% (matched: ${match.matched.join(", ") || "none"}; missing: ${match.missing.join(", ") || "none"}).`);
      }
    } else {
      lines.push("No published jobs available to match against yet.");
    }
  } catch {
    lines.push("Job catalogue could not be loaded right now.");
  }
  // Phase 2: Career roadmap
  try {
    const roadmap = await CareerRoadmap.findOne({ candidateId: session.sub, isDeleted: false }).lean().exec();
    if (roadmap && roadmap.steps.length > 0) {
      const completed = roadmap.steps.filter((s) => s.status === "COMPLETED").length;
      lines.push(`Career roadmap: ${roadmap.steps.length} steps, ${completed} completed (${roadmap.progress}% progress).`);
      lines.push(`Target role: ${roadmap.targetRole}.`);
      const nextSteps = roadmap.steps.filter((s) => s.status !== "COMPLETED").slice(0, 5);
      for (const step of nextSteps) {
        lines.push(`- Roadmap step: "${step.title}" (${step.status}, skills: ${step.skills.join(", ") || "none"}).`);
      }
    } else {
      lines.push("No career roadmap generated yet - upload a resume and check the dashboard to create one.");
    }
  } catch {
    lines.push("Career roadmap could not be loaded right now.");
  }

  // Phase 2: Training recommendations
  try {
    const trainings = await TrainingRecommendation.find({ candidateId: session.sub, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean()
      .exec();
    if (trainings.length > 0) {
      for (const t of trainings) {
        lines.push(`Training: "${t.courseName}" (status: ${t.status}, match: ${t.matchScore}%, skills: ${t.matchedSkills.join(", ") || "none"}).`);
      }
    } else {
      lines.push("No training recommendations yet.");
    }
  } catch {
    lines.push("Training recommendations could not be loaded right now.");
  }


  if (session.role !== "CANDIDATE") {
    lines.push("Privacy: only disclose the logged-in user's own data; never reveal other users' information.");
  }

  return lines.filter(Boolean).join("\n");
}

/**
 * Resolves short, ambiguous follow-ups ("Yes", "Why?") against the immediately
 * preceding assistant turn so they are never treated as standalone questions.
 */
function resolveFollowUp(message: string, history: ChatMessage[]): string | undefined {
  const trimmed = message.trim().replace(/[?!.]/g, "").toLowerCase();
  const isShort = SHORT_FOLLOWUPS.has(trimmed) || /^(yes|sure|ok|okay|show|tell|please|continue|why|how)\b/.test(trimmed);
  if (!isShort) return undefined;

  const lastAssistant = [...history].reverse().find((entry) => entry.role === "ASSISTANT");
  if (!lastAssistant) return undefined;

  const summary = lastAssistant.content.replace(/\s+/g, " ").slice(0, 260);
  return `The user just replied "${message}". This is a continuation of the previous exchange - the assistant's last message was: "${summary}". Interpret the short reply in that immediate context and respond using the user's real data provided above. Do NOT treat it as an unrelated standalone question.`;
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

    // Time questions are answered from the real clock only - never the model.
    if (isTimeQuestion(message)) {
      const answer = buildTimeAnswer();
      await chatRepository.addMessage(chat.id, "ASSISTANT", answer);
      await chatRepository.touchChat(chat.id, "system-clock");
      return { chat, messages: await chatRepository.listMessages(chat.id), engine: "system-clock" };
    }

    const context = await buildChatContext(session);
    const followUpNote = resolveFollowUp(message, history);

    const result = await runChatAgent({
      userId: session.sub,
      userName: session.name,
      role: session.role,
      message,
      history: history.map((entry) => ({ role: entry.role, content: entry.content })),
      context,
      followUpNote,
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