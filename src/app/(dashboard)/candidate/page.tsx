import { ArrowUpRight, Briefcase, FileText, Gauge, ShieldCheck, Sparkles, Target } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CategoryBarChart, ScoreTrendChart, SkillRadarChart } from "@/components/charts/analytics-charts";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, SectionHeading } from "@/components/ui/card";
import { EmptyState, Progress, ScoreRing } from "@/components/ui/feedback";
import { analyticsService } from "@/services/analytics/analytics.service";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export default async function CandidateOverviewPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  const data = await analyticsService.candidateDashboard(session);

  return (
    <div className="space-y-6">
      <SectionHeading
        title={`Welcome back, ${session.name.split(" ")[0]}`}
        description="Your merit profile, scored on skills and proof of work only."
        action={
          <Link href="/candidate/resumes">
            <Button variant="gradient">
              <FileText className="h-4 w-4" /> Analyse a resume
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="FairHire score" value={data.fairhireScore} hint={data.recommendation ?? "Upload a resume to begin"} icon={<Gauge className="h-5 w-5" />} />
        <StatCard label="ATS readability" value={data.atsScore} hint="Parser and structure quality" tone="accent" icon={<Target className="h-5 w-5" />} />
        <StatCard label="Digital score" value={data.digitalScore} hint="Resume + GitHub + LeetCode + portfolio" tone="success" icon={<Sparkles className="h-5 w-5" />} />
        <StatCard label="Bias signals removed" value={data.biasSignalsRemoved} hint="Masked before scoring" tone="warning" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Score progression</CardTitle>
          </CardHeader>
          <CardContent>
            {data.scoreTrend.length > 1 ? (
              <ScoreTrendChart data={data.scoreTrend} />
            ) : (
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="Not enough history yet"
                description="Analyse a second resume version to see how your score evolves over time."
                action={
                  <Link href="/candidate/resumes">
                    <Button variant="outline" size="sm">Upload resume</Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile completion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <ScoreRing value={data.profileCompletion} label="complete" size={104} />
              <div className="text-sm text-[var(--muted-foreground)]">
                <p>{data.resumeCount} resume version(s)</p>
                <p>{data.applications.total} application(s)</p>
                <p>{data.interviewCount} AI interview(s)</p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wide text-[var(--muted-foreground)]">Next best action</p>
              <Link href={data.resumeCount === 0 ? "/candidate/resumes" : "/candidate/profile"}>
                <Button variant="outline" className="w-full justify-between">
                  {data.resumeCount === 0 ? "Upload your first resume" : "Connect GitHub / LeetCode"}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Merit breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {data.skillRadar.length ? (
              <SkillRadarChart data={data.skillRadar} />
            ) : (
              <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">Run an analysis to unlock this view.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recommended roles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recommendedJobs.length ? (
              data.recommendedJobs.map((job) => (
                <div key={job.id} className="rounded-xl border border-[var(--border)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{job.title}</p>
                    <Badge tone={job.matchScore >= 70 ? "success" : job.matchScore >= 45 ? "primary" : "default"}>{job.matchScore}%</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--muted-foreground)]">{job.requiredSkills.join(" · ")}</p>
                  <Progress value={job.matchScore} />
                </div>
              ))
            ) : (
              <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">No open roles match yet.</p>
            )}
            <Link href="/candidate/jobs">
              <Button variant="ghost" size="sm" className="w-full">
                <Briefcase className="h-4 w-4" /> Browse all roles
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            {data.applications.total ? (
              <CategoryBarChart
                data={Object.entries(data.applications.byStatus).map(([status, value]) => ({ status: status.replace("_", " "), value }))}
                dataKey="value"
                nameKey="status"
              />
            ) : (
              <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">You have not applied to any roles yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {data.suggestions.length ? (
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle>AI improvement plan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {data.suggestions.map((suggestion) => (
              <div key={suggestion} className="flex gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>{suggestion}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {data.recommendation ? (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 pt-5">
            <span className="text-sm text-[var(--muted-foreground)]">Latest verdict</span>
            <Badge tone={recommendationTone(data.recommendation)}>{data.recommendation}</Badge>
            {data.latestResumeId ? (
              <Link href={`/candidate/resumes/${data.latestResumeId}`} className="ml-auto">
                <Button variant="outline" size="sm">Open full report</Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
