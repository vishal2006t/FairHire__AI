import type { NextRequest } from "next/server";
import { applicationSchema } from "@/features/jobs/validation/job.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireRole, requireSession } from "@/middleware/auth";
import { jobService } from "@/services/job/job.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    const applications = await jobService.applicationsForCandidate(session.sub);
    return success(applications, "Applications loaded");
  } catch (error) {
    return handleApiError(error, "applications.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireRole("CANDIDATE");
    const body = applicationSchema.parse(await request.json());
    const application = await jobService.apply(session, body.jobId, body.resumeId);
    return success(application, "Application submitted", 201);
  } catch (error) {
    return handleApiError(error, "applications.create");
  }
}
