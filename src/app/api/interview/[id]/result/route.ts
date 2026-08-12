import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { interviewService } from "@/services/interview/interview.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const interview = await interviewService.detail(session, id);
    return success(interview, "Interview loaded");
  } catch (error) {
    return handleApiError(error, "interview.result");
  }
}
