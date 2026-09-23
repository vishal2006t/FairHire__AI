import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { resumeService } from "@/services/resume/resume.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const detail = await resumeService.getDetail(session, id);
    return success(detail, "Resume loaded");
  } catch (error) {
    return handleApiError(error, "resumes.detail");
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await request.json();
    const { resumeBuilderService } = await import("@/services/resume/resume-builder.service");
    const updated = await resumeBuilderService.update(session.sub, id, body);
    return success(updated, "Resume updated");
  } catch (error) {
    return handleApiError(error, "resumes.update");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await resumeService.remove(session, id);
    return success({ deleted: true }, "Resume deleted");
  } catch (error) {
    return handleApiError(error, "resumes.delete");
  }
}
