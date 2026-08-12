import type { NextRequest } from "next/server";
import { updateHrSchema } from "@/features/hr-management/validation/hr.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    return success(await hrService.detail(id), "HR account loaded");
  } catch (error) {
    return handleApiError(error, "admin.hr.detail");
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    const body = updateHrSchema.parse(await request.json());
    return success(await hrService.update(session, id, body), "HR account updated");
  } catch (error) {
    return handleApiError(error, "admin.hr.update");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    await hrService.remove(session, id);
    return success({ deleted: true }, "HR account deleted");
  } catch (error) {
    return handleApiError(error, "admin.hr.delete");
  }
}
