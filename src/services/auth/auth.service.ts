import { cookies } from "next/headers";
import { appConfig } from "@/config/app.config";
import { authConfig } from "@/config/auth.config";
import { DASHBOARD_HOME } from "@/constants";
import { withTransaction, connectDatabase } from "@/db/connection";
import { isDuplicateKey } from "@/db/repositories/base.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { auditRepository, notificationRepository } from "@/db/repositories/platform.repository";
import { tokenRepository } from "@/db/repositories/token.repository";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { emailService } from "@/services/email/email.service";
import { passwordService } from "@/services/auth/password.service";
import { signToken, verifyToken, type SessionPayload } from "@/services/auth/token.service";
import type { UserRole } from "@/constants";
import type { User } from "@/db/schema";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  companyId: string | null;
  isActive: boolean;
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  mustChangePassword: boolean;
  createdAt: string;
}

/** Result returned by every authentication entry point. */
export interface AuthResult {
  user: PublicUser;
  /** JWT access token. The browser client relies on the HTTP-only cookie instead. */
  token: string;
  expiresIn: number;
  /** Role-aware landing route resolved server side. */
  redirectTo: string;
  mustChangePassword: boolean;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    companyId: user.companyId,
    isActive: user.isActive,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt.toISOString(),
  };
}

/** Single place that decides where a signed-in user lands. */
export function resolveLandingRoute(user: Pick<User, "role" | "mustChangePassword">): string {
  if (user.mustChangePassword) return "/change-password";
  return DASHBOARD_HOME[user.role];
}

async function issueSession(user: User): Promise<{ accessToken: string; refreshToken: string }> {
  const base = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    companyId: user.companyId,
    mustChangePassword: user.mustChangePassword,
  };
  const [accessToken, refreshToken] = await Promise.all([signToken(base, "access"), signToken(base, "refresh")]);
  const store = await cookies();
  store.set(authConfig.cookieName, accessToken, authConfig.cookieOptions(authConfig.accessTokenTtl));
  store.set(authConfig.refreshCookieName, refreshToken, authConfig.cookieOptions(authConfig.refreshTokenTtl));
  return { accessToken, refreshToken };
}

function buildResult(user: User, accessToken: string): AuthResult {
  return {
    user: toPublicUser(user),
    token: accessToken,
    expiresIn: authConfig.accessTokenTtl,
    redirectTo: resolveLandingRoute(user),
    mustChangePassword: user.mustChangePassword,
  };
}

interface OnboardingPayload {
  name: string;
  email: string;
  passwordHash: string;
}

/**
 * Atomic onboarding: the account, its candidate profile and its welcome
 * notification are three writes that must succeed or fail together.
 *
 * MongoDB Atlas supports multi-document transactions, so the primary path runs
 * them inside a session. When transactions are unavailable (e.g. a local
 * single-node `mongod`), it falls back to ordered sequential writes with
 * compensation so no partially created account is ever left behind.
 */
async function onboardWithTransaction(payload: OnboardingPayload) {
  try {
    return await withTransaction(async (session) => {
      const created = await userRepository.create(
        {
          name: payload.name,
          email: payload.email,
          passwordHash: payload.passwordHash,
          role: "CANDIDATE",
          isVerified: true,
          status: "ACTIVE",
          passwordChangedAt: new Date(),
        },
        { session },
      );
      await userRepository.upsertProfile(created.id, {}, { session });
      await notificationRepository.create(
        {
          userId: created.id,
          title: "Welcome to FairHire",
          message: "Upload your resume to unlock your bias-free FairHire score.",
          type: "SYSTEM",
        },
        { session },
      );
      return created;
    });
  } catch (error) {
    if (isDuplicateKey(error) || error instanceof ConflictError) throw error;
    return onboardSequentially(payload);
  }
}

async function onboardSequentially(payload: OnboardingPayload) {
  const created = await userRepository.create({
    name: payload.name,
    email: payload.email,
    passwordHash: payload.passwordHash,
    role: "CANDIDATE",
    isVerified: true,
    status: "ACTIVE",
    passwordChangedAt: new Date(),
  });

  try {
    await userRepository.upsertProfile(created.id, {});
    await notificationRepository.create({
      userId: created.id,
      title: "Welcome to FairHire",
      message: "Upload your resume to unlock your bias-free FairHire score.",
      type: "SYSTEM",
    });
    return created;
  } catch (error) {
    // Compensate: remove the partially created account so it cannot linger.
    try {
      await userRepository.purge(created.id);
    } catch {
      // best-effort
    }
    throw error;
  }
}

export const authService = {
  /**
   * Public self-service registration.
   * Only candidates may register themselves - HR accounts are provisioned by the
   * CEO and the super admin is bootstrapped from configuration.
   */
  async register(input: { name: string; email: string; password: string; role: UserRole }): Promise<AuthResult> {
    if (input.role !== "CANDIDATE") {
      throw new ForbiddenError("Only candidate accounts can be created through public registration.");
    }
    const existing = await userRepository.findByEmail(input.email);
    if (existing) throw new ConflictError("An account with this email already exists.");

    const passwordHash = await passwordService.hash(input.password);

    const user = await onboardWithTransaction({
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash,
    });

    // Audit is written outside the transaction: the trail must survive even if
    // a later step fails, and an audit outage must never block onboarding.
    await auditRepository.record({
      userId: user.id,
      action: "AUTH_REGISTER",
      collectionName: "users",
      documentId: user.id,
      metadata: { role: user.role },
    });

    const { accessToken } = await issueSession(user);
    return buildResult(user, accessToken);
  },

  /** Common sign-in for every role. The role determines the landing route. */
  async login(input: { email: string; password: string; ip?: string; device?: string }): Promise<AuthResult> {
    await connectDatabase().catch(() => undefined);
    const user = await userRepository.findByEmail(input.email);
    if (!user) throw new UnauthorizedError("Invalid email or password.");
    if (user.status === "SUSPENDED") throw new ForbiddenError("This account has been suspended. Contact your administrator.");
    if (!user.isActive || user.status === "INACTIVE") throw new UnauthorizedError("This account has been deactivated.");

    const valid = await passwordService.compare(input.password, user.passwordHash);
    if (!valid) {
      await auditRepository.record({ userId: user.id, action: "AUTH_LOGIN_FAILED", ipAddress: input.ip, device: input.device });
      throw new UnauthorizedError("Invalid email or password.");
    }

    await userRepository.touchLogin(user.id);
    await auditRepository.record({
      userId: user.id,
      action: "AUTH_LOGIN",
      ipAddress: input.ip,
      device: input.device,
      metadata: { role: user.role },
    });

    const { accessToken } = await issueSession(user);
    return buildResult(user, accessToken);
  },

  async logout(userId?: string): Promise<void> {
    await connectDatabase().catch(() => undefined);
    const store = await cookies();
    store.delete(authConfig.cookieName);
    store.delete(authConfig.refreshCookieName);
    if (userId) await auditRepository.record({ userId, action: "AUTH_LOGOUT" });
  },

  /** Rotates the access token using a valid refresh cookie. */
  async refresh(): Promise<AuthResult> {
    await connectDatabase().catch(() => undefined);
    const store = await cookies();
    const refreshToken = store.get(authConfig.refreshCookieName)?.value;
    if (!refreshToken) throw new UnauthorizedError("No refresh token present.");
    const payload = await verifyToken(refreshToken);
    if (payload.type !== "refresh") throw new UnauthorizedError("Invalid refresh token.");

    const user = await userRepository.findById(payload.sub);
    if (!user || !user.isActive || user.status !== "ACTIVE") throw new UnauthorizedError("Account is no longer active.");

    const { accessToken } = await issueSession(user);
    return buildResult(user, accessToken);
  },

  /** Reads the current session from the HTTP-only cookie. Returns null when anonymous. */
  async currentSession(): Promise<SessionPayload | null> {
    const store = await cookies();
    const token = store.get(authConfig.cookieName)?.value;
    if (!token) return null;
    try {
      const payload = await verifyToken(token);
      return payload.type === "access" ? payload : null;
    } catch {
      return null;
    }
  },

  async currentUser(): Promise<PublicUser | null> {
    const session = await this.currentSession();
    if (!session) return null;
    const user = await userRepository.findById(session.sub);
    return user && user.isActive && user.status !== "INACTIVE" ? toPublicUser(user) : null;
  },

  /**
   * Starts password recovery for any role.
   *
   * The response is identical whether or not the address resolves, so the
   * endpoint cannot be used to enumerate accounts. `restrictToRole` lets the
   * dedicated CEO endpoint keep its narrower contract without duplicating logic.
   */
  async forgotPassword(email: string, options: { restrictToRole?: UserRole } = {}): Promise<{ requested: true; delivered: boolean }> {
    await connectDatabase().catch(() => undefined);
    const user = await userRepository.findByEmail(email);
    const eligible =
      user && user.isActive && user.status === "ACTIVE" && (!options.restrictToRole || user.role === options.restrictToRole);

    if (!user || !eligible) {
      logger.info("auth.forgot_password_ignored", { reason: "no matching active account for the requested scope" });
      return { requested: true, delivered: false };
    }

    const { token, tokenHash } = passwordService.generateToken();
    await tokenRepository.issue({
      userId: user.id,
      tokenHash,
      purpose: "PASSWORD_RESET",
      expiresAt: new Date(Date.now() + authConfig.resetTokenTtl * 1000),
    });

    const result = await emailService.send(
      emailService.buildPasswordReset({
        name: user.name,
        email: user.email,
        resetUrl: `${appConfig.url}/reset-password?token=${token}`,
        expiresInMinutes: Math.round(authConfig.resetTokenTtl / 60),
      }),
    );

    await auditRepository.record({ userId: user.id, action: "PASSWORD_RESET_REQUESTED", metadata: { role: user.role } });
    return { requested: true, delivered: result.delivered };
  },

  /** Consumes a single-use reset token and sets the new password. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await connectDatabase().catch(() => undefined);
    const record = await tokenRepository.findUsable(passwordService.hashToken(token), "PASSWORD_RESET");
    if (!record) throw new UnauthorizedError("This reset link is invalid or has expired.");

    const user = await userRepository.findById(record.userId);
    if (!user) throw new NotFoundError("Account not found.");

    const passwordHash = await passwordService.hash(newPassword);
    await userRepository.update(
      user.id,
      { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
      { actorId: user.id },
    );
    await tokenRepository.consume(record.id);
    await auditRepository.record({ userId: user.id, action: "PASSWORD_RESET_COMPLETED", metadata: { role: user.role } });
  },

  /** Password change. Clears the forced-rotation flag and re-issues the session. */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<AuthResult> {
    await connectDatabase().catch(() => undefined);
    const user = await userRepository.findById(userId);
    if (!user) throw new UnauthorizedError("Account not found.");

    const valid = await passwordService.compare(currentPassword, user.passwordHash);
    if (!valid) throw new UnauthorizedError("Current password is incorrect.");
    if (await passwordService.compare(newPassword, user.passwordHash)) {
      throw new ConflictError("The new password must be different from the current one.");
    }

    const passwordHash = await passwordService.hash(newPassword);
    const { user: updated } = await userRepository.update(
      userId,
      { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
      { actorId: userId },
    );
    await auditRepository.record({
      userId,
      action: "AUTH_PASSWORD_CHANGED",
      collectionName: "users",
      documentId: userId,
      // Never record the value - only that the credential rotated.
      changes: { passwordHash: { from: "[redacted]", to: "[redacted]" } },
    });

    const finalUser = updated ?? { ...user, mustChangePassword: false };
    const { accessToken } = await issueSession(finalUser);
    return buildResult(finalUser, accessToken);
  },
};
