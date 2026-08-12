import { handleApiError, success } from "@/lib/api-response";
import { requireHrPermission } from "@/middleware/permissions";
import { analyticsService } from "@/services/analytics/analytics.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireHrPermission("viewAnalytics");
    const data = await analyticsService.hrDashboard(session);
    return success(data, "HR dashboard loaded");
  } catch (error) {
    return handleApiError(error, "hr.dashboard");
  }
}
