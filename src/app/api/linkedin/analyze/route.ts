import type { NextRequest } from "next/server";
import { linkedinSchema } from "@/features/digital-profile/validation/digital.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { digitalProfileService } from "@/services/profile/digital-profile.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** LinkedIn is analysed from candidate-supplied public content only (no scraping). */
export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const body = linkedinSchema.parse(await request.json());
    const profile = await digitalProfileService.analyzeLinkedin(session.sub, body);
    return success(profile, "LinkedIn profile analysed");
  } catch (error) {
    return handleApiError(error, "linkedin.analyze");
  }
}
