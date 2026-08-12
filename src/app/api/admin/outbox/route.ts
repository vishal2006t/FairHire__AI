import { emailRepository } from "@/db/repositories/token.repository";
import { emailService } from "@/services/email/email.service";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/outbox
 * Invitation and reset emails are always persisted before delivery, so the CEO
 * can retrieve anything that is queued when SMTP is not configured.
 */
export async function GET() {
  try {
    await requireSuperAdmin();
    const [items, counts] = await Promise.all([emailRepository.list(60), emailRepository.statusCounts()]);
    return success({ items, counts, smtpConfigured: emailService.isConfigured }, "Email outbox loaded");
  } catch (error) {
    return handleApiError(error, "admin.outbox");
  }
}
