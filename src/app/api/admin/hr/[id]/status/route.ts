import type { NextRequest } from "next/server";
import { hrStatusSchema } from "@/features/hr-management/validation/hr.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";

/** PATCH /api/admin/hr/:id/status - suspend, reactivate or deactivate an HR account. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    const body = hrStatusSchema.parse(await request.json());
    return success(await hrService.setStatus(session, id, body.status), `HR account ${body.status.toLowerCase()}`);
  } catch (error) {
    return handleApiError(error, "admin.hr.status");
  }
}
