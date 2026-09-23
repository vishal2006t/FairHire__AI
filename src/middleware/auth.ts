import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { authService } from "@/services/auth/auth.service";
import type { SessionPayload } from "@/services/auth/token.service";
import type { UserRole } from "@/constants";

/**
 * authMiddleware - throws when no valid session cookie is present.
 * Used by every protected route handler before any business logic runs.
 */
export async function requireSession(): Promise<SessionPayload> {
  const session = await authService.currentSession();
  if (!session) throw new UnauthorizedError();
  return session;
}

/** roleMiddleware - throws 403 when the caller's role is not allow-listed. */
export async function requireRole(...roles: UserRole[]): Promise<SessionPayload> {
  const session = await requireSession();
  if (!roles.includes(session.role)) throw new ForbiddenError();
  return session;
}

/**
 * CEO guard. Every `/api/admin/*` and `/api/super-admin/*` handler funnels
 * through this, so no other role can ever reach administrative logic.
 */
export async function requireSuperAdmin(): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role !== "SUPER_ADMIN") throw new ForbiddenError("This area is restricted to the super admin.");
  return session;
}

export function isPrivileged(role: UserRole): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

/** HR + admins may read candidate data; candidates may only read their own. */
export function assertOwnershipOrStaff(session: SessionPayload, ownerId: string): void {
  if (session.sub === ownerId) return;
  if (session.role === "HR" || isPrivileged(session.role)) return;
  throw new ForbiddenError();
}
