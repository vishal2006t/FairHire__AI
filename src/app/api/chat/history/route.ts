import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { chatService } from "@/services/chat/chat.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    const chats = await chatService.listChats(session.sub);
    return success(chats, "Chat history loaded");
  } catch (error) {
    return handleApiError(error, "chat.history");
  }
}
