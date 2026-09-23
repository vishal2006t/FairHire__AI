"use client";

import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Compass,
  GraduationCap,
  Layers,
  Lightbulb,
  Rocket,
  ShieldAlert,
  Sparkles,
  Target,
  Terminal,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress, ScoreRing } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { useSpeech, useSpeechSettings } from "@/lib/speech";
import type { StudentCareerRoadmapResult, YearCurriculum } from "@/services/career-roadmap";

export function CareerPlanner() {
  const [targetRole, setTargetRole] = useState("");
  const [roadmap, setRoadmap] = useState<StudentCareerRoadmapResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [selectedYearTab, setSelectedYearTab] = useState<number>(2);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const { speak } = useSpeech();
  const { enabled: speechEnabled } = useSpeechSettings();

  // Load initial roadmap on mount
  useEffect(() => {
    async function loadInitial() {
      try {
        const result = await apiClient.get<{ roadmap: StudentCareerRoadmapResult }>("/api/career/roadmap");
        if (result?.roadmap) {
          setRoadmap(result.roadmap);
          if (result.roadmap.targetRole) {
            setTargetRole(result.roadmap.targetRole);
          }
          // Set selected tab to current year
          const currentYearObj = result.roadmap.yearlyCurriculum?.find((y) => y.status === "CURRENT");
          if (currentYearObj) {
            setSelectedYearTab(currentYearObj.yearNumber);
          }
        }
      } catch {
        // First time or no profile yet - user can generate
      } finally {
        setInitialLoading(false);
      }
    }
    void loadInitial();
  }, []);

  async function generate(customRole?: string) {
    const roleToUse = customRole ?? targetRole;
    setLoading(true);
    const toastId = toast.loading("Generating your personalized student roadmap...");
    try {
      const result = await apiClient.post<{ roadmap: StudentCareerRoadmapResult }>("/api/career/roadmap", {
        targetRole: roleToUse || undefined,
      });
      setRoadmap(result.roadmap);
      if (result.roadmap.targetRole) {
        setTargetRole(result.roadmap.targetRole);
      }
      const currentYearObj = result.roadmap.yearlyCurriculum?.find((y) => y.status === "CURRENT");
      if (currentYearObj) {
        setSelectedYearTab(currentYearObj.yearNumber);
      }

      toast.success("Roadmap ready", { id: toastId });

      if (speechEnabled) {
        speak(
          `Your personalized career roadmap for ${result.roadmap.stageLabel} ${result.roadmap.department} is ready. Your focus is ${result.roadmap.currentYearFocus.headline}`
        );
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not generate roadmap", { id: toastId });
    } finally {
      setLoading(false);
    }
  }

  function toggleCheck(id: string) {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  if (initialLoading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-48 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
          <div className="h-48 animate-pulse rounded-2xl bg-[var(--surface-muted)] md:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Target Goal & Generation Bar */}
      <Card className="gradient-border">
        <CardContent className="flex flex-wrap items-end gap-3 pt-5">
          <div className="min-w-[260px] flex-1">
            <Label htmlFor="target-role">Target career goal or desired domain</Label>
            <Input
              id="target-role"
              placeholder="e.g. Full Stack Engineer, AI/ML Engineer, Embedded Developer..."
              value={targetRole}
              onChange={(event) => setTargetRole(event.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void generate();
              }}
            />
          </div>
          <Button variant="gradient" loading={loading} onClick={() => generate()}>
            <Compass className="h-4 w-4" /> Personalize Roadmap
          </Button>
        </CardContent>
      </Card>

      {!roadmap ? (
        <EmptyState
          icon={<Rocket className="h-6 w-6" />}
          title="Personalized Student Roadmap"
          description="Upload your resume to automatically detect your department, academic year, and real skill gaps, or customize your goal above."
          action={
            <Button variant="gradient" onClick={() => generate()}>
              <Sparkles className="h-4 w-4" /> Generate Default Roadmap
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Student Profile & Academic Summary Banner */}
          <Card className="gradient-border overflow-hidden">
            <div className="bg-gradient-to-r from-[color-mix(in_oklab,var(--primary)_15%,transparent)] via-[color-mix(in_oklab,var(--accent)_12%,transparent)] to-transparent p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">
                      {roadmap.studentName}
                    </h2>
                    <Badge tone="primary" className="text-xs">
                      {roadmap.degree}
                    </Badge>
                    <Badge tone="accent" className="text-xs">
                      Dept: {roadmap.department}
                    </Badge>
                    <Badge
                      tone={
                        roadmap.academicStage === "final_year"
                          ? "warning"
                          : roadmap.academicStage === "3rd_year"
                          ? "primary"
                          : "success"
                      }
                      className="text-xs font-semibold"
                    >
                      {roadmap.stageLabel}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    <span className="font-medium">Evidence:</span> {roadmap.stageReason}
                    {roadmap.expectedGraduation ? ` · Expected Graduation: ${roadmap.expectedGraduation}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                      {roadmap.isGoalInferred ? "Suggested Direction" : "Target Goal"}
                    </p>
                    <p className="font-semibold text-[var(--foreground)]">{roadmap.targetRole}</p>
                  </div>
                  <ScoreRing value={roadmap.progress} label="roadmap" size={68} />
                </div>
              </div>
            </div>
          </Card>

          {/* 4-Year Timeline Stage Visualizer */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base sm:text-lg">Academic Progression Timeline</CardTitle>
                  <CardDescription>
                    Track your engineering milestones across all 4 years with your current stage spotlighted.
                  </CardDescription>
                </div>
                <Badge tone="primary" className="hidden sm:inline-flex">
                  Current: {roadmap.stageLabel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {roadmap.yearlyCurriculum.map((year: YearCurriculum) => {
                  const isSelected = selectedYearTab === year.yearNumber;
                  const isCurrent = year.status === "CURRENT";
                  const isCompleted = year.status === "COMPLETED";

                  return (
                    <button
                      key={`year-card-${year.yearNumber}`}
                      type="button"
                      onClick={() => setSelectedYearTab(year.yearNumber)}
                      className={`relative flex flex-col rounded-xl border p-3.5 text-left transition ${
                        isCurrent
                          ? "border-[var(--primary)] bg-[color-mix(in_oklab,var(--primary)_10%,transparent)] shadow-sm ring-2 ring-[var(--primary)]/30"
                          : isSelected
                          ? "border-[var(--accent)] bg-[var(--surface-muted)]"
                          : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                          YEAR {year.yearNumber}
                        </span>
                        {isCurrent ? (
                          <span className="flex items-center gap-1 rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                            <CircleDot className="h-3 w-3 animate-pulse" /> CURRENT
                          </span>
                        ) : isCompleted ? (
                          <span className="flex items-center gap-1 rounded-full bg-[var(--success)]/20 px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                            <CheckCircle2 className="h-3 w-3" /> Completed
                          </span>
                        ) : (
                          <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] text-[var(--muted-foreground)]">
                            Upcoming
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs font-semibold line-clamp-2 text-[var(--foreground)]">
                        {year.primaryFocus}
                      </p>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Current Year Spotlight Section */}
          <Card className="border-[var(--primary)]/40 bg-gradient-to-br from-[var(--surface)] to-[color-mix(in_oklab,var(--primary)_6%,transparent)] shadow-md">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--primary)] text-white">
                    <Target className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base sm:text-lg">
                      {roadmap.currentYearFocus.yearLabel}
                    </CardTitle>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {roadmap.currentYearFocus.headline}
                    </p>
                  </div>
                </div>
                <Badge tone="primary">Top Semester Priorities</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {roadmap.currentYearFocus.priorityTasks.map((task, idx) => (
                  <div
                    key={`priority-${task.id || idx}`}
                    className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs"
                  >
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--primary)_16%,transparent)] text-xs font-bold text-[var(--primary)]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium leading-snug text-[var(--foreground)]">{task.task}</p>
                      <Badge tone="default" className="mt-1.5 text-[10px]">
                        {task.tag}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Detailed Year Curriculum View */}
          {(() => {
            const activeYear =
              roadmap.yearlyCurriculum.find((y) => y.yearNumber === selectedYearTab) ||
              roadmap.yearlyCurriculum[0];

            return (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                        <BookOpen className="h-5 w-5 text-[var(--primary)]" />
                        {activeYear.yearLabel} Curriculum
                      </CardTitle>
                      <CardDescription>{activeYear.primaryFocus}</CardDescription>
                    </div>
                    <Badge
                      tone={
                        activeYear.status === "CURRENT"
                          ? "primary"
                          : activeYear.status === "COMPLETED"
                          ? "success"
                          : "default"
                      }
                    >
                      {activeYear.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Core Academic & Technical Milestones
                    </h4>
                    {activeYear.milestones.map((m, mIdx) => (
                      <div
                        key={`milestone-${m.id || mIdx}`}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-[var(--border)]/80"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-[var(--foreground)]">{m.title}</p>
                          <Badge tone="primary" className="text-[11px]">
                            {m.duration}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)]">{m.description}</p>
                        {m.skills.length ? (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {m.skills.map((skill, sIdx) => (
                              <Badge key={`m-skill-${skill}-${sIdx}`} tone="default" className="text-[10px]">
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {activeYear.recommendedProjects.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                        Recommended Projects for Year {activeYear.yearNumber}
                      </h4>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {activeYear.recommendedProjects.map((proj, pIdx) => (
                          <div
                            key={`proj-card-${proj.id || pIdx}`}
                            className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-xs text-[var(--foreground)]">{proj.title}</p>
                                <Badge
                                  tone={
                                    proj.difficulty === "Beginner"
                                      ? "success"
                                      : proj.difficulty === "Intermediate"
                                      ? "warning"
                                      : "danger"
                                  }
                                  className="text-[10px]"
                                >
                                  {proj.difficulty}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs text-[var(--muted-foreground)]">{proj.description}</p>
                              <div className="mt-2 flex flex-wrap gap-1">
                                {proj.techStack.map((tech, tIdx) => (
                                  <span
                                    key={`tech-${tech}-${tIdx}`}
                                    className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--foreground)] border border-[var(--border)]"
                                  >
                                    {tech}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <p className="mt-2 text-[11px] text-[var(--primary)] font-medium">
                              💡 {proj.keyLearning}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}

          {/* Skill Gaps & Strengths Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4" /> Mastered Strengths ({roadmap.strengths.length})
                </CardTitle>
                <CardDescription>Technologies evidenced from your resume and projects.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {roadmap.strengths.length > 0 ? (
                  roadmap.strengths.map((skill, idx) => (
                    <Badge key={`str-${skill}-${idx}`} tone="success" className="text-xs">
                      ✓ {skill}
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Upload a detailed resume to extract your verified strengths.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-[var(--warning)]">
                  <ShieldAlert className="h-4 w-4" /> Targeted Skill Gaps ({roadmap.skillGaps.length})
                </CardTitle>
                <CardDescription>
                  Skills required for your department curriculum and {roadmap.targetRole}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {roadmap.skillGaps.length > 0 ? (
                  <div className="space-y-1.5">
                    {roadmap.skillGaps.map((gap, idx) => (
                      <div
                        key={`gap-item-${gap}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2"
                      >
                        <div className="flex items-center gap-2">
                          <Badge tone="warning" className="text-xs font-medium">
                            → {gap}
                          </Badge>
                          <span className="text-[11px] text-[var(--muted-foreground)]">
                            Target Gap
                          </span>
                        </div>
                        <Link href={`/candidate/learning?skill=${encodeURIComponent(gap)}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 px-2 text-[11px] font-semibold text-[var(--primary)] hover:bg-[color-mix(in_oklab,var(--primary)_15%,transparent)]"
                          >
                            <BookOpen className="h-3 w-3 mr-1" /> Learn {gap}
                          </Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    No critical skill gaps detected for your current stage.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Internship & Placement Readiness Tracks */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Internship Track */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Briefcase className="h-5 w-5 text-[var(--primary)]" />
                  Internship Preparation Roadmap
                </CardTitle>
                <CardDescription>{roadmap.internshipTrack.stageGuidance}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Key Action Checklist
                  </p>
                  {roadmap.internshipTrack.readinessChecklist.map((item, idx) => {
                    const isDone = checkedItems[item.id] ?? item.done;
                    return (
                      <button
                        key={`intern-${item.id || idx}`}
                        type="button"
                        onClick={() => toggleCheck(item.id)}
                        className="flex w-full items-center gap-3 rounded-lg border border-[var(--border)] p-2.5 text-left text-xs transition hover:bg-[var(--surface-muted)]"
                      >
                        <span
                          className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                            isDone
                              ? "border-[var(--success)] bg-[var(--success)] text-white"
                              : "border-[var(--border)] bg-[var(--surface)]"
                          }`}
                        >
                          {isDone && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </span>
                        <span className={`flex-1 ${isDone ? "line-through text-[var(--muted-foreground)]" : "text-[var(--foreground)]"}`}>
                          {item.item}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
                    Recommended Application Platforms
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {roadmap.internshipTrack.recommendedPlatforms.map((plat, idx) => (
                      <Badge key={`plat-${plat}-${idx}`} tone="primary" className="text-[10px]">
                        {plat}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Placement / Career Track */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <GraduationCap className="h-5 w-5 text-[var(--accent)]" />
                  Campus Placement & Interview Track
                </CardTitle>
                <CardDescription>{roadmap.placementTrack.stageGuidance}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                    Core CS & Engineering Revision
                  </p>
                  <ul className="space-y-1 text-xs text-[var(--muted-foreground)]">
                    {roadmap.placementTrack.coreSubjectRevision.slice(0, 3).map((sub, idx) => (
                      <li key={`sub-${idx}`} className="flex items-start gap-1.5">
                        <span className="text-[var(--primary)] font-bold">·</span>
                        <span>{sub}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                    Aptitude & Coding Drills
                  </p>
                  <ul className="space-y-1 text-xs text-[var(--muted-foreground)]">
                    {roadmap.placementTrack.codingPreparation.slice(0, 2).map((cod, idx) => (
                      <li key={`cod-${idx}`} className="flex items-start gap-1.5">
                        <span className="text-[var(--accent)] font-bold">·</span>
                        <span>{cod}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Time Planning: 30-Day, 3-Month, and 6-Month Action Plan */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Calendar className="h-5 w-5 text-[var(--primary)]" />
                Actionable Milestone Schedule
              </CardTitle>
              <CardDescription>
                Structured schedule to keep your career preparation consistent and on track.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                {/* 30 Days */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase text-[var(--primary)]">NEXT 30 DAYS</span>
                    <Badge tone="primary" className="text-[10px]">Immediate Sprint</Badge>
                  </div>
                  <ul className="space-y-2.5">
                    {roadmap.timePlanning.next30Days.map((item, idx) => (
                      <li key={`tp30-${item.id || idx}`} className="text-xs leading-relaxed text-[var(--foreground)] flex gap-2">
                        <span className="text-[var(--primary)] font-bold">→</span>
                        <span>{item.task}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3 Months */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase text-[var(--accent)]">NEXT 3 MONTHS</span>
                    <Badge tone="accent" className="text-[10px]">Quarterly Goals</Badge>
                  </div>
                  <ul className="space-y-2.5">
                    {roadmap.timePlanning.next3Months.map((item, idx) => (
                      <li key={`tp3m-${item.id || idx}`} className="text-xs leading-relaxed text-[var(--foreground)] flex flex-col gap-0.5">
                        <span className="font-medium text-[var(--foreground)]">{item.milestone}</span>
                        <span className="text-[11px] text-[var(--muted-foreground)]">Target: {item.target}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 6 Months & Long Term */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase text-[var(--warning)]">6 MONTHS & BEYOND</span>
                    <Badge tone="warning" className="text-[10px]">Long-Term</Badge>
                  </div>
                  <ul className="space-y-2.5">
                    {roadmap.timePlanning.next6Months.map((item, idx) => (
                      <li key={`tp6m-${item.id || idx}`} className="text-xs leading-relaxed text-[var(--foreground)] flex flex-col gap-0.5">
                        <span className="font-medium text-[var(--foreground)]">{item.goal}</span>
                        <span className="text-[11px] text-[var(--muted-foreground)]">Outcome: {item.outcome}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 pt-3 border-t border-[var(--border)]">
                    <p className="text-[11px] font-semibold text-[var(--foreground)]">
                      🎯 Final Goal: {roadmap.timePlanning.longTermGoal}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
