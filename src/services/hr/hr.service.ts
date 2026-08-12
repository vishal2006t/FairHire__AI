import { withTransaction } from "@/db/connection";
import { HR_DEFAULT_PERMISSIONS as DEFAULTS } from "@/db/schema";
import { hrRepository, type HrListFilters, type HrRecord } from "@/db/repositories/hr.repository";
import { auditRepository, notificationRepository } from "@/db/repositories/platform.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { isDuplicateKey } from "@/db/repositories/base.repository";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { slugify } from "@/lib/utils";
import { passwordService } from "@/services/auth/password.service";
import { emailService } from "@/services/email/email.service";
import { HR_DEFAULT_PERMISSIONS, type HrPermissions } from "@/db/schema";
import type { SessionPayload } from "@/services/auth/token.service";

export interface HrView {
  id: string;
  userId: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone: string | null;
  department: string;
  designation: string;
  branch: string | null;
  officeLocation: string | null;
  joiningDate: string | null;
  employmentType: string;
  reportingManager: string | null;
  permissions: HrPermissions;
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  profilePhotoUrl: string | null;
  companyName: string | null;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  invitedAt: string | null;
  createdAt: string;
}

export interface CreateHrInput {
  fullName: string;
  email: string;
  phone?: string;
  department: string;
  designation: string;
  branch?: string;
  officeLocation?: string;
  joiningDate?: string;
  employmentType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN";
  reportingManager?: string;
  permissions?: Partial<HrPermissions>;
  status?: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  profilePhotoUrl?: string;
  companyName?: string;
  sendInvite?: boolean;
}

export type UpdateHrInput = Partial<Omit<CreateHrInput, "email" | "sendInvite">>;

function toView(record: HrRecord): HrView {
  const { user, profile, companyName } = record;
  return {
    id: profile.id,
    userId: user.id,
    employeeId: profile.employeeId,
    fullName: user.name,
    email: user.email,
    phone: user.phone,
    department: profile.department,
    designation: profile.designation,
    branch: profile.branch,
    officeLocation: profile.officeLocation,
    joiningDate: profile.joiningDate?.toISOString() ?? null,
    employmentType: profile.employmentType,
    reportingManager: profile.reportingManager,
    permissions: profile.permissions,
    status: user.status,
    profilePhotoUrl: profile.profilePhotoUrl,
    companyName,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    invitedAt: profile.invitedAt?.toISOString() ?? null,
    createdAt: profile.createdAt.toISOString(),
  };
}

async function requireHr(userId: string): Promise<HrRecord> {
  const record = await hrRepository.findByUserId(userId);
  if (!record || record.user.role !== "HR") throw new NotFoundError("HR account not found.");
  return record;
}

/**
 * HR account lifecycle. Every method in this service is reachable only through
 * `/api/admin/hr/*`, which is restricted to the CEO (SUPER_ADMIN).
 */
export const hrService = {
  /**
   * Provisions an HR account with a generated temporary password and optionally
   * delivers the invitation email. The plain password is returned exactly once
   * so the CEO can hand it over if email delivery is not configured.
   */
  async create(session: SessionPayload, input: CreateHrInput): Promise<{ hr: HrView; temporaryPassword: string; invite: { sent: boolean; queued: boolean } }> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) throw new ConflictError("An account with this official email already exists.");

    const companyId = input.companyName
      ? await userRepository.ensureCompany(input.companyName, slugify(input.companyName))
      : session.companyId ?? null;

    const temporaryPassword = passwordService.generateTemporaryPassword();
    const passwordHash = await passwordService.hash(temporaryPassword);

    const employeeId = await hrRepository.nextEmployeeId();

    /**
     * Atomic provisioning: the login account and the employment record are one
     * logical entity. A user without an hr_profiles row would authenticate but
     * fail every permission check, so both commit together or neither does.
     * On MongoDB Atlas the three writes run in a transaction; where transactions
     * are unsupported we fall back to ordered writes with compensation.
     */
    const user = await (async () => {
      const userPayload = {
        name: input.fullName,
        email: input.email.toLowerCase(),
        passwordHash,
        role: "HR" as const,
        phone: input.phone ?? null,
        companyId,
        isVerified: true,
        isActive: (input.status ?? "ACTIVE") === "ACTIVE",
        status: input.status ?? "ACTIVE",
        // Enforces the first-login password rotation for provisioned accounts.
        mustChangePassword: true,
        passwordChangedAt: new Date(),
        createdBy: session.sub,
      };
      const profileFor = (userId: string) => ({
        userId,
        companyId,
        employeeId,
        department: input.department,
        designation: input.designation,
        branch: input.branch ?? null,
        officeLocation: input.officeLocation ?? null,
        joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
        employmentType: input.employmentType,
        reportingManager: input.reportingManager ?? null,
        permissions: { ...DEFAULTS, ...input.permissions },
        profilePhotoUrl: input.profilePhotoUrl ?? null,
        createdBy: session.sub,
      });

      try {
        return await withTransaction(async (session) => {
          const created = await userRepository.create(userPayload, { session });
          await hrRepository.createProfile(profileFor(created.id), { session });
          return created;
        });
      } catch (error) {
        if (isDuplicateKey(error) || error instanceof ConflictError) throw error;
        const created = await userRepository.create(userPayload);
        try {
          await hrRepository.createProfile(profileFor(created.id));
          return created;
        } catch (e) {
          try {
            await userRepository.purge(created.id);
          } catch {
            // best-effort
          }
          throw e;
        }
      }
    })();

    let invite = { sent: false, queued: false };
    if (input.sendInvite !== false) {
      const result = await emailService.send(
        emailService.buildHrInvitation({
          name: user.name,
          email: user.email,
          temporaryPassword,
          employeeId,
          designation: input.designation,
        }),
      );
      invite = { sent: result.delivered, queued: !result.delivered };
      await hrRepository.markInvited(user.id);
    }

    await notificationRepository.create({
      userId: user.id,
      title: "Your HR account is ready",
      message: "Sign in with your official email and set a new password to get started.",
      type: "SYSTEM",
      link: "/hr",
    });
    await auditRepository.record({
      userId: session.sub,
      action: "HR_ACCOUNT_CREATED",
      collectionName: "hr_profiles",
      documentId: user.id,
      metadata: { employeeId, department: input.department },
    });

    const record = await requireHr(user.id);
    return { hr: toView(record), temporaryPassword, invite };
  },

  async list(filters: HrListFilters): Promise<{ items: HrView[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const { items, total } = await hrRepository.list({ ...filters, page, limit });
    return { items: items.map(toView), total, page, limit };
  },

  async detail(userId: string): Promise<HrView> {
    return toView(await requireHr(userId));
  },

  async update(session: SessionPayload, userId: string, input: UpdateHrInput): Promise<HrView> {
    const record = await requireHr(userId);

    if (input.fullName || input.phone !== undefined || input.status) {
      await userRepository.update(userId, {
        ...(input.fullName ? { name: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.status ? { status: input.status, isActive: input.status === "ACTIVE" } : {}),
      });
    }

    const companyId = input.companyName
      ? await userRepository.ensureCompany(input.companyName, slugify(input.companyName))
      : record.profile.companyId;

    await hrRepository.updateProfile(userId, {
      companyId,
      ...(input.department ? { department: input.department } : {}),
      ...(input.designation ? { designation: input.designation } : {}),
      ...(input.branch !== undefined ? { branch: input.branch || null } : {}),
      ...(input.officeLocation !== undefined ? { officeLocation: input.officeLocation || null } : {}),
      ...(input.joiningDate ? { joiningDate: new Date(input.joiningDate) } : {}),
      ...(input.employmentType ? { employmentType: input.employmentType } : {}),
      ...(input.reportingManager !== undefined ? { reportingManager: input.reportingManager || null } : {}),
      ...(input.permissions ? { permissions: { ...record.profile.permissions, ...input.permissions } } : {}),
      ...(input.profilePhotoUrl !== undefined ? { profilePhotoUrl: input.profilePhotoUrl || null } : {}),
    });

    await auditRepository.record({ userId: session.sub, action: "HR_ACCOUNT_UPDATED", metadata: { hrUserId: userId } });
    return toView(await requireHr(userId));
  },

  async setStatus(session: SessionPayload, userId: string, status: "ACTIVE" | "SUSPENDED" | "INACTIVE"): Promise<HrView> {
    await requireHr(userId);
    await userRepository.update(userId, { status, isActive: status === "ACTIVE" });
    await notificationRepository.create({
      userId,
      title: status === "ACTIVE" ? "Account reactivated" : "Account suspended",
      message:
        status === "ACTIVE"
          ? "Your HR account is active again."
          : "Your HR account has been suspended. Contact the administrator for details.",
      type: "SYSTEM",
    });
    await auditRepository.record({ userId: session.sub, action: `HR_ACCOUNT_${status}`, metadata: { hrUserId: userId } });
    return toView(await requireHr(userId));
  },

  async remove(session: SessionPayload, userId: string): Promise<void> {
    await requireHr(userId);
    // Soft delete: the recruiter loses access immediately but the employment
    // record is retained for compliance and can be restored.
    await userRepository.softDelete(userId, session.sub);
    await auditRepository.record({
      userId: session.sub,
      action: "HR_ACCOUNT_DELETED",
      collectionName: "users",
      documentId: userId,
    });
  },

  /** Issues a fresh temporary password and forces rotation at the next sign-in. */
  async resetPassword(session: SessionPayload, userId: string, notify = true): Promise<{ temporaryPassword: string; delivered: boolean }> {
    const record = await requireHr(userId);
    const temporaryPassword = passwordService.generateTemporaryPassword();
    const passwordHash = await passwordService.hash(temporaryPassword);
    await userRepository.update(userId, { passwordHash, mustChangePassword: true, passwordChangedAt: new Date() });

    let delivered = false;
    if (notify) {
      const result = await emailService.send(
        emailService.buildHrInvitation({
          name: record.user.name,
          email: record.user.email,
          temporaryPassword,
          employeeId: record.profile.employeeId,
          designation: record.profile.designation,
        }),
      );
      delivered = result.delivered;
    }

    await auditRepository.record({ userId: session.sub, action: "HR_PASSWORD_RESET", metadata: { hrUserId: userId } });
    return { temporaryPassword, delivered };
  },

  /** Re-sends the invitation with a newly generated temporary password. */
  async sendInvite(session: SessionPayload, userId: string): Promise<{ delivered: boolean; queued: boolean; temporaryPassword: string }> {
    const record = await requireHr(userId);
    if (record.user.status === "SUSPENDED") throw new ValidationError("Reactivate the account before sending an invitation.");

    const { temporaryPassword, delivered } = await this.resetPassword(session, userId, true);
    await hrRepository.markInvited(userId);
    await auditRepository.record({ userId: session.sub, action: "HR_INVITE_SENT", metadata: { hrUserId: userId } });
    return { delivered, queued: !delivered, temporaryPassword };
  },
};
