import type { NextRequest } from "next/server";
import { loginSchema } from "@/features/authentication/validation/auth.schema";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ip = clientIdentifier(request);
    enforceRateLimit(ip, "auth");
    const body = loginSchema.parse(await request.json());
    const user = await authService.login({ ...body, ip, device: request.headers.get("user-agent") ?? undefined });
    return success(user, "Signed in successfully");
  } catch (error) {
    return handleApiError(error, "auth.login");
  }
}
