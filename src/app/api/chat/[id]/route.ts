import type { NextRequest } from "next/server";
import { renameChatSchema } from "@/features/chat/validation/chat.schema";
import { handleApiError, success } from "@/lib/api-response";
import { NotFoundError } from "@/lib/errors";
import { requireSession } from "@/middleware/auth";
import { chatService } from "@/services/chat/chat.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!id || id === "null" || id === "undefined") {
      throw new NotFoundError("Conversation not found.");
    }
    const thread = await chatService.getMessages(session, id);
    return success(thread, "Conversation loaded");
  } catch (error) {
    return handleApiError(error, "chat.detail");
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!id || id === "null" || id === "undefined") {
      throw new NotFoundError("Conversation not found.");
    }
    const body = renameChatSchema.parse(await request.json());
    await chatService.rename(session, id, body.title);
    return success({ renamed: true }, "Conversation renamed");
  } catch (error) {
    return handleApiError(error, "chat.rename");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!id || id === "null" || id === "undefined") {
      throw new NotFoundError("Conversation not found.");
    }
    await chatService.remove(session, id);
    return success({ deleted: true }, "Conversation deleted");
  } catch (error) {
    return handleApiError(error, "chat.delete");
  }
}
