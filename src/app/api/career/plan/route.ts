import type { NextRequest } from "next/server";
import { z } from "zod";
import { runCareerAgent } from "@/ai/agents/career.agent";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.object({ targetRole: z.string().min(2).max(120) });

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const body = schema.parse(await request.json());
    const [profile, analysis] = await Promise.all([
      userRepository.findProfile(session.sub),
      analysisRepository.latestForCandidate(session.sub),
    ]);
    const result = await runCareerAgent({
      targetRole: body.targetRole,
      skills: analysis?.skills ?? profile?.skills ?? [],
      analysisSummary: analysis ? `FairHire ${analysis.fairhireScore}/100, gaps: ${analysis.missingSkills.join(", ") || "none"}` : "",
      userId: session.sub,
    });
    return success({ plan: result.data, engine: result.engine }, "Career plan generated");
  } catch (error) {
    return handleApiError(error, "career.plan");
  }
}
