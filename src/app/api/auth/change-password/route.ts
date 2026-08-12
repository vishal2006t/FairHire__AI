import type { NextRequest } from "next/server";
import { changePasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/** Common password change for every role, including the HR first-login rotation. */
export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "auth");
    const body = changePasswordSchema.parse(await request.json());
    const result = await authService.changePassword(session.sub, body.currentPassword, body.newPassword);
    return success(result, "Password updated");
  } catch (error) {
    return handleApiError(error, "auth.change-password");
  }
}
