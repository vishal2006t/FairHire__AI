import type { NextRequest } from "next/server";
import { z } from "zod";
import { DIGITAL_PROVIDERS } from "@/constants";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { digitalProfileService } from "@/services/profile/digital-profile.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    const summary = await digitalProfileService.summary(session.sub);
    return success(summary, "Digital score loaded");
  } catch (error) {
    return handleApiError(error, "profile.digital-score");
  }
}

/** Privacy: candidates can disconnect any analysed profile at any time. */
export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = z.object({ provider: z.enum(DIGITAL_PROVIDERS) }).parse(await request.json());
    await digitalProfileService.remove(session.sub, body.provider);
    return success({ removed: true }, "Profile disconnected");
  } catch (error) {
    return handleApiError(error, "profile.digital-score.delete");
  }
}
