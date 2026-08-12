import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";

/** POST /api/admin/hr/:id/send-invite - re-issues credentials and emails the invite. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    const result = await hrService.sendInvite(session, id);
    return success(result, result.delivered ? "Invitation email sent" : "Invitation queued in the outbox");
  } catch (error) {
    return handleApiError(error, "admin.hr.send-invite");
  }
}
