import type { NextRequest } from "next/server";
import { createHrSchema, hrListQuerySchema } from "@/features/hr-management/validation/hr.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { hrService } from "@/services/hr/hr.service";

export const dynamic = "force-dynamic";

/** GET /api/admin/hr - paginated, filterable HR directory (CEO only). */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const filters = hrListQuerySchema.parse(Object.fromEntries(searchParams.entries()));
    const result = await hrService.list(filters);
    return success(result, "HR accounts loaded");
  } catch (error) {
    return handleApiError(error, "admin.hr.list");
  }
}

/** POST /api/admin/hr - alias of /api/admin/hr/create. */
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
