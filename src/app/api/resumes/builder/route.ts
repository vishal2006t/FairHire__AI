import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { resumeBuilderService, type ResumeBuilderInput } from "@/services/resume/resume-builder.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const searchParams = request.nextUrl.searchParams;
    const importResumeId = searchParams.get("importResumeId");
    const fromProfile = searchParams.get("fromProfile");

    if (importResumeId) {
      const data = await resumeBuilderService.fromParsedResume(session.sub, importResumeId);
      return success(data, "Imported from parsed resume");
    }

    if (fromProfile === "true") {
      const data = await resumeBuilderService.fromCandidateProfile(session.sub);
      return success(data, "Imported from candidate profile");
    }

    return success({}, "Resume builder ready");
  } catch (error) {
    return handleApiError(error, "resumes.builder.get");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub);

    const body = (await request.json()) as ResumeBuilderInput;
    const resume = await resumeBuilderService.create(session.sub, body);

    return success(resume, "Resume created successfully", 201);
  } catch (error) {
    return handleApiError(error, "resumes.builder.create");
  }
}
