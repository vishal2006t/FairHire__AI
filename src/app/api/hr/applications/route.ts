import type { NextRequest } from "next/server";
import { applicationStatusSchema } from "@/features/jobs/validation/job.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireHrPermission } from "@/middleware/permissions";
import { jobService } from "@/services/job/job.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireHrPermission("viewCandidates");
    const pipeline = await jobService.pipelineForRecruiter(session);
    return success(pipeline, "Pipeline loaded");
  } catch (error) {
    return handleApiError(error, "hr.pipeline");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireHrPermission("shortlistCandidates");
    const body = applicationStatusSchema.parse(await request.json());
    const application = await jobService.updateApplicationStatus(session, body.applicationId, body.status, body.notes);
    return success(application, "Application updated");
  } catch (error) {
    return handleApiError(error, "hr.application.status");
  }
}
