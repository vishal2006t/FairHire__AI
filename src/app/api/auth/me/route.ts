import { failure, handleApiError, success } from "@/lib/api-response";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await authService.currentUser();
    if (!user) return failure("Not authenticated", "UNAUTHORIZED", 401);
    return success(user, "Current session");
  } catch (error) {
    return handleApiError(error, "auth.me");
  }
}
