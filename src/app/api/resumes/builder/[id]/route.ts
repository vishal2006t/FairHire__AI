import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { resumeBuilderService, type ResumeBuilderInput } from "@/services/resume/resume-builder.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const resume = await resumeBuilderService.getById(session.sub, id);
    return success(resume, "Resume loaded");
  } catch (error) {
    return handleApiError(error, "resumes.builder.detail");
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub);
    const { id } = await params;
    const body = (await request.json()) as Partial<ResumeBuilderInput>;
    const updated = await resumeBuilderService.update(session.sub, id, body);
    return success(updated, "Resume saved successfully");
  } catch (error) {
    return handleApiError(error, "resumes.builder.update");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await resumeBuilderService.delete(session.sub, id);
    return success({ deleted: true }, "Resume deleted");
  } catch (error) {
    return handleApiError(error, "resumes.builder.delete");
  }
}
