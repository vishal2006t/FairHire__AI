import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { userRepository } from "@/db/repositories/user.repository";
import { auditRepository } from "@/db/repositories/platform.repository";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/**
 * DELETE /api/users/account
 *
 * Soft delete. The account and its data become immediately inaccessible - the
 * user can no longer authenticate and disappears from every directory - but the
 * record is retained so an administrator can restore it after an accidental or
 * coerced deletion. Permanent erasure is a separate, audited operation.
 */
export async function DELETE() {
  try {
    const session = await requireSession();
    await userRepository.softDelete(session.sub, session.sub);
    await auditRepository.record({
      userId: session.sub,
      action: "ACCOUNT_SOFT_DELETED",
      collectionName: "users",
      documentId: session.sub,
    });
    await authService.logout();
    return success({ deleted: true, recoverable: true }, "Account deleted. Contact support within the retention window to restore it.");
  } catch (error) {
    return handleApiError(error, "users.account.delete");
  }
}
