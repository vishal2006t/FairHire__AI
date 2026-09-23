import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { ForbiddenError } from "@/lib/errors";
import { requireSession } from "@/middleware/auth";
import { analyticsService } from "@/services/analytics/analytics.service";

export const dynamic = "force-dynamic";

function parseRangeDays(range: string | null): number {
  if (!range) return 14;
  switch (range.toLowerCase()) {
    case "7d":
      return 7;
    case "14d":
      return 14;
    case "30d":
      return 30;
    case "90d":
      return 90;
    case "1y":
    case "365d":
      return 365;
    default:
      const parsed = parseInt(range, 10);
      return Number.isFinite(parsed) && parsed > 0 ? Math.min(365, parsed) : 14;
  }
}

/**
 * Role-aware analytics. Each role receives only its own scope; platform-wide
 * figures are reserved for the CEO, matching the `/api/admin/*` policy.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const days = parseRangeDays(searchParams.get("range") ?? searchParams.get("days"));

    if (session.role === "CANDIDATE") {
      return success(await analyticsService.candidateDashboard(session), "Analytics loaded");
    }
    if (session.role === "HR") {
      return success(await analyticsService.hrDashboard(session, { days }), "Analytics loaded");
    }
    if (session.role === "SUPER_ADMIN") {
      return success(await analyticsService.adminDashboard({ days }), "Analytics loaded");
    }
    throw new ForbiddenError("No analytics scope is available for this role.");
  } catch (error) {
    return handleApiError(error, "analytics.get");
  }
}

