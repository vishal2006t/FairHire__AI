import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { analyticsService } from "@/services/analytics/analytics.service";
import { superAdminService } from "@/services/super-admin/super-admin.service";

export const dynamic = "force-dynamic";

/** GET /api/admin/dashboard - CEO metrics plus platform/AI observability. */
export async function GET() {
  try {
    await requireSuperAdmin();
    const [ceo, platform] = await Promise.all([superAdminService.dashboard(), analyticsService.adminDashboard()]);
    return success({ ...ceo, platform }, "CEO dashboard loaded");
  } catch (error) {
    return handleApiError(error, "admin.dashboard");
  }
}
