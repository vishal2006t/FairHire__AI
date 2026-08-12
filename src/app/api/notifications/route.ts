import type { NextRequest } from "next/server";
import { z } from "zod";
import { notificationRepository } from "@/db/repositories/platform.repository";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";

export const dynamic = "force-dynamic";

const patchSchema = z.object({ id: z.string().uuid().optional(), markAll: z.boolean().optional() });

export async function GET() {
  try {
    const session = await requireSession();
    const [items, unread] = await Promise.all([
      notificationRepository.list(session.sub),
      notificationRepository.unreadCount(session.sub),
    ]);
    return success({ items, unread }, "Notifications loaded");
  } catch (error) {
    return handleApiError(error, "notifications.list");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = patchSchema.parse(await request.json());
    if (body.markAll) await notificationRepository.markAllRead(session.sub);
    else if (body.id) await notificationRepository.markRead(body.id, session.sub);
    return success({ updated: true }, "Notifications updated");
  } catch (error) {
    return handleApiError(error, "notifications.update");
  }
}
