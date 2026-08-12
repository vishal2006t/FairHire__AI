import type { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, success } from "@/lib/api-response";
import { requireHrPermission } from "@/middleware/permissions";
import { jobService } from "@/services/job/job.service";

export const dynamic = "force-dynamic";

const schema = z.object({ applicationId: z.string().uuid(), notes: z.string().max(1000).optional() });

export async function POST(request: NextRequest) {
  try {
    const session = await requireHrPermission("shortlistCandidates");
    const body = schema.parse(await request.json());
    const application = await jobService.updateApplicationStatus(session, body.applicationId, "SHORTLISTED", body.notes);
    return success(application, "Candidate shortlisted");
  } catch (error) {
    return handleApiError(error, "hr.shortlist");
  }
}
