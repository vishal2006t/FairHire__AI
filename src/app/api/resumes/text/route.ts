import type { NextRequest } from "next/server";
import { pastedResumeSchema } from "@/features/resume/validation/resume.schema";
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
    const body = pastedResumeSchema.parse(await request.json());
    const result = await resumeService.ingestText(session.sub, body.fileName, body.content, body.jobId);
    return success(result, "Resume analysed successfully", 201);
  } catch (error) {
    return handleApiError(error, "resumes.text");
  }
}
