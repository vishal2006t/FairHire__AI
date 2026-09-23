import type { NextRequest } from "next/server";
import { resetPasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { superAdminService } from "@/services/super-admin/super-admin.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(clientIdentifier(request), "auth");
    const body = resetPasswordSchema.parse(await request.json());
    await superAdminService.resetPassword(body.token, body.newPassword);
    return success({ reset: true }, "Password has been reset. You can now sign in.");
  } catch (error) {
    return handleApiError(error, "super-admin.reset-password");
  }
}
