import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { buildCandidateReport } from "@/services/report";

export const dynamic = "force-dynamic";

/** GET /api/candidates/[id]/report - aggregated candidate report from real data */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);
    const report = await buildCandidateReport(id);
    return success(report, "Candidate report generated");
  } catch (error) {
    return handleApiError(error, "candidates.report");
  }
}