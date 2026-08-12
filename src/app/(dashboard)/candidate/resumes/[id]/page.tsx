import { AlertTriangle, ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SkillRadarChart } from "@/components/charts/analytics-charts";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress, ScoreRing } from "@/components/ui/feedback";
import { authService } from "@/services/auth/auth.service";
import { resumeService } from "@/services/resume/resume.service";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ResumeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  const { id } = await params;

  const detail = await resumeService.getDetail(session, id).catch(() => null);
  if (!detail) notFound();
  const { resume, analysis } = detail;

  if (!analysis) {
    return (
      <EmptyState
        title="Analysis not available"
        description={resume.errorMessage ?? "This resume has not been analysed yet. Try running the analysis again."}
        action={
          <Link href="/candidate/resumes">
            <Button variant="outline">Back to resumes</Button>
          </Link>
        }
      />
    );
  }

  const radar = [
    { subject: "Skills", score: analysis.skillScore },
    { subject: "Experience", score: analysis.experienceScore },
    { subject: "Projects", score: analysis.projectScore },
    { subject: "Education", score: analysis.educationScore },
    { subject: "ATS", score: analysis.atsScore },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/candidate/resumes">
          <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> Resumes</Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{resume.fileName}</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            v{resume.revision} · analysed {formatDate(analysis.createdAt)} · engine: {analysis.engine}
            {analysis.modelUsed ? ` (${analysis.modelUsed})` : ""} · {analysis.processingTimeMs}ms
          </p>
        </div>
        <Badge tone={recommendationTone(analysis.recommendation)} className="ml-auto">{analysis.recommendation}</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="gradient-border flex flex-col items-center justify-center gap-3 p-6">
          <ScoreRing value={analysis.fairhireScore} label="FairHire" size={132} />
          <p className="text-center text-xs text-[var(--muted-foreground)]">Weighted merit score</p>
        </Card>
        <Card className="p-6 lg:col-span-3">
          <CardTitle className="mb-4">Signal breakdown</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: "Skills", value: analysis.skillScore },
              { label: "Experience", value: analysis.experienceScore },
              { label: "Projects", value: analysis.projectScore },
              { label: "Education relevance", value: analysis.educationScore },
              { label: "ATS readability", value: analysis.atsScore },
              { label: "Identity signal load", value: analysis.biasScore },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                  <span>{row.label}</span>
                  <span className="tabular-nums">{row.value}/100</span>
                </div>
                <Progress value={row.value} tone={row.label === "Identity signal load" ? "var(--warning)" : "var(--primary)"} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Why this score</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">{analysis.explanation}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4" /> Strengths
                </p>
                <ul className="space-y-2 text-sm">
                  {analysis.strengths.map((item) => (
                    <li key={item} className="rounded-lg bg-[var(--surface-muted)] p-2">{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--warning)]">
                  <AlertTriangle className="h-4 w-4" /> Gaps
                </p>
                <ul className="space-y-2 text-sm">
                  {analysis.weaknesses.length ? (
                    analysis.weaknesses.map((item) => <li key={item} className="rounded-lg bg-[var(--surface-muted)] p-2">{item}</li>)
                  ) : (
                    <li className="rounded-lg bg-[var(--surface-muted)] p-2">No material gaps detected.</li>
                  )}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Merit radar</CardTitle>
          </CardHeader>
          <CardContent>
            <SkillRadarChart data={radar} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Detected skills ({analysis.skills.length})</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analysis.skills.length ? (
              analysis.skills.map((skill) => <Badge key={skill} tone="primary">{skill}</Badge>)
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">No recognised technologies found.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Missing for target roles</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analysis.missingSkills.length ? (
              analysis.missingSkills.map((skill) => <Badge key={skill} tone="warning">{skill}</Badge>)
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">No gaps against the analysed role.</p>
            )}
          </CardContent>
        </Card>

        <Card className="gradient-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[var(--accent)]" /> Bias shield report</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {analysis.biasFindings.length ? (
              analysis.biasFindings.map((finding) => (
                <p key={finding} className="rounded-lg bg-[var(--surface-muted)] p-2 text-xs">{finding}</p>
              ))
            ) : (
              <p className="text-[var(--muted-foreground)]">No identity signals found - this resume is already bias neutral.</p>
            )}
            <p className="pt-2 text-xs text-[var(--muted-foreground)]">
              These signals were removed before scoring and had zero influence on the result.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-[var(--accent)]" /> Action plan</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {analysis.suggestions.map((suggestion) => (
            <div key={suggestion} className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{suggestion}</div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
