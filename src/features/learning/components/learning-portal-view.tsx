"use client";

import {
  BookOpen,
  Bot,
  Compass,
  FileCheck2,
  Filter,
  GraduationCap,
  PlayCircle,
  Search,
  Sparkles,
  Target,
  Tv,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, ScoreRing } from "@/components/ui/feedback";
import { Input } from "@/components/ui/field";
import { CourseCard } from "@/features/learning/components/course-card";
import type { LearningCourse } from "@/constants/learning-data";

export interface LearningPortalViewProps {
  studentName: string;
  department: string | null;
  targetRole: string | null;
  skillGaps: string[];
  fairhireScore: number;
  jobReadiness: number;
  recommended: LearningCourse[];
  allCourses: LearningCourse[];
  freeCourses: LearningCourse[];
  premiumCourses: LearningCourse[];
}

export function LearningPortalView({
  studentName,
  department,
  targetRole = "Frontend Developer",
  skillGaps = [],
  fairhireScore = 53,
  jobReadiness = 47,
  recommended,
  allCourses,
  freeCourses,
  premiumCourses,
}: LearningPortalViewProps) {
  const [filterType, setFilterType] = useState<"recommended" | "all" | "free" | "premium">("recommended");
  const [searchQuery, setSearchQuery] = useState("");

  const firstName = studentName ? studentName.split(" ")[0] : "Student";

  // Filter courses by tab & search query
  const baseList =
    filterType === "recommended"
      ? recommended
      : filterType === "free"
      ? freeCourses
      : filterType === "premium"
      ? premiumCourses
      : allCourses;

  const filteredCourses = baseList.filter((course) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      course.title.toLowerCase().includes(q) ||
      course.skill.toLowerCase().includes(q) ||
      course.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Learning Portal Welcome Banner */}
      <Card className="gradient-border overflow-hidden">
        <div className="bg-gradient-to-r from-[color-mix(in_oklab,var(--primary)_15%,transparent)] via-[color-mix(in_oklab,var(--accent)_12%,transparent)] to-transparent p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
                  AI Learning Portal
                </h1>
                <Badge tone="primary" className="text-xs">
                  Welcome, {firstName} 👋
                </Badge>
                {department ? (
                  <Badge tone="accent" className="text-xs">
                    Dept: {department}
                  </Badge>
                ) : null}
                {targetRole ? (
                  <Badge tone="primary" className="text-xs font-semibold">
                    Target: {targetRole}
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-[var(--muted-foreground)] sm:text-sm">
                Curated learning tracks, free YouTube resources, AI Trainers, and project assignments tailored to your verified skill gaps.
              </p>
            </div>

            {/* Quick Readiness Ring */}
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs uppercase tracking-wider text-[var(--muted-foreground)]">
                  Career Readiness
                </p>
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  {jobReadiness}% Matched
                </p>
              </div>
              <ScoreRing value={jobReadiness} label="Readiness" size={64} />
            </div>
          </div>
        </div>
      </Card>

      {/* Skill Gaps Alert & Quick Jump */}
      {skillGaps.length > 0 && (
        <Card className="border-[var(--warning)]/30 bg-[color-mix(in_oklab,var(--warning)_5%,transparent)]">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--warning)]">
                Priority Gaps Identified:
              </span>
              {skillGaps.slice(0, 4).map((gap) => (
                <Badge key={`gap-badge-${gap}`} tone="warning" className="text-[10px]">
                  → {gap}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              Courses below are dynamically ordered to close these gaps first.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Controls Bar: Search & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => setFilterType("recommended")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filterType === "recommended"
                ? "bg-[var(--primary)] text-white shadow-xs"
                : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> AI Recommended ({recommended.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("free")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filterType === "free"
                ? "bg-[var(--primary)] text-white shadow-xs"
                : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            <Tv className="h-3.5 w-3.5" /> Free YouTube ({freeCourses.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("premium")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filterType === "premium"
                ? "bg-[var(--primary)] text-white shadow-xs"
                : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            💎 Premium Tracks ({premiumCourses.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("all")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filterType === "all"
                ? "bg-[var(--primary)] text-white shadow-xs"
                : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            All Courses ({allCourses.length})
          </button>
        </div>

        <div className="relative min-w-[220px]">
          <Input
            placeholder="Search skills, topics, courses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
        </div>
      </div>

      {/* Courses Grid */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--foreground)]">
            {filterType === "recommended"
              ? "AI Recommended Courses For You"
              : filterType === "free"
              ? "Free YouTube Learning Courses"
              : filterType === "premium"
              ? "Premium Career Bootcamp Tracks"
              : "All Available Courses"}
          </h2>
          <span className="text-xs text-[var(--muted-foreground)]">
            {filteredCourses.length} results
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </div>

      {/* My Learning & Assignments Overview Section */}
      <div className="grid gap-6 md:grid-cols-2 pt-2">
        {/* Active Learning Progress Card */}
        <Card className="border-[var(--border)] bg-[var(--surface)]">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--primary)]" />
              <CardTitle className="text-sm font-semibold">My Learning Progress</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Courses in active study
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5 rounded-xl border border-[var(--border)] p-3">
              <div className="flex justify-between text-xs font-semibold">
                <span>React Fundamentals & Modern Hooks</span>
                <span className="text-[var(--primary)]">60%</span>
              </div>
              <Progress value={60} />
              <div className="flex justify-between text-[11px] text-[var(--muted-foreground)] pt-1">
                <span>3 of 4 modules complete</span>
                <Link href="/candidate/learning/course-react-fundamentals" className="text-[var(--primary)] hover:underline">
                  Continue →
                </Link>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[var(--border)] p-3">
              <div className="flex justify-between text-xs font-semibold">
                <span>SQL & Database Queries Masterclass</span>
                <span className="text-[var(--primary)]">33%</span>
              </div>
              <Progress value={33} />
              <div className="flex justify-between text-[11px] text-[var(--muted-foreground)] pt-1">
                <span>1 of 3 modules complete</span>
                <Link href="/candidate/learning/course-sql-basics" className="text-[var(--primary)] hover:underline">
                  Continue →
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Assignments Tracker Card */}
        <Card className="border-[var(--border)] bg-[var(--surface)]">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[var(--primary)]" />
              <CardTitle className="text-sm font-semibold">Assignments</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Project assessments for your portfolio
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
              <div>
                <span className="text-xs font-semibold text-[var(--foreground)]">
                  React Todo Application
                </span>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Status: <span className="text-[var(--warning)] font-medium">In Progress</span>
                </p>
              </div>
              <Link href="/candidate/learning/course-react-fundamentals">
                <Button variant="outline" size="sm" className="text-xs">
                  Continue
                </Button>
              </Link>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
              <div>
                <span className="text-xs font-semibold text-[var(--foreground)]">
                  E-Commerce Sales SQL Analysis
                </span>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Status: <span className="text-[var(--muted-foreground)]">Not Started</span>
                </p>
              </div>
              <Link href="/candidate/learning/course-sql-basics">
                <Button variant="outline" size="sm" className="text-xs">
                  Start
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
