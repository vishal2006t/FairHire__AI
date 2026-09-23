import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireHrPermission } from "@/middleware/permissions";
import { jobService } from "@/services/job/job.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireHrPermission("viewCandidates");
    const { searchParams } = new URL(request.url);
    const candidates = await jobService.rankCandidates({
      jobId: searchParams.get("jobId") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      minScore: searchParams.get("minScore") ? Number(searchParams.get("minScore")) : undefined,
      limit: Number(searchParams.get("limit") ?? 50),
    });
    return success(candidates, "Candidates ranked by merit");
  } catch (error) {
    return handleApiError(error, "hr.candidates");
  }
}
