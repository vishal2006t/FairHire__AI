import type { NextRequest } from "next/server";
import { z } from "zod";
import { USER_ROLES } from "@/constants";
import { userRepository } from "@/db/repositories/user.repository";
import { auditRepository } from "@/db/repositories/platform.repository";
import { handleApiError, success } from "@/lib/api-response";
import { requireSuperAdmin } from "@/middleware/auth";
import { toPublicUser } from "@/services/auth/auth.service";
import type { UserRole } from "@/constants";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  userId: z.string().uuid(),
  isActive: z.boolean().optional(),
  role: z.enum(USER_ROLES).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const result = await userRepository.list({
      role: (searchParams.get("role") as UserRole | null) ?? undefined,
      search: searchParams.get("search") ?? undefined,
      page: Number(searchParams.get("page") ?? 1),
      limit: Number(searchParams.get("limit") ?? 20),
    });
    return success({ items: result.items.map(toPublicUser), total: result.total }, "Users loaded");
  } catch (error) {
    return handleApiError(error, "admin.users.list");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    const body = updateSchema.parse(await request.json());
    const { user, changes } = await userRepository.update(
      body.userId,
      {
        ...(body.isActive === undefined ? {} : { isActive: body.isActive }),
        ...(body.role ? { role: body.role } : {}),
      },
      { actorId: session.sub },
    );
    await auditRepository.record({
      userId: session.sub,
      action: "ADMIN_UPDATE_USER",
      collectionName: "users",
      documentId: body.userId,
      changes,
    });
    return success(user ? toPublicUser(user) : null, "User updated");
  } catch (error) {
    return handleApiError(error, "admin.users.update");
  }
}
