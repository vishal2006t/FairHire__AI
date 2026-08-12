import { handleApiError, success } from "@/lib/api-response";
import { ForbiddenError } from "@/lib/errors";
import { requireSession } from "@/middleware/auth";
import { analyticsService } from "@/services/analytics/analytics.service";

export const dynamic = "force-dynamic";

/**
 * Role-aware analytics. Each role receives only its own scope; platform-wide
 * figures are reserved for the CEO, matching the `/api/admin/*` policy.
 */
export async function GET() {
  try {
    const session = await requireSession();
    if (session.role === "CANDIDATE") return success(await analyticsService.candidateDashboard(session), "Analytics loaded");
    if (session.role === "HR") return success(await analyticsService.hrDashboard(session), "Analytics loaded");
    if (session.role === "SUPER_ADMIN") return success(await analyticsService.adminDashboard(), "Analytics loaded");
    throw new ForbiddenError("No analytics scope is available for this role.");
  } catch (error) {
    return handleApiError(error, "analytics.get");
  }
}
