import type { NextRequest } from "next/server";
import { profileSchema } from "@/features/authentication/validation/auth.schema";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { userRepository } from "@/db/repositories/user.repository";
import { digitalProfileService } from "@/services/profile/digital-profile.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    const [user, profile, digital] = await Promise.all([
      userRepository.findById(session.sub),
      userRepository.findProfile(session.sub),
      digitalProfileService.summary(session.sub),
    ]);
    return success({ user, profile, digital }, "Profile loaded");
  } catch (error) {
    return handleApiError(error, "users.profile.get");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = profileSchema.parse(await request.json());
    const { name, phone, ...profileFields } = body;
    if (name || phone) await userRepository.update(session.sub, { ...(name ? { name } : {}), ...(phone ? { phone } : {}) });
    const profile = await userRepository.upsertProfile(session.sub, {
      ...profileFields,
      portfolioUrl: profileFields.portfolioUrl || null,
      githubUrl: profileFields.githubUrl || null,
      linkedinUrl: profileFields.linkedinUrl || null,
      leetcodeUrl: profileFields.leetcodeUrl || null,
    });
    return success(profile, "Profile updated");
  } catch (error) {
    return handleApiError(error, "users.profile.put");
  }
}
