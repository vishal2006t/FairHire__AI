import type { NextRequest } from "next/server";
import { registerSchema } from "@/features/authentication/validation/auth.schema";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/**
 * Public self-service registration - candidates only.
 * HR accounts are provisioned by the CEO and the super admin is bootstrapped
 * from configuration, so neither can be created through this endpoint.
 */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(clientIdentifier(request), "auth");
    const body = registerSchema.parse(await request.json());
    const result = await authService.register({ ...body, role: "CANDIDATE" });
    return success(result, "Account created successfully", 201);
  } catch (error) {
    return handleApiError(error, "auth.register");
  }
}
