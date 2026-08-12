import { hrRepository } from "@/db/repositories/hr.repository";
import { failure, handleApiError, success } from "@/lib/api-response";
import { requireRole } from "@/middleware/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/hr/profile
 * Read-only employment record for the signed-in recruiter. Employment terms and
 * permissions are set by the CEO, so this endpoint never exposes a mutation.
 */
export async function GET() {
  try {
    const session = await requireRole("HR");
    const record = await hrRepository.findByUserId(session.sub);
    if (!record) return failure("No HR employment record found", "NOT_FOUND", 404);

    return success(
      {
        employeeId: record.profile.employeeId,
        fullName: record.user.name,
        email: record.user.email,
        phone: record.user.phone,
        department: record.profile.department,
        designation: record.profile.designation,
        branch: record.profile.branch,
        officeLocation: record.profile.officeLocation,
        joiningDate: record.profile.joiningDate?.toISOString() ?? null,
        employmentType: record.profile.employmentType,
        reportingManager: record.profile.reportingManager,
        permissions: record.profile.permissions,
        status: record.user.status,
        companyName: record.companyName,
        lastLoginAt: record.user.lastLoginAt?.toISOString() ?? null,
      },
      "HR profile loaded",
    );
  } catch (error) {
    return handleApiError(error, "hr.profile");
  }
}
