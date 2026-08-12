import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { superAdminService } from "@/services/super-admin/super-admin.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSuperAdmin();
    const profile = await superAdminService.profile(session.sub);
    return success(profile, "Super admin profile loaded");
  } catch (error) {
    return handleApiError(error, "super-admin.profile");
  }
}
