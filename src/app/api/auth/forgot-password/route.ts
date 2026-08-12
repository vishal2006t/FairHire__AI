import type { NextRequest } from "next/server";
import { forgotPasswordSchema } from "@/features/authentication/validation/super-admin.schema";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/forgot-password
 * Recovery for every role. The response is constant regardless of whether the
 * address resolves, so the endpoint cannot be used to enumerate accounts.
 */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(clientIdentifier(request), "auth");
    const body = forgotPasswordSchema.parse(await request.json());
    const result = await authService.forgotPassword(body.email);
    return success(result, "If that account exists, a reset link has been issued.");
  } catch (error) {
    return handleApiError(error, "auth.forgot-password");
  }
}
