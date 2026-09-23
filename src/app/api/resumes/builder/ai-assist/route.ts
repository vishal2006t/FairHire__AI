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
    const { action, text, context } = body;

    const result = await resumeBuilderService.improveWithAi(action || "summary", text || "", context);
    return success(result, "AI suggestion generated");
  } catch (error) {
    return handleApiError(error, "resumes.builder.ai_assist");
  }
}
