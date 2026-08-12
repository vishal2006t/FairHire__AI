import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { aiConfig } from "@/config/ai.config";
import { notificationRepository } from "@/db/repositories/platform.repository";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

/** Server-side session guard for every dashboard route. */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await authService.currentUser();
  if (!user) redirect("/login");

  const unread = await notificationRepository.unreadCount(user.id);
  const engineLabel = aiConfig.isRemoteEnabled ? `AI engine · ${aiConfig.model}` : "Deterministic merit engine";

  return (
    <DashboardShell user={{ name: user.name, email: user.email, role: user.role }} unreadCount={unread} engineLabel={engineLabel}>
      {children}
    </DashboardShell>
  );
}
