import type { NextRequest } from "next/server";
import { changePasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSuperAdmin } from "@/middleware/auth";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    enforceRateLimit(session.sub, "auth");
    const body = changePasswordSchema.parse(await request.json());
    const result = await authService.changePassword(session.sub, body.currentPassword, body.newPassword);
    return success(result, "Password updated");
  } catch (error) {
    return handleApiError(error, "super-admin.change-password");
  }
}
