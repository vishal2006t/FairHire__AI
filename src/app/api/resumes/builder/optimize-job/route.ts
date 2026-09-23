import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { resumeBuilderService } from "@/services/resume/resume-builder.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");

    const body = await request.json();
    const { resumeData, jobId, customTitle, customDescription } = body;

    const result = await resumeBuilderService.optimizeForJob(session.sub, resumeData, {
      jobId,
      customTitle,
      customDescription,
    });

    return success(result, "Job optimization analysis ready");
  } catch (error) {
    return handleApiError(error, "resumes.builder.optimize_job");
  }
}
