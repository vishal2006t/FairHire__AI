import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { resumeService } from "@/services/resume/resume.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ resumeId: string }> }) {
  try {
    const session = await requireSession();
    const { resumeId } = await params;
    const detail = await resumeService.getDetail(session, resumeId);
    return success(detail.analysis, "Analysis loaded");
  } catch (error) {
    return handleApiError(error, "analysis.get");
  }
}
