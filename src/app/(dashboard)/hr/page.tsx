import { Briefcase, Gauge, Users, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CategoryBarChart, DistributionPieChart, TrendLineChart } from "@/components/charts/analytics-charts";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, SectionHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { analyticsService } from "@/services/analytics/analytics.service";
import { hrPermissionsFor } from "@/middleware/permissions";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export default async function HrOverviewPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  if (session.role === "CANDIDATE") redirect("/candidate");

  // Recruiters without the analytics permission see a scoped view instead of a 403 page.
  const permissions = await hrPermissionsFor(session);
  if (!permissions.viewAnalytics) {
    return (
      <div>
        <SectionHeading title="Recruitment workspace" description="Your administrator has not granted analytics access." />
        <EmptyState
          icon={<Gauge className="h-5 w-5" />}
          title="Analytics not available"
          description="You can still manage the areas you have been granted. Contact your administrator to request analytics access."
          action={
            <Link href={permissions.manageJobs ? "/hr/jobs" : "/hr/profile"}>
              <Button variant="outline">{permissions.manageJobs ? "Go to jobs" : "View my profile"}</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const data = await analyticsService.hrDashboard(session);

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Recruitment intelligence"
        description="Ranked purely on merit signals - identity is never part of the ranking function."
        action={
          <Link href="/hr/jobs">
            <Button variant="gradient"><Briefcase className="h-4 w-4" /> Manage jobs</Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active jobs" value={data.publishedJobs} hint={`${data.totalJobs} total`} icon={<Briefcase className="h-5 w-5" />} />
        <StatCard label="Applications" value={data.totalApplications} hint="Across your roles" tone="accent" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Avg FairHire score" value={data.averageFairhireScore} hint={`ATS avg ${data.averageAtsScore}`} tone="success" icon={<Gauge className="h-5 w-5" />} />
        <StatCard label="AI interviews" value={data.interviews} hint="Structured evaluations" tone="warning" icon={<Video className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Application flow (last 14 days)</CardTitle></CardHeader>
          <CardContent>
            {data.applicationTrend.length ? (
              <TrendLineChart data={data.applicationTrend} />
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">No applications yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Pipeline distribution</CardTitle></CardHeader>
          <CardContent>
            {Object.keys(data.pipeline).length ? (
              <DistributionPieChart data={Object.entries(data.pipeline).map(([name, value]) => ({ name: name.replace("_", " "), value }))} />
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">Pipeline is empty.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Skill demand across your roles</CardTitle></CardHeader>
          <CardContent>
            {data.skillDemand.length ? (
              <CategoryBarChart data={data.skillDemand.map((row) => ({ skill: row.skill, count: row.count }))} dataKey="count" nameKey="skill" />
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">Publish a job to see demand analytics.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Top ranked candidates</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.topCandidates.length ? (
              data.topCandidates.map((candidate) => (
                <div key={candidate.candidateId} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{candidate.displayName}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">Skill match {candidate.skillMatch}%</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={recommendationTone(candidate.recommendation)}>{candidate.recommendation}</Badge>
                    <span className="tabular-nums text-sm font-semibold">{candidate.fairhireScore}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">No analysed candidates yet.</p>
            )}
            <Link href="/hr/candidates">
              <Button variant="ghost" size="sm" className="w-full">Open candidate search</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
