import { failure, handleApiError, success } from "@/lib/api-response";
import { hrRepository } from "@/db/repositories/hr.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { authService, resolveLandingRoute } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/** GET /api/auth/profile - role-aware profile for the authenticated user. */
export async function GET() {
  try {
    const user = await authService.currentUser();
    if (!user) return failure("Not authenticated", "UNAUTHORIZED", 401);

    const candidateProfile = user.role === "CANDIDATE" ? await userRepository.findProfile(user.id) : null;
    const hrRecord = user.role === "HR" ? await hrRepository.findByUserId(user.id) : null;

    return success(
      {
        ...user,
        redirectTo: resolveLandingRoute({ role: user.role, mustChangePassword: user.mustChangePassword }),
        candidateProfile,
        hrProfile: hrRecord?.profile ?? null,
      },
      "Profile loaded",
    );
  } catch (error) {
    return handleApiError(error, "auth.profile");
  }
}
