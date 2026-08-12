import type { NextRequest } from "next/server";
import { chatMessageSchema } from "@/features/chat/validation/chat.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { chatService } from "@/services/chat/chat.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const body = chatMessageSchema.parse(await request.json());
    const result = await chatService.sendMessage(session, body.message, body.chatId);
    return success(result, "Message processed");
  } catch (error) {
    return handleApiError(error, "chat.message");
  }
}
