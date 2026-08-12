import type { NextRequest } from "next/server";
import { z } from "zod";
import { userRepository } from "@/db/repositories/user.repository";
import { auditRepository } from "@/db/repositories/platform.repository";
import { failure, handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { toPublicUser } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

const restoreSchema = z.object({ userId: z.string().uuid() });
const purgeSchema = z.object({ userId: z.string().uuid(), confirm: z.literal(true) });

/** GET /api/admin/recycle-bin - soft-deleted accounts awaiting restore or purge. */
export async function GET() {
  try {
    await requireSuperAdmin();
    const items = await userRepository.listDeleted(100);
    return success(
      {
        items: items.map((user) => ({
          ...toPublicUser(user),
          deletedAt: user.deletedAt?.toISOString() ?? null,
        })),
        total: items.length,
      },
      "Recycle bin loaded",
    );
  } catch (error) {
    return handleApiError(error, "admin.recycle-bin.list");
  }
}

/** POST /api/admin/recycle-bin - restores a soft-deleted account. */
export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    const body = restoreSchema.parse(await request.json());
    const restored = await userRepository.restore(body.userId, session.sub);
    if (!restored) return failure("No deleted account with that id", "NOT_FOUND", 404);

    await auditRepository.record({
      userId: session.sub,
      action: "ACCOUNT_RESTORED",
      collectionName: "users",
      documentId: body.userId,
    });
    return success(toPublicUser(restored), "Account restored");
  } catch (error) {
    return handleApiError(error, "admin.recycle-bin.restore");
  }
}

/**
 * DELETE /api/admin/recycle-bin - irreversible erasure.
 * Requires an explicit `confirm: true` so it can never be triggered by accident,
 * and is reserved for data-subject "right to be forgotten" requests.
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    const body = purgeSchema.parse(await request.json());
    const target = await userRepository.findByIdIncludingDeleted(body.userId);
    if (!target) return failure("Account not found", "NOT_FOUND", 404);
    if (!target.isDeleted) return failure("Soft delete the account before purging it", "PRECONDITION_FAILED", 400);

    await auditRepository.record({
      userId: session.sub,
      action: "ACCOUNT_PURGED",
      collectionName: "users",
      documentId: body.userId,
      metadata: { role: target.role },
    });
    await userRepository.purge(body.userId);
    return success({ purged: true }, "Account permanently erased");
  } catch (error) {
    return handleApiError(error, "admin.recycle-bin.purge");
  }
}
