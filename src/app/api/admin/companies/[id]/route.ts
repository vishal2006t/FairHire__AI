import type { NextRequest } from "next/server";
import { updateCompanySchema } from "@/features/companies/validation/company.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { companyService } from "@/services/company/company.service";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    const body = updateCompanySchema.parse(await request.json());
    return success(await companyService.update(session, id, body), "Company updated");
  } catch (error) {
    return handleApiError(error, "admin.companies.update");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSuperAdmin();
    const { id } = await params;
    await companyService.remove(session, id);
    return success({ deleted: true }, "Company deleted");
  } catch (error) {
    return handleApiError(error, "admin.companies.delete");
  }
}
