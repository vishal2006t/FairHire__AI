import { handleApiError, success } from "@/lib/api-response";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await authService.refresh();
    return success(user, "Session refreshed");
  } catch (error) {
    return handleApiError(error, "auth.refresh");
  }
}
