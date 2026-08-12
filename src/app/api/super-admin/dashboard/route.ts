import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { superAdminService } from "@/services/super-admin/super-admin.service";

export const dynamic = "force-dynamic";

/** CEO dashboard metrics. Mirrored at /api/admin/dashboard for convenience. */
export async function GET() {
  try {
    await requireSuperAdmin();
    const data = await superAdminService.dashboard();
    return success(data, "CEO dashboard loaded");
  } catch (error) {
    return handleApiError(error, "super-admin.dashboard");
  }
}
