import type { NextRequest } from "next/server";
import { analyzeResumeSchema } from "@/features/resume/validation/resume.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { resumeService } from "@/services/resume/resume.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const body = analyzeResumeSchema.parse(await request.json());
    const analysis = await resumeService.reanalyze(session, body.resumeId, body.jobId);
    return success(analysis, "Analysis complete");
  } catch (error) {
    return handleApiError(error, "analysis.resume");
  }
}
