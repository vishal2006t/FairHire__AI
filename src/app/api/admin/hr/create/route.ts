import type { NextRequest } from "next/server";
import { createHrSchema } from "@/features/hr-management/validation/hr.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/hr/create
 * Provisions an HR account with an auto-generated employee id and temporary
 * password, then sends the invitation email. CEO (SUPER_ADMIN) only.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    const body = createHrSchema.parse(await request.json());
    const result = await hrService.create(session, body);
    return success(result, "HR account created", 201);
  } catch (error) {
    return handleApiError(error, "admin.hr.create");
  }
}
