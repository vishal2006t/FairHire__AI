import { Activity, Bot, Briefcase, Building2, Database, FileText, UserCog, Users, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CategoryBarChart, DistributionPieChart } from "@/components/charts/analytics-charts";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, SectionHeading } from "@/components/ui/card";
import { analyticsService } from "@/services/analytics/analytics.service";
import { authService } from "@/services/auth/auth.service";
import { superAdminService } from "@/services/super-admin/super-admin.service";
import { formatRelative, titleCase } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "CEO dashboard · FairHire" };

/** CEO (SUPER_ADMIN) command centre. */
export default async function CeoDashboardPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/login");

  const [ceo, platform] = await Promise.all([superAdminService.dashboard(), analyticsService.adminDashboard()]);

  return (
    <div className="space-y-6">
      <SectionHeading
        title="CEO command centre"
        description="Organisation-wide metrics, HR governance and AI observability."
        action={
          <Link href="/admin/hr">
            <Button variant="gradient"><UserCog className="h-4 w-4" /> HR management</Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total HR" value={ceo.totals.hr} hint={`${ceo.hrByStatus.ACTIVE ?? 0} active · ${ceo.hrByStatus.SUSPENDED ?? 0} suspended`} icon={<UserCog className="h-5 w-5" />} />
        <StatCard label="Total candidates" value={ceo.totals.candidates} hint={`${ceo.totals.applications} applications`} tone="accent" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Total jobs" value={ceo.totals.jobs} hint="Across all recruiters" tone="success" icon={<Briefcase className="h-5 w-5" />} />
        <StatCard label="Total interviews" value={ceo.totals.interviews} hint="AI evaluated" tone="warning" icon={<Video className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Companies" value={ceo.totals.companies} hint="Tenants onboarded" icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Resume uploads" value={ceo.totals.resumeUploads} hint="Processed through the pipeline" tone="accent" icon={<FileText className="h-5 w-5" />} />
        <StatCard label="AI resume analyses" value={ceo.totals.aiResumeAnalyses} hint={`Merit avg ${ceo.averageScores.fairhire} · ATS ${ceo.averageScores.ats}`} tone="success" icon={<Database className="h-5 w-5" />} />
        <StatCard label="AI agent runs" value={ceo.totals.aiAgentRuns} hint={`Avg bias load ${ceo.averageScores.bias}`} tone="warning" icon={<Bot className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader><CardTitle>Monthly statistics (last 6 months)</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                  <th className="pb-2">Month</th>
                  <th className="pb-2">HR</th>
                  <th className="pb-2">Candidates</th>
                  <th className="pb-2">Jobs</th>
                  <th className="pb-2">Interviews</th>
                  <th className="pb-2">Resumes</th>
                </tr>
              </thead>
              <tbody>
                {ceo.monthlyStatistics.map((row) => (
                  <tr key={row.month} className="border-t border-[var(--border)]">
                    <td className="py-2.5 font-medium">{row.month}</td>
                    <td className="py-2.5 tabular-nums">{row.hr}</td>
                    <td className="py-2.5 tabular-nums">{row.candidates}</td>
                    <td className="py-2.5 tabular-nums">{row.jobs}</td>
                    <td className="py-2.5 tabular-nums">{row.interviews}</td>
                    <td className="py-2.5 tabular-nums">{row.resumes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>HR by department</CardTitle></CardHeader>
          <CardContent>
            {ceo.hrByDepartment.length ? (
              <CategoryBarChart data={ceo.hrByDepartment.map((row) => ({ department: row.department, value: row.value }))} dataKey="value" nameKey="department" />
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">No HR accounts provisioned yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Evaluation engine mix</CardTitle></CardHeader>
          <CardContent>
            {ceo.engineUsage.length ? (
              <DistributionPieChart data={ceo.engineUsage.map((row) => ({ name: row.engine, value: row.value }))} />
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">No analyses yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent AI agent runs</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {platform.recentAgentLogs.length ? (
              platform.recentAgentLogs.slice(0, 6).map((log, index) => (
                <div key={`${log.agentName}-${index}`} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{log.agentName}</p>
                    <p className="text-[11px] text-[var(--muted-foreground)]">{formatRelative(log.createdAt)} · {log.executionTimeMs}ms</p>
                  </div>
                  <Badge tone={log.status === "SUCCESS" ? "success" : "warning"}>{log.engine}</Badge>
                </div>
              ))
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">No agent runs yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4" /> Security audit trail</CardTitle></CardHeader>
        <CardContent className="grid gap-2 md:grid-cols-2">
          {ceo.recentActivity.length ? (
            ceo.recentActivity.map((entry, index) => (
              <div key={`${entry.action}-${index}`} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm">
                <span>{titleCase(entry.action)}</span>
                <span className="text-xs text-[var(--muted-foreground)]">{formatRelative(entry.createdAt)}</span>
              </div>
            ))
          ) : (
            <p className="text-sm text-[var(--muted-foreground)]">No recorded activity yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
