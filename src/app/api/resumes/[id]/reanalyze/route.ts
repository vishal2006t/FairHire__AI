import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { resumeService } from "@/services/resume/resume.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as { jobId?: string };
    const analysis = await resumeService.reanalyze(session, id, body.jobId);
    return success(analysis, "Resume re-analysed");
  } catch (error) {
    return handleApiError(error, "resumes.reanalyze");
  }
}
