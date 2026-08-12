import type { NextRequest } from "next/server";
import { jobSchema } from "@/features/jobs/validation/job.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { requireHrPermission } from "@/middleware/permissions";
import { jobService } from "@/services/job/job.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSession();
    const { id } = await params;
    const job = await jobService.detail(id);
    return success(job, "Job loaded");
  } catch (error) {
    return handleApiError(error, "jobs.detail");
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireHrPermission("manageJobs");
    const { id } = await params;
    const body = jobSchema.partial().parse(await request.json());
    const job = await jobService.update(session, id, body);
    return success(job, "Job updated");
  } catch (error) {
    return handleApiError(error, "jobs.update");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireHrPermission("manageJobs");
    const { id } = await params;
    await jobService.remove(session, id);
    return success({ deleted: true }, "Job deleted");
  } catch (error) {
    return handleApiError(error, "jobs.delete");
  }
}
