import { hrRepository } from "@/db/repositories/hr.repository";
import { ForbiddenError } from "@/lib/errors";
import { requireSession } from "@/middleware/auth";
import type { HrPermissions } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";

export type HrPermission = keyof HrPermissions;

const PERMISSION_LABEL: Record<HrPermission, string> = {
  manageJobs: "manage jobs",
  viewCandidates: "view candidates",
  scheduleInterviews: "schedule interviews",
  shortlistCandidates: "shortlist candidates",
  viewAnalytics: "view analytics",
};

/**
 * Fine-grained HR authorisation.
 *
 * Role checks answer "is this user a recruiter?"; this answers "is this recruiter
 * allowed to perform this action?" using the permission matrix the CEO assigned
 * in HR Management. The super admin bypasses the matrix by design.
 */
export async function requireHrPermission(permission: HrPermission): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role === "SUPER_ADMIN") return session;
  if (session.role !== "HR") throw new ForbiddenError();

  const record = await hrRepository.findByUserId(session.sub);
  if (!record) throw new ForbiddenError("No HR employment record is attached to this account.");
  if (record.user.status !== "ACTIVE") throw new ForbiddenError("This HR account is not active.");
  if (!record.profile.permissions[permission]) {
    throw new ForbiddenError(`Your account does not have permission to ${PERMISSION_LABEL[permission]}.`);
  }
  return session;
}

/** Non-throwing variant used by server components to hide unavailable actions. */
export async function hrPermissionsFor(session: SessionPayload): Promise<HrPermissions> {
  if (session.role === "SUPER_ADMIN") {
    return {
      manageJobs: true,
      viewCandidates: true,
      scheduleInterviews: true,
      shortlistCandidates: true,
      viewAnalytics: true,
    };
  }
  const record = session.role === "HR" ? await hrRepository.findByUserId(session.sub) : null;
  return (
    record?.profile.permissions ?? {
      manageJobs: false,
      viewCandidates: false,
      scheduleInterviews: false,
      shortlistCandidates: false,
      viewAnalytics: false,
    }
  );
}
