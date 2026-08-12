import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/hr/:id/reset-password
 * Generates a new temporary password and forces rotation at the next sign-in.
 * The plain value is returned once so the CEO can relay it if email is offline.
 */
export async function PATCH(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    const result = await hrService.resetPassword(session, id, true);
    return success(result, "Temporary password issued");
  } catch (error) {
    return handleApiError(error, "admin.hr.reset-password");
  }
}
