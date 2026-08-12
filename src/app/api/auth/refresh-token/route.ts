import { handleApiError, success } from "@/lib/api-response";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/** POST /api/auth/refresh-token - rotates the access token from the refresh cookie. */
export async function POST() {
  try {
    const result = await authService.refresh();
    return success(result, "Session refreshed");
  } catch (error) {
    return handleApiError(error, "auth.refresh-token");
  }
}
