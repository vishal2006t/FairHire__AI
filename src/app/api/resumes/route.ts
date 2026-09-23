import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { resumeService } from "@/services/resume/resume.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const session = await requireSession();
    const items = await resumeService.listForCandidate(session.sub);
    return success(items, "Resumes loaded");
  } catch (error) {
    return handleApiError(error, "resumes.list");
  }
}

/** Multipart upload -> extraction -> OCR fallback -> multi-agent analysis. */
export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const formData = await request.formData();
    const file = formData.get("file");
    const jobId = formData.get("jobId");
    if (!(file instanceof File)) {
      return success({ uploaded: false }, "No file supplied", 400);
    }
    const result = await resumeService.uploadAndAnalyze(session.sub, file, typeof jobId === "string" && jobId ? jobId : undefined);
    return success(result, "Resume analysed successfully", 201);
  } catch (error) {
    return handleApiError(error, "resumes.upload");
  }
}
