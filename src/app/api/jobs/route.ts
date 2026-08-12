import type { NextRequest } from "next/server";
import { jobSchema } from "@/features/jobs/validation/job.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { requireHrPermission } from "@/middleware/permissions";
import { jobService } from "@/services/job/job.service";
import type { JobStatus } from "@/constants";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSession();
    const { searchParams } = new URL(request.url);
    const mine = searchParams.get("mine") === "true";
    const session = await requireSession();
    const result = await jobService.list({
      status: (searchParams.get("status") as JobStatus | null) ?? undefined,
      search: searchParams.get("search") ?? undefined,
      createdBy: mine ? session.sub : undefined,
      page: Number(searchParams.get("page") ?? 1),
      limit: Number(searchParams.get("limit") ?? 20),
    });
    return success(result, "Jobs loaded");
  } catch (error) {
    return handleApiError(error, "jobs.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireHrPermission("manageJobs");
    const body = jobSchema.parse(await request.json());
    const job = await jobService.create(session, body);
    return success(job, "Job created", 201);
  } catch (error) {
    return handleApiError(error, "jobs.create");
  }
}
