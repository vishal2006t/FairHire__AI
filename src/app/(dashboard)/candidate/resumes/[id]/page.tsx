import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SkillRadarChart } from "@/components/charts/analytics-charts";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress, ScoreRing } from "@/components/ui/feedback";
import { VoiceAnnouncer, VoiceResumeAnalyzed } from "@/components/voice/voice-announcer";
import { authService } from "@/services/auth/auth.service";
import { resumeService } from "@/services/resume/resume.service";
import { detectAcademicStageDetailed, detectDepartmentDetailed } from "@/services/academic/academic-year.service";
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

  // Detect department and academic stage from analysis evidence
  const stageResult = detectAcademicStageDetailed({
    degree: analysis.degree,
    department: analysis.department,
    educationText: analysis.educationSummary,
    graduationYear: analysis.graduationYear,
    experienceYears: analysis.experienceYears,
    skills: analysis.skills,
  });

  const deptResult = detectDepartmentDetailed({
    degree: analysis.degree,
    department: analysis.department,
    educationText: analysis.educationSummary,
  });

  const voiceAnnouncements = [
    {
      key: `resume-voice-${analysis.id}`,
      text: `I analyzed your resume. You are currently detected as a ${stageResult.label} ${
        deptResult.department !== "Unknown" ? deptResult.department : "engineering"
      } student. Your current focus should be ${
        analysis.missingSkills.length
          ? analysis.missingSkills.slice(0, 3).join(", ")
          : "advancing your project and interview readiness"
      }.`,
    },
  ];

  const radar = [
    { subject: "Skills", score: analysis.skillScore },
    { subject: "Experience", score: analysis.experienceScore },
    { subject: "Projects", score: analysis.projectScore },
    { subject: "Education", score: analysis.educationScore },
    { subject: "ATS", score: analysis.atsScore },
  ];

  return (
    <div className="space-y-6">
      <VoiceResumeAnalyzed
        resumeId={analysis.id}
        stageLabel={stageResult.label}
        departmentName={deptResult.canonicalName}
      />
      <VoiceAnnouncer announcements={voiceAnnouncements} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/candidate/resumes">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" /> Resumes
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)]">{resume.fileName}</h1>
              {deptResult.department !== "Unknown" ? (
                <Badge tone="primary" className="text-xs">
                  {deptResult.department}
                </Badge>
              ) : null}
              <Badge tone="accent" className="text-xs">
                {stageResult.label}
              </Badge>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              v{resume.revision} · analysed {formatDate(analysis.createdAt)} · engine: {analysis.engine}
              {analysis.modelUsed ? ` (${analysis.modelUsed})` : ""} · {analysis.processingTimeMs}ms
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={
              resume.isBuiltResume
                ? `/candidate/resume-builder?id=${resume.id}`
                : `/candidate/resume-builder?importResumeId=${resume.id}`
            }
          >
            <Button variant="outline" size="sm">
              <Sparkles className="h-4 w-4 mr-1 text-indigo-500" />
              {resume.isBuiltResume ? "Edit in Builder" : "Review & Edit in Builder"}
            </Button>
          </Link>
          <Link href="/candidate/career">
            <Button variant="gradient" size="sm">
              <Compass className="h-4 w-4" /> Open Personalized Roadmap
            </Button>
          </Link>
          <Badge tone={recommendationTone(analysis.recommendation)} className="text-xs">
            {analysis.recommendation}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="gradient-border flex flex-col items-center justify-center gap-3 p-6">
          <ScoreRing value={analysis.fairhireScore} label="FairHire" size={132} />
          <p className="text-center text-xs text-[var(--muted-foreground)]">Merit Score (Identity-Masked)</p>
        </Card>
        <Card className="p-6 lg:col-span-3">
          <CardTitle className="mb-4">Signal Breakdown</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: "Skills", value: analysis.skillScore },
              { label: "Experience", value: analysis.experienceScore },
              { label: "Projects", value: analysis.projectScore },
              { label: "Education relevance", value: analysis.educationScore },
              { label: "ATS readability", value: analysis.atsScore },
              { label: "Identity signal load", value: analysis.biasScore },
            ].map((row, rIdx) => (
              <div key={`signal-${row.label}-${rIdx}`}>
                <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                  <span>{row.label}</span>
                  <span className="tabular-nums">{row.value}/100</span>
                </div>
                <Progress
                  value={row.value}
                  tone={row.label === "Identity signal load" ? "var(--warning)" : "var(--primary)"}
                />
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
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{analysis.explanation}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4" /> Strengths ({analysis.strengths.length})
                </p>
                <ul className="space-y-2 text-xs">
                  {analysis.strengths.map((item, idx) => (
                    <li key={`detail-str-${item}-${idx}`} className="rounded-lg bg-[var(--surface-muted)] p-2">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--warning)]">
                  <AlertTriangle className="h-4 w-4" /> Targeted Skill Gaps ({analysis.weaknesses.length})
                </p>
                <ul className="space-y-2 text-xs">
                  {analysis.weaknesses.length ? (
                    analysis.weaknesses.map((item, idx) => (
                      <li key={`detail-gap-${item}-${idx}`} className="rounded-lg bg-[var(--surface-muted)] p-2">
                        {item}
                      </li>
                    ))
                  ) : (
                    <li className="rounded-lg bg-[var(--surface-muted)] p-2">No material skill gaps detected.</li>
                  )}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Merit Radar</CardTitle>
          </CardHeader>
          <CardContent>
            <SkillRadarChart data={radar} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Detected Skills ({analysis.skills.length})</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {analysis.skills.length ? (
              analysis.skills.map((skill, idx) => (
                <Badge key={`detail-s-${skill}-${idx}`} tone="primary" className="text-xs">
                  {skill}
                </Badge>
              ))
            ) : (
              <p className="text-xs text-[var(--muted-foreground)]">No recognised technologies found.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Recommended Skills to Learn</CardTitle>
              <Link href="/candidate/learning">
                <Button variant="outline" size="sm" className="text-xs">
                  <BookOpen className="mr-1 h-3.5 w-3.5" /> Courses
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {analysis.missingSkills.length ? (
                analysis.missingSkills.map((skill, idx) => (
                  <Badge key={`detail-ms-${skill}-${idx}`} tone="warning" className="text-xs">
                    → {skill}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-[var(--muted-foreground)]">No gaps against current curriculum target.</p>
              )}
            </div>
            {analysis.missingSkills.length ? (
              <div className="pt-2 border-t border-[var(--border)]">
                <Link
                  href="/candidate/learning"
                  className="text-xs text-[var(--primary)] hover:underline flex items-center gap-1 font-medium"
                >
                  Bridge these gaps in AI Learning Portal <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="gradient-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" /> Bias Shield Report
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {analysis.biasFindings.length ? (
              analysis.biasFindings.map((finding, idx) => (
                <p key={`detail-bias-${finding}-${idx}`} className="rounded-lg bg-[var(--surface-muted)] p-2">
                  {finding}
                </p>
              ))
            ) : (
              <p className="text-[var(--muted-foreground)]">
                No identity signals found — this document is bias neutral.
              </p>
            )}
            <p className="pt-2 text-[11px] text-[var(--muted-foreground)]">
              All personal identity signals were stripped before evaluation.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" /> Action Plan & Recommendations
            </CardTitle>
            <Link href="/candidate/career">
              <Button variant="outline" size="sm">
                View 4-Year Roadmap <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {analysis.suggestions.map((suggestion, idx) => (
            <div key={`detail-sug-${idx}`} className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs leading-relaxed">
              {suggestion}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
