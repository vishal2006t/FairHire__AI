import { authConfig } from "@/config/auth.config";
import { appConfig } from "@/config/app.config";
import { env } from "@/config/env";
import { applicationRepository, jobRepository } from "@/db/repositories/job.repository";
import { hrRepository } from "@/db/repositories/hr.repository";
import { agentLogRepository, auditRepository, interviewRepository } from "@/db/repositories/platform.repository";
import { analysisRepository, resumeRepository } from "@/db/repositories/resume.repository";
import { tokenRepository } from "@/db/repositories/token.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { authService, toPublicUser, type AuthResult, type PublicUser } from "@/services/auth/auth.service";
import { connectDatabase } from "@/db/connection";
import { passwordService } from "@/services/auth/password.service";
import { emailService } from "@/services/email/email.service";
import type { User } from "@/db/schema";

export interface CeoDashboard {
  totals: {
    hr: number;
    candidates: number;
    jobs: number;
    interviews: number;
    companies: number;
    resumeUploads: number;
    aiResumeAnalyses: number;
    applications: number;
    aiAgentRuns: number;
  };
  hrByStatus: Record<string, number>;
  hrByDepartment: { department: string; value: number }[];
  averageScores: { fairhire: number; ats: number; bias: number };
  monthlyStatistics: { month: string; hr: number; candidates: number; jobs: number; interviews: number; resumes: number }[];
  recentActivity: { action: string; createdAt: string }[];
  engineUsage: { engine: string; value: number }[];
}

/**
 * CEO (SUPER_ADMIN) domain service.
 *
 * Exactly one super admin may exist. The account is bootstrapped from validated
 * environment configuration and is additionally protected by a partial unique
 * index at the database level.
 */
export const superAdminService = {
  async find(): Promise<User | null> {
    const { items } = await userRepository.list({ role: "SUPER_ADMIN", limit: 1 });
    return items[0] ?? null;
  },

  /**
   * Idempotently provisions the single CEO account.
   * Returns the generated password only when the account is created in this call.
   */
  async bootstrap(): Promise<{ created: boolean; user: PublicUser; generatedPassword?: string }> {
    const existing = await this.find();
    if (existing) return { created: false, user: toPublicUser(existing) };

    const config = env();
    const generated = config.SUPER_ADMIN_PASSWORD ? undefined : passwordService.generateTemporaryPassword();
    const plainPassword = config.SUPER_ADMIN_PASSWORD ?? generated!;
    const passwordHash = await passwordService.hash(plainPassword);

    const user = await userRepository.create({
      name: config.SUPER_ADMIN_NAME,
      email: config.SUPER_ADMIN_EMAIL,
      passwordHash,
      role: "SUPER_ADMIN",
      isVerified: true,
      isActive: true,
      status: "ACTIVE",
      // A generated bootstrap password must be rotated on first sign-in.
      mustChangePassword: Boolean(generated),
      passwordChangedAt: new Date(),
    });

    if (generated) {
      await emailService.send({
        to: user.email,
        subject: `${appConfig.name} super admin credentials`,
        body: [
          `The ${appConfig.name} CEO account has been provisioned.`,
          "",
          `Email:    ${user.email}`,
          `Password: ${generated}`,
          "",
          "You must change this password at first sign-in.",
        ].join("\n"),
      });
      logger.warn("super_admin.bootstrapped_with_generated_password", { email: user.email });
    }

    await auditRepository.record({ userId: user.id, action: "SUPER_ADMIN_BOOTSTRAPPED" });
    return { created: true, user: toPublicUser(user), generatedPassword: generated };
  },

  /** CEO-only sign-in. Any non SUPER_ADMIN credential is rejected with 403. */
  async login(input: { email: string; password: string; ip?: string; device?: string }): Promise<AuthResult> {
        await connectDatabase();
    await this.bootstrap();
    const user = await userRepository.findByEmail(input.email);
    if (!user) throw new UnauthorizedError("Invalid email or password.");
    if (user.role !== "SUPER_ADMIN") throw new ForbiddenError("This endpoint is restricted to the super admin.");
    return authService.login(input);
  },

  async profile(userId: string): Promise<PublicUser & { lastLoginAt: string | null; passwordChangedAt: string | null; mustChangePassword: boolean }> {
    const user = await userRepository.findById(userId);
    if (!user || user.role !== "SUPER_ADMIN") throw new NotFoundError("Super admin account not found.");
    return {
      ...toPublicUser(user),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      passwordChangedAt: user.passwordChangedAt?.toISOString() ?? null,
      mustChangePassword: user.mustChangePassword,
    };
  },

  /** CEO-scoped recovery. Delegates to the shared implementation. */
  async forgotPassword(email: string): Promise<{ requested: true; delivered: boolean }> {
    return authService.forgotPassword(email, { restrictToRole: "SUPER_ADMIN" });
  },

  /** Reset tokens are bound to a user, so the shared implementation applies. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    return authService.resetPassword(token, newPassword);
  },

  /** Aggregated CEO metrics across the whole platform. */
  async dashboard(options: { months?: number } = {}): Promise<CeoDashboard> {
    const months = Math.max(1, Math.min(24, options.months ?? 6));
    const [
      roleCounts,
      totalJobs,
      totalInterviews,
      companies,
      totalResumes,
      analysisAverages,
      applications,
      aiAgentRuns,
      hrByStatus,
      hrByDepartment,
      monthlyStatistics,
      recentAudit,
      engineUsage,
    ] = await Promise.all([
      userRepository.countByRole(),
      jobRepository.countAll(),
      interviewRepository.countAll(),
      userRepository.listCompanies(),
      resumeRepository.countAll(),
      analysisRepository.averages(),
      applicationRepository.countAll(),
      agentLogRepository.countAll(),
      hrRepository.statusCounts(),
      hrRepository.departmentCounts(),
      hrRepository.monthlyStatistics(months),
      auditRepository.recent(10),
      analysisRepository.engineUsage(),
    ]);

    return {
      totals: {
        hr: roleCounts.HR ?? 0,
        candidates: roleCounts.CANDIDATE ?? 0,
        jobs: totalJobs,
        interviews: totalInterviews,
        companies: companies.length,
        resumeUploads: totalResumes,
        aiResumeAnalyses: analysisAverages.total,
        applications,
        aiAgentRuns,
      },
      hrByStatus,
      hrByDepartment,
      averageScores: { fairhire: analysisAverages.fairhire, ats: analysisAverages.ats, bias: analysisAverages.bias },
      monthlyStatistics,
      recentActivity: recentAudit.map((entry) => ({ action: entry.action, createdAt: entry.createdAt.toISOString() })),
      engineUsage,
    };
  },
};
