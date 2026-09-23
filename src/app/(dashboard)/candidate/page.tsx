import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  CircleDot,
  Compass,
  FileText,
  Gauge,
  GraduationCap,
  Layers,
  Lightbulb,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CategoryBarChart, ScoreTrendChart, SkillRadarChart } from "@/components/charts/analytics-charts";
import { SaveChartButton } from "@/components/charts/save-chart-button";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, SectionHeading } from "@/components/ui/card";
import { EmptyState, Progress, ScoreRing } from "@/components/ui/feedback";
import { VoiceAnnouncer, VoiceWelcome } from "@/components/voice/voice-announcer";
import { StudentWelcomeBanner } from "@/features/dashboard/components/student-welcome-banner";
import { analyticsService } from "@/services/analytics/analytics.service";
import { authService } from "@/services/auth/auth.service";

export const dynamic = "force-dynamic";

export default async function CandidateOverviewPage() {
  const session = await authService.currentSession();
  if (!session) redirect("/login");
  const data = await analyticsService.candidateDashboard(session);

  const firstName = session.name.split(" ")[0] || session.name;

  // Student-focused voice announcements
  const announcements = [
    data.latestResumeId
      ? {
          key: `score-student-${data.latestResumeId}`,
          text: `I analyzed your resume, ${firstName}. You are detected as a ${data.stageLabel || "second year"} ${
            data.department || "engineering"
          } student. Your FairHire score is ${data.fairhireScore} out of 100. ${
            data.missingSkills.length
              ? `Your current focus should be ${data.missingSkills.slice(0, 3).join(", ")}.`
              : "Your technical foundation is strong."
          }`,
        }
      : null,
  ].filter((a): a is { key: string; text: string } => a !== null);

  // Derive active academic stage
  const stage = data.academicStage || "2nd_year";
  const years: { num: number; label: string; status: "COMPLETED" | "CURRENT" | "UPCOMING" }[] = [
    {
      num: 1,
      label: "1st Year",
      status: stage === "1st_year" ? "CURRENT" : "COMPLETED",
    },
    {
      num: 2,
      label: "2nd Year",
      status: stage === "2nd_year" ? "CURRENT" : stage === "1st_year" ? "UPCOMING" : "COMPLETED",
    },
    {
      num: 3,
      label: "3rd Year",
      status: stage === "3rd_year" ? "CURRENT" : stage === "final_year" || stage === "graduated" ? "COMPLETED" : "UPCOMING",
    },
    {
      num: 4,
      label: "Final Year",
      status: stage === "final_year" ? "CURRENT" : stage === "graduated" ? "COMPLETED" : "UPCOMING",
    },
  ];

  return (
    <div className="space-y-6">
      <VoiceWelcome name={session.name} />
      <VoiceAnnouncer announcements={announcements} />

      {/* Student Welcome Banner with Dynamic Job Role Selection */}
      <StudentWelcomeBanner
        firstName={firstName}
        department={data.department}
        stageLabel={data.stageLabel}
        academicStage={data.academicStage}
        initialRole={data.targetJobRole}
        candidateSkills={data.topSkills}
      />

      {/* Core Merit & ATS Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="FairHire Score"
          value={data.fairhireScore}
          hint={data.recommendation ?? "Upload a resume to begin"}
          icon={<Gauge className="h-5 w-5" />}
        />
        <StatCard
          label="ATS Readability"
          value={data.atsScore}
          hint="Parser and structure quality"
          tone="accent"
          icon={<Target className="h-5 w-5" />}
        />
        <StatCard
          label="Job Readiness"
          value={data.jobReadiness}
          hint={data.rating ? `Rating: ${data.rating}` : "Applied skills coverage"}
          tone="success"
          icon={<Sparkles className="h-5 w-5" />}
        />
        <StatCard
          label="Identity Signals Masked"
          value={data.biasSignalsRemoved}
          hint="Zero bias in evaluation"
          tone="warning"
          icon={<ShieldCheck className="h-5 w-5" />}
        />
      </div>

      {/* Academic Year Timeline Ribbon */}
      <Card className="gradient-border overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base sm:text-lg">Engineering Career Timeline</CardTitle>
              <CardDescription>
                Progress across your 4-year degree. Your current year is highlighted below.
              </CardDescription>
            </div>
            <Link href="/candidate/career">
              <Button variant="ghost" size="sm" className="text-xs">
                View Detailed Curriculum <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {years.map((yr) => (
              <div
                key={`dash-yr-${yr.num}`}
                className={`flex flex-col rounded-xl border p-3 text-left transition ${
                  yr.status === "CURRENT"
                    ? "border-[var(--primary)] bg-[color-mix(in_oklab,var(--primary)_12%,transparent)] ring-2 ring-[var(--primary)]/30"
                    : yr.status === "COMPLETED"
                    ? "border-[var(--border)] bg-[var(--surface)] opacity-90"
                    : "border-[var(--border)] bg-[var(--surface-muted)] opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-[var(--muted-foreground)]">
                    YEAR {yr.num}
                  </span>
                  {yr.status === "CURRENT" ? (
                    <span className="flex items-center gap-1 rounded-full bg-[var(--primary)] px-2 py-0.5 text-[9px] font-bold text-white">
                      <CircleDot className="h-2.5 w-2.5 animate-pulse" /> CURRENT
                    </span>
                  ) : yr.status === "COMPLETED" ? (
                    <span className="flex items-center gap-1 text-[10px] font-medium text-[var(--success)]">
                      <CheckCircle2 className="h-3 w-3" /> Done
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--muted-foreground)]">Upcoming</span>
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold text-[var(--foreground)]">{yr.label}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Main Student Hub: Skill Gaps & Current Year Roadmap */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Student Profile & Skill Gaps Card */}
        <Card>
          <CardHeader>
            <CardTitle>Academic Stage & Skill Gaps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <ScoreRing value={data.jobReadiness} label="ready" size={96} />
              <div className="text-sm text-[var(--muted-foreground)]">
                <p>
                  <span className="font-semibold text-[var(--foreground)]">{data.jobReadiness}/100</span> Readiness
                </p>
                {data.degree ? (
                  <p className="font-medium text-[var(--foreground)]">
                    {data.degree}
                    {data.department ? ` · ${data.department}` : ""}
                  </p>
                ) : null}
                {data.stageLabel && data.stageLabel !== "Academic Stage Unknown" ? (
                  <p className="text-xs text-[var(--primary)] font-medium">{data.stageLabel}</p>
                ) : null}
              </div>
            </div>

            {data.missingSkills.length ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--warning)]">
                  Top Skills to Master
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {data.missingSkills.slice(0, 8).map((skill, idx) => (
                    <Badge key={`dash-gap-${skill}-${idx}`} tone="warning" className="text-xs">
                      → {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted-foreground)]">No critical skill gaps detected for this stage.</p>
            )}

            {data.topSkills.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--success)]">
                  Mastered Technologies
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {data.topSkills.slice(0, 6).map((skill, idx) => (
                    <Badge key={`dash-owned-${skill}-${idx}`} tone="success" className="text-xs">
                      ✓ {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Roadmap Milestones Snapshot */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Personalized Roadmap Snapshot</CardTitle>
                <CardDescription>Immediate action milestones for your current academic stage.</CardDescription>
              </div>
              <Link href="/candidate/career">
                <Button variant="outline" size="sm">
                  Full Roadmap <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.roadmap && data.roadmap.steps > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                  <span>
                    {data.roadmap.completedSteps} of {data.roadmap.steps} steps completed
                  </span>
                  <span className="font-semibold text-[var(--foreground)] tabular-nums">{data.roadmap.progress}%</span>
                </div>
                <Progress value={data.roadmap.progress} />
                <ol className="space-y-2.5">
                  {data.roadmap.details.slice(0, 4).map((step, index) => (
                    <li
                      key={`dash-step-${step.id || index}`}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--surface-muted)] text-xs font-bold text-[var(--muted-foreground)]">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <p className="font-medium text-xs text-[var(--foreground)]">{step.title}</p>
                            <span className="text-[10px] text-[var(--muted-foreground)]">{step.estimatedDuration}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--muted-foreground)] line-clamp-1">{step.description}</p>
                          {step.skills.length ? (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {step.skills.slice(0, 5).map((skill, sIdx) => (
                                <Badge key={`dash-ss-${skill}-${sIdx}`} tone="primary" className="text-[10px]">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <EmptyState
                icon={<Target className="h-5 w-5 text-[var(--primary)]" />}
                title="Roadmap Ready to Generate"
                description="Click below to build your 4-year department roadmap personalized from your resume."
                action={
                  <Link href="/candidate/career">
                    <Button variant="gradient" size="sm">
                      Generate Student Roadmap
                    </Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Merit Breakdown & 8-Dimension Category Breakdown */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle>Merit Radar</CardTitle>
            {data.skillRadar.length ? (
              <SaveChartButton
                title="Candidate Merit Radar"
                chartType="SkillRadarChart"
                dashboard="CANDIDATE"
                dataSnapshot={data.skillRadar}
              />
            ) : null}
          </CardHeader>
          <CardContent>
            {data.skillRadar.length ? (
              <SkillRadarChart data={data.skillRadar} />
            ) : (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                Upload a resume to unlock your merit breakdown radar.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>8-Dimension Merit Breakdown</CardTitle>
              <CardDescription>Real candidate dimension scores from your latest resume assessment</CardDescription>
            </div>
            {data.categoryBreakdown?.length ? (
              <SaveChartButton
                title="8-Dimension Merit Breakdown"
                chartType="CategoryBarChart"
                dashboard="CANDIDATE"
                chartConfig={{ dataKey: "score", nameKey: "category" }}
                dataSnapshot={data.categoryBreakdown}
              />
            ) : null}
          </CardHeader>
          <CardContent>
            {data.categoryBreakdown?.length ? (
              <CategoryBarChart
                data={data.categoryBreakdown}
                dataKey="score"
                nameKey="category"
              />
            ) : (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                Upload a resume to view your 8-dimension merit breakdown.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Score Progression */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle>Score Progression</CardTitle>
            <CardDescription>Track FairHire Merit and ATS scores across resume revisions</CardDescription>
          </div>
          {data.scoreTrend.length > 1 ? (
            <SaveChartButton
              title="Resume Score Progression"
              chartType="ScoreTrendChart"
              dashboard="CANDIDATE"
              dataSnapshot={data.scoreTrend}
            />
          ) : null}
        </CardHeader>
        <CardContent>
          {data.scoreTrend.length > 1 ? (
            <ScoreTrendChart data={data.scoreTrend} />
          ) : (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="Score Progression"
              description="Upload an updated resume version over time to track your FairHire and ATS improvement."
              action={
                <Link href="/candidate/resumes">
                  <Button variant="outline" size="sm">
                    Upload Resume
                  </Button>
                </Link>
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Suggested Career Roles & Training (Secondary) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Recommended Career Opportunities</CardTitle>
              <Link href="/candidate/jobs">
                <Button variant="ghost" size="sm" className="text-xs">
                  Browse All <Briefcase className="ml-1 h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recommendedJobs.length ? (
              data.recommendedJobs.map((job, idx) => (
                <div key={`dash-job-${job.id || idx}`} className="rounded-xl border border-[var(--border)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[var(--foreground)]">{job.title}</p>
                    <Badge tone={job.matchScore >= 70 ? "success" : "primary"} className="text-[10px]">
                      {job.matchScore}% match
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--muted-foreground)]">{job.requiredSkills.join(" · ")}</p>
                  <Progress value={job.matchScore} className="mt-2" />
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-[var(--muted-foreground)]">
                Matching roles will appear here as your resume skills grow.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skill Training Recommendations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.trainingRecommendations.length ? (
              data.trainingRecommendations.map((t, idx) => (
                <div key={`dash-tr-${t.courseName}-${idx}`} className="rounded-xl border border-[var(--border)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[var(--foreground)]">{t.courseName}</p>
                    <Badge tone={t.status === "COMPLETED" ? "success" : "primary"} className="text-[10px]">
                      {t.matchScore}%
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                    Status: {t.status.replace("_", " ")}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-[var(--muted-foreground)]">
                Complete roadmap steps to unlock matched training courses.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* AI Improvement Advice */}
      {data.suggestions.length ? (
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" /> AI Career Guidance Suggestions
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {data.suggestions.map((suggestion, idx) => (
              <div
                key={`dash-sug-${idx}`}
                className="flex gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-xs leading-relaxed"
              >
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>{suggestion}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
