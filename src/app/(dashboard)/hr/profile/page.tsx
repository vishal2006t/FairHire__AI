import { BadgeCheck, Building2, CalendarDays, KeyRound, MapPin, Phone, ShieldCheck, UserCog } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, SectionHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { hrRepository } from "@/db/repositories/hr.repository";
import { authService } from "@/services/auth/auth.service";
import { formatDate, formatRelative, titleCase } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "My profile · FairHire" };

const PERMISSION_LABEL: Record<string, string> = {
  manageJobs: "Manage jobs",
  viewCandidates: "View candidates",
  scheduleInterviews: "Schedule interviews",
  shortlistCandidates: "Shortlist candidates",
  viewAnalytics: "View analytics",
};

/** Read-only employment record. Terms and permissions are owned by the CEO. */
export default async function HrProfilePage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role !== "HR" && session.role !== "SUPER_ADMIN") redirect("/login");

  const record = await hrRepository.findByUserId(session.sub);
  if (!record) {
    return (
      <EmptyState
        icon={<UserCog className="h-5 w-5" />}
        title="No employment record"
        description="This account has no HR profile attached. Ask your administrator to provision one from HR Management."
      />
    );
  }

  const { user, profile, companyName } = record;
  const details = [
    { icon: Building2, label: "Department", value: profile.department },
    { icon: BadgeCheck, label: "Designation", value: profile.designation },
    { icon: MapPin, label: "Branch / location", value: [profile.branch, profile.officeLocation].filter(Boolean).join(" · ") || "Not set" },
    { icon: CalendarDays, label: "Joining date", value: profile.joiningDate ? formatDate(profile.joiningDate) : "Not set" },
    { icon: UserCog, label: "Reporting manager", value: profile.reportingManager ?? "Not set" },
    { icon: Phone, label: "Phone", value: user.phone ?? "Not set" },
  ];

  return (
    <div className="space-y-6">
      <SectionHeading
        title="My profile"
        description="Employment details are maintained by your administrator."
        action={
          <Link href="/change-password">
            <Button variant="outline"><KeyRound className="h-4 w-4" /> Change password</Button>
          </Link>
        }
      />

      <Card className="gradient-border">
        <CardContent className="flex flex-wrap items-center gap-4 pt-5">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] text-lg font-semibold text-white">
            {user.name.split(" ").slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">{user.name}</h2>
            <p className="text-sm text-[var(--muted-foreground)]">{user.email}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Badge tone="primary">{profile.employeeId}</Badge>
            <Badge tone={user.status === "ACTIVE" ? "success" : "danger"}>{user.status.toLowerCase()}</Badge>
            <Badge tone="accent">{titleCase(profile.employmentType)}</Badge>
            {companyName ? <Badge>{companyName}</Badge> : null}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Employment details</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {details.map((detail) => (
              <div key={detail.label} className="flex items-start gap-3 rounded-xl bg-[var(--surface-muted)] p-3">
                <detail.icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-[var(--muted-foreground)]">{detail.label}</p>
                  <p className="truncate text-sm font-medium">{detail.value}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[var(--accent)]" /> Permissions</CardTitle>
            <CardDescription>Granted by your administrator.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(profile.permissions).map(([key, granted]) => (
              <div key={key} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm">
                <span>{PERMISSION_LABEL[key] ?? key}</span>
                <Badge tone={granted ? "success" : "default"}>{granted ? "granted" : "restricted"}</Badge>
              </div>
            ))}
            <p className="pt-1 text-xs text-[var(--muted-foreground)]">
              {user.lastLoginAt ? `Last sign-in ${formatRelative(user.lastLoginAt.toISOString())}` : "First sign-in pending"}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
