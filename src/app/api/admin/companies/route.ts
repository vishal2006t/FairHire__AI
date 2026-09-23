import type { NextRequest } from "next/server";
import { companySchema } from "@/features/companies/validation/company.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { companyService } from "@/services/company/company.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const items = await companyService.list(searchParams.get("search") ?? undefined);
    return success({ items, total: items.length }, "Companies loaded");
  } catch (error) {
    return handleApiError(error, "admin.companies.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    const body = companySchema.parse(await request.json());
    return success(await companyService.create(session, body), "Company created", 201);
  } catch (error) {
    return handleApiError(error, "admin.companies.create");
  }
}
