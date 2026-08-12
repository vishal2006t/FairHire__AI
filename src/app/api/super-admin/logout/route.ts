import { handleApiError, success } from "@/lib/api-response";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const session = await authService.currentSession();
    await authService.logout(session?.sub);
    return success({ loggedOut: true }, "Signed out");
  } catch (error) {
    return handleApiError(error, "super-admin.logout");
  }
}
