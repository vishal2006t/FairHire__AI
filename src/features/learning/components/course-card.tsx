"use client";

import {
  Clock,
  ExternalLink,
  GraduationCap,
  Lock,
  PlayCircle,
  Sparkles,
  Star,
  Tv,
  Unlock,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoPaymentModal } from "@/features/learning/components/demo-payment-modal";
import type { LearningCourse } from "@/constants/learning-data";

export interface CourseCardProps {
  course: LearningCourse;
  isUnlocked?: boolean;
  onUnlockSuccess?: () => void;
}

export function CourseCard({
  course,
  isUnlocked = false,
  onUnlockSuccess,
}: CourseCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [unlockedState, setUnlockedState] = useState(isUnlocked);

  const isFree = course.type === "FREE_YOUTUBE";
  const canAccess = isFree || unlockedState;

  function handleUnlock() {
    setUnlockedState(true);
    if (onUnlockSuccess) onUnlockSuccess();
  }

  return (
    <>
      <Card className="flex flex-col justify-between overflow-hidden border-[var(--border)] bg-[var(--surface)] transition hover:border-[var(--primary)]/50 hover:shadow-md">
        <div>
          {/* Card Header Top Badges */}
          <div className="flex items-center justify-between border-b border-[var(--border)]/60 bg-[var(--surface-muted)]/40 px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              {isFree ? (
                <Badge tone="success" className="text-[10px] font-bold">
                  <Tv className="h-3 w-3 mr-1" /> FREE YouTube
                </Badge>
              ) : (
                <Badge tone="accent" className="text-[10px] font-bold">
                  💎 Premium ₹{course.price}
                </Badge>
              )}
              <Badge tone="primary" className="text-[10px]">
                {course.skill}
              </Badge>
            </div>

            <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--muted-foreground)]">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              <span>{course.rating}</span>
            </div>
          </div>

          <CardHeader className="pb-2 pt-3">
            <CardTitle className="line-clamp-1 text-base font-semibold text-[var(--foreground)]">
              {course.title}
            </CardTitle>
            <CardDescription className="line-clamp-2 text-xs leading-relaxed">
              {course.description}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3 pb-3 pt-0">
            {/* Meta details */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-foreground)]">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> {course.duration}
              </span>
              <span className="flex items-center gap-1">
                <GraduationCap className="h-3 w-3" /> {course.difficulty}
              </span>
              <span>{course.modules.length} Modules</span>
            </div>

            {/* Target roles tags */}
            <div className="flex flex-wrap gap-1">
              {course.targetRoles.slice(0, 2).map((role) => (
                <span
                  key={`tag-${course.id}-${role}`}
                  className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted-foreground)]"
                >
                  {role}
                </span>
              ))}
            </div>
          </CardContent>
        </div>

        {/* Card Action Footer */}
        <div className="border-t border-[var(--border)]/60 bg-[var(--surface-muted)]/20 p-3">
          {canAccess ? (
            <Link href={`/candidate/learning/${course.id}`} className="w-full">
              <Button variant="gradient" size="sm" className="w-full text-xs font-semibold">
                <PlayCircle className="h-3.5 w-3.5" /> Start Learning
              </Button>
            </Link>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(true)}
              className="w-full border-[var(--primary)]/40 text-xs font-semibold text-[var(--foreground)] hover:bg-[color-mix(in_oklab,var(--primary)_15%,transparent)]"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--primary)]" /> Unlock Course (₹{course.price})
            </Button>
          )}
        </div>
      </Card>

      <DemoPaymentModal
        course={course}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleUnlock}
      />
    </>
  );
}
