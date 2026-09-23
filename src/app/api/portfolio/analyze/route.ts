import type { NextRequest } from "next/server";
import { portfolioSchema } from "@/features/digital-profile/validation/digital.schema";
import { handleApiError, success } from "@/lib/api-response";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/middleware/auth";
import { digitalProfileService } from "@/services/profile/digital-profile.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    enforceRateLimit(session.sub, "ai");
    const body = portfolioSchema.parse(await request.json());
    const profile = await digitalProfileService.analyzePortfolio(session.sub, body.url);
    return success(profile, "Portfolio analysed");
  } catch (error) {
    return handleApiError(error, "portfolio.analyze");
  }
}
