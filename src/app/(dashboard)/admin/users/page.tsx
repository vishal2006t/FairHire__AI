import { redirect } from "next/navigation";
import { SectionHeading } from "@/components/ui/card";
import { UserTable, type AdminUserRow } from "@/features/analytics/components/user-table";
import { userRepository } from "@/db/repositories/user.repository";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN" && session.role !== "SUPER_ADMIN") redirect("/candidate");

  const { items } = await userRepository.list({ limit: 50 });
  const users: AdminUserRow[] = items.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  }));

  return (
    <div>
      <SectionHeading title="User governance" description="Manage roles and access across the platform." />
      <UserTable initial={users} />
    </div>
  );
}
