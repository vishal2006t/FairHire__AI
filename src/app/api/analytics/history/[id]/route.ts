import type { NextRequest } from "next/server";
import { chartHistoryRepository } from "@/db/repositories/chart-history.repository";
import { handleApiError, success } from "@/lib/api-response";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { requireSession } from "@/middleware/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const item = await chartHistoryRepository.findById(id);
    if (!item) {
      throw new NotFoundError("Chart history item not found");
    }

    if (item.userId !== session.sub && session.role !== "SUPER_ADMIN") {
      throw new ForbiddenError("Unauthorized access to chart history item");
    }

    return success(item, "Chart history item retrieved");
  } catch (err) {
    return handleApiError(err, "analytics.history.get");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const deleted = await chartHistoryRepository.delete(id, session.sub);
    if (!deleted) {
      throw new NotFoundError("Chart history item not found or unauthorized");
    }

    return success({ id, deleted: true }, "Chart history item deleted");
  } catch (err) {
    return handleApiError(err, "analytics.history.delete");
  }
}
