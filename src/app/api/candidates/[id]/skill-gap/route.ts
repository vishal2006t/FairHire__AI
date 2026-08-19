import type { NextRequest } from "next/server";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession, assertOwnershipOrStaff } from "@/middleware/auth";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { calculateSkillGap } from "@/services/career-roadmap";
import { userRepository } from "@/db/repositories/user.repository";

export const dynamic = "force-dynamic";

/** GET /api/candidates/[id]/skill-gap - current skill gaps for the candidate */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    assertOwnershipOrStaff(session, id);
    const [analysis, profile] = await Promise.all([
      analysisRepository.latestForCandidate(id),
      userRepository.findProfile(id),
    ]);

    const currentSkills = analysis?.skills ?? profile?.skills ?? [];
    const missingSkills = analysis?.missingSkills ?? [];

    // Extra computed gap from the target role (if a professional title exists)
    const targetRole = profile?.professionalTitle ?? null;

    return success(
      {
        candidateId: id,
        currentSkills,
        missingSkills,
        targetRole,
      },
      "Skill gap loaded",
    );
  } catch (error) {
    return handleApiError(error, "candidates.skill-gap");
  }
}