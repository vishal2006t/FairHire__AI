"use client";

import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Play,
  PlayCircle,
  Sparkles,
  Tv,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/feedback";
import { AiTrainerView } from "@/features/learning/components/ai-trainer-view";
import { AssignmentView } from "@/features/learning/components/assignment-view";
import type { LearningCourse } from "@/constants/learning-data";

export interface CourseWorkspaceProps {
  course: LearningCourse;
}

export function CourseWorkspace({ course }: CourseWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"curriculum" | "trainer" | "assignment">("curriculum");
  const [completedModuleIds, setCompletedModuleIds] = useState<string[]>([]);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(course.youtubeUrl);

  const totalModules = course.modules.length;
  const completedCount = completedModuleIds.length;
  const progressPercentage = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;

  function handleToggleComplete(moduleId: string) {
    if (completedModuleIds.includes(moduleId)) {
      setCompletedModuleIds(completedModuleIds.filter((id) => id !== moduleId));
    } else {
      setCompletedModuleIds([...completedModuleIds, moduleId]);
      toast.success("Module marked as completed!");
    }
  }

  // Convert standard YouTube watch link to embed format
  function getEmbedUrl(url: string) {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : null;
  }

  const embedUrl = getEmbedUrl(activeVideoUrl || course.youtubeUrl);

  return (
    <div className="space-y-6">
      {/* Top Header Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-3">
          <Link href="/candidate/learning">
            <Button variant="ghost" size="sm" className="h-8 px-2">
              <ArrowLeft className="h-4 w-4 mr-1" /> All Courses
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">
                {course.title}
              </h1>
              <Badge tone="primary" className="text-xs">
                {course.skill}
              </Badge>
              <Badge tone="accent" className="text-xs">
                {course.difficulty}
              </Badge>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              {course.description}
            </p>
          </div>
        </div>

        {/* Course Progress Indicator */}
        <div className="flex items-center gap-3 min-w-[200px]">
          <div className="w-full space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[var(--muted-foreground)]">Course Progress</span>
              <span className="text-[var(--primary)]">{progressPercentage}%</span>
            </div>
            <Progress value={progressPercentage} />
          </div>
        </div>
      </div>

      {/* Primary Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-1">
        <button
          type="button"
          onClick={() => setActiveTab("curriculum")}
          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === "curriculum"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" /> Curriculum & Lessons ({completedCount}/{totalModules})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("trainer")}
          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === "trainer"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
          }`}
        >
          <Bot className="h-3.5 w-3.5" /> AI Trainer ({course.trainerQuestions.length} Questions)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("assignment")}
          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === "assignment"
              ? "bg-[var(--primary)] text-white shadow-xs"
              : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
          }`}
        >
          <FileCheck2 className="h-3.5 w-3.5" /> Assignment & AI Review
        </button>
      </div>

      {/* Tab 1: Curriculum & Video Modules */}
      {activeTab === "curriculum" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Main Video Screen */}
          <div className="space-y-4">
            <Card className="overflow-hidden border-[var(--border)] bg-black">
              <div className="relative aspect-video w-full">
                {embedUrl ? (
                  <iframe
                    src={embedUrl}
                    title={course.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center bg-[var(--surface-muted)] text-center p-6">
                    <div className="space-y-2">
                      <Tv className="h-10 w-10 mx-auto text-[var(--muted-foreground)]" />
                      <p className="text-sm font-semibold">Video Resource</p>
                      <a
                        href={course.youtubeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[var(--primary)] underline"
                      >
                        Open on YouTube <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Quick Actions Under Video */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <div className="flex items-center gap-2">
                <Badge tone="success" className="text-xs">
                  🎥 Active Lesson
                </Badge>
                <span className="text-xs font-medium text-[var(--foreground)]">
                  {course.title}
                </span>
              </div>
              <a
                href={course.youtubeUrl}
                target="_blank"
                rel="noreferrer"
              >
                <Button variant="outline" size="sm" className="text-xs">
                  <ExternalLink className="h-3.5 w-3.5" /> Open in YouTube
                </Button>
              </a>
            </div>
          </div>

          {/* Module List Sidebar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--foreground)]">Course Modules</h3>
              <span className="text-xs text-[var(--muted-foreground)]">
                {completedCount} of {totalModules} complete
              </span>
            </div>

            <div className="space-y-2.5">
              {course.modules.map((module, index) => {
                const isCompleted = completedModuleIds.includes(module.id);

                return (
                  <Card
                    key={module.id}
                    className={`transition ${
                      isCompleted
                        ? "border-[var(--success)]/40 bg-[color-mix(in_oklab,var(--success)_5%,transparent)]"
                        : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/40"
                    }`}
                  >
                    <CardContent className="space-y-2.5 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                            Module {index + 1} · {module.duration}
                          </span>
                          <h4 className="text-xs font-semibold text-[var(--foreground)] mt-0.5">
                            {module.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(module.id)}
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border transition ${
                            isCompleted
                              ? "border-[var(--success)] bg-[var(--success)] text-white"
                              : "border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--primary)]"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed">
                        {module.description}
                      </p>

                      <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setActiveVideoUrl(module.videoUrl);
                            toast.info(`Loaded: ${module.title}`);
                          }}
                          className="h-6 px-2 text-[11px] font-semibold text-[var(--primary)]"
                        >
                          <Play className="h-3 w-3 fill-current mr-1" /> Watch Lesson
                        </Button>
                        <Button
                          type="button"
                          variant={isCompleted ? "outline" : "gradient"}
                          size="sm"
                          onClick={() => handleToggleComplete(module.id)}
                          className="h-6 px-2 text-[11px]"
                        >
                          {isCompleted ? "✓ Completed" : "Mark Complete"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: AI Trainer Practice */}
      {activeTab === "trainer" && (
        <AiTrainerView
          courseId={course.id}
          courseTitle={course.title}
          questions={course.trainerQuestions}
        />
      )}

      {/* Tab 3: Project Assignment & AI Rubric Evaluation */}
      {activeTab === "assignment" && (
        <AssignmentView
          courseId={course.id}
          assignment={course.assignment}
        />
      )}
    </div>
  );
}
