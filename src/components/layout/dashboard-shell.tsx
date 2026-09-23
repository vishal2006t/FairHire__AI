"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Bot,
  Briefcase,
  Building2,
  ChevronLeft,
  FileText,
  Gauge,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Route,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { VoiceSettingsToggle } from "@/components/voice/voice-settings-toggle";
import { ChartHistoryDrawer } from "@/components/charts/chart-history-drawer";
import { Badge } from "@/components/ui/badge";
import { apiClient } from "@/lib/api-client";
import { cn, initialsOf } from "@/lib/utils";
import type { UserRole } from "@/constants";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV: Record<UserRole, NavItem[]> = {
  CANDIDATE: [
    { href: "/candidate", label: "Overview", icon: LayoutDashboard },
    { href: "/candidate/resume-builder", label: "Resume builder", icon: FileText },
    { href: "/candidate/resumes", label: "Resume analysis", icon: ScanSearch },
    { href: "/candidate/profile", label: "Digital profile", icon: Sparkles },
    { href: "/candidate/jobs", label: "Jobs", icon: Briefcase },
    { href: "/candidate/interview", label: "AI interview", icon: Bot },
    { href: "/candidate/career", label: "Career plan", icon: Route },
    { href: "/candidate/learning", label: "AI learning", icon: GraduationCap },
    { href: "/candidate/chat", label: "AI assistant", icon: MessageSquareText },
  ],
  HR: [
    { href: "/hr", label: "Overview", icon: LayoutDashboard },
    { href: "/hr/jobs", label: "Jobs", icon: Briefcase },
    { href: "/hr/candidates", label: "Candidate search", icon: Users },
    { href: "/hr/pipeline", label: "Pipeline", icon: Gauge },
    { href: "/hr/assistant", label: "AI assistant", icon: MessageSquareText },
    { href: "/hr/profile", label: "My profile", icon: UserCog },
  ],
  // Reserved role: no workspace is provisioned yet, so it never renders the shell.
  ADMIN: [],
  SUPER_ADMIN: [
    { href: "/admin", label: "CEO overview", icon: LayoutDashboard },
    { href: "/admin/hr", label: "HR management", icon: UserCog },
    { href: "/admin/companies", label: "Companies", icon: Building2 },
    { href: "/admin/users", label: "All users", icon: Users },
    { href: "/admin/security", label: "Security centre", icon: ShieldAlert },
    { href: "/admin/assistant", label: "AI assistant", icon: MessageSquareText },
  ],
};

export interface ShellUser {
  name: string;
  email: string;
  role: UserRole;
}

export function DashboardShell({
  user,
  unreadCount,
  engineLabel,
  children,
}: {
  user: ShellUser;
  unreadCount: number;
  engineLabel: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const items = NAV[user.role];

  async function handleLogout() {
    try {
      await apiClient.post("/api/auth/logout");
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out");
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="flex items-center gap-2 px-2 py-3">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] text-white">
          <ShieldCheck className="h-5 w-5" />
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">FairHire</p>
            <p className="truncate text-[11px] text-[var(--muted-foreground)]">Bias-Aware Recruitment</p>
          </div>
        ) : null}
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {items.map((item) => {
          const active = pathname === item.href || (item.href !== "/candidate" && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                active
                  ? "bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-[var(--primary)]"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]",
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        className="hidden items-center gap-2 rounded-xl px-3 py-2 text-xs text-[var(--muted-foreground)] transition hover:bg-[var(--surface-muted)] lg:flex"
      >
        <ChevronLeft className={cn("h-4 w-4 transition", collapsed && "rotate-180")} />
        {!collapsed ? "Collapse" : null}
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--background)]">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-all duration-300 lg:block",
          collapsed ? "w-[76px]" : "w-[248px]",
        )}
      >
        {sidebar}
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 26, stiffness: 260 }}
              className="h-full w-[260px] border-r border-[var(--border)] bg-[var(--surface)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex justify-end p-2">
                <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-[var(--muted-foreground)]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sidebar}
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--surface)_82%,transparent)] px-4 py-3 backdrop-blur-xl">
          <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-[var(--muted-foreground)] lg:hidden">
            <Menu className="h-5 w-5" />
          </button>

          <Badge tone="accent" className="hidden sm:inline-flex">
            <Sparkles className="h-3 w-3" /> {engineLabel}
          </Badge>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/notifications"
              className="relative hidden rounded-xl border border-[var(--border)] p-2 text-[var(--muted-foreground)] transition hover:text-[var(--foreground)] sm:block"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              ) : null}
            </Link>
            <ChartHistoryDrawer />
            <VoiceSettingsToggle />
            <ThemeToggle />
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] py-1 pl-1 pr-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] text-xs font-semibold text-white">
                {initialsOf(user.name)}
              </div>
              <div className="hidden text-left sm:block">
                <p className="max-w-[130px] truncate text-xs font-medium">{user.name}</p>
                <p className="text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">{user.role.toLowerCase()}</p>
              </div>
              <button type="button" onClick={handleLogout} aria-label="Sign out" className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:text-[var(--danger)]">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
