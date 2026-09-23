import type { NextRequest } from "next/server";
import { forgotPasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { superAdminService } from "@/services/super-admin/super-admin.service";

export const dynamic = "force-dynamic";

/**
 * Always responds with the same payload so the endpoint cannot be used to
 * discover whether an address is registered.
 */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(clientIdentifier(request), "auth");
    const body = forgotPasswordSchema.parse(await request.json());
    const result = await superAdminService.forgotPassword(body.email);
    return success(result, "If that account exists, a reset link has been issued.");
  } catch (error) {
    return handleApiError(error, "super-admin.forgot-password");
  }
}
