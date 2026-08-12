import { auditRepository } from "@/db/repositories/platform.repository";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";

export const dynamic = "force-dynamic";

/** GET /api/admin/audit - security trail with the acting user resolved. */
export async function GET() {
  try {
    await requireSuperAdmin();
    const items = await auditRepository.recentWithActor(60);
    return success({ items, total: items.length }, "Audit trail loaded");
  } catch (error) {
    return handleApiError(error, "admin.audit");
  }
}
