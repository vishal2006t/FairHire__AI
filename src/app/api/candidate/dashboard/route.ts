import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { analyticsService } from "@/services/analytics/analytics.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    const data = await analyticsService.candidateDashboard(session);
    return success(data, "Candidate dashboard loaded");
  } catch (error) {
    return handleApiError(error, "candidate.dashboard");
  }
}
