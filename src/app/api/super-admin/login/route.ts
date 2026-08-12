import type { NextRequest } from "next/server";
import { superAdminLoginSchema } from "@/features/authentication/validation/super-admin.schema";
import { handleApiError, success } from "@/lib/api-response";
import { clientIdentifier, enforceRateLimit } from "@/lib/rate-limit";
import { superAdminService } from "@/services/super-admin/super-admin.service";

export const dynamic = "force-dynamic";

/** POST /api/super-admin/login - CEO only. Any other role receives 403. */
export async function POST(request: NextRequest) {
  try {
    const ip = clientIdentifier(request);
    enforceRateLimit(ip, "auth");
    const body = superAdminLoginSchema.parse(await request.json());
    const result = await superAdminService.login({ ...body, ip, device: request.headers.get("user-agent") ?? undefined });
    return success(result, "Signed in as super admin");
  } catch (error) {
    return handleApiError(error, "super-admin.login");
  }
}
