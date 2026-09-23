"use client";

import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Compass,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreRing } from "@/components/ui/feedback";
import type { RoleAnalysisResult } from "@/services/job-roles/department-roles";

export interface RoleAnalysisCardProps {
  analysis: RoleAnalysisResult | null;
  selectedRole?: string | null;
  onOpenSelector?: () => void;
}

export function RoleAnalysisCard({
  analysis,
  selectedRole,
  onOpenSelector,
}: RoleAnalysisCardProps) {
  if (!analysis && !selectedRole) {
    return (
      <Card className="border-dashed border-[var(--border)] bg-[var(--surface-muted)]/50">
        <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--primary)_15%,transparent)] text-[var(--primary)]">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-semibold text-sm text-[var(--foreground)]">
                Target Role Alignment
              </h4>
              <p className="text-xs text-[var(--muted-foreground)]">
                Select your target job role to view tailored skill matching, project recommendations, and gap analysis.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onOpenSelector}>
            <Sparkles className="h-3.5 w-3.5" /> Choose Target Role
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) return null;

  return (
    <Card className="border-[var(--primary)]/30 bg-gradient-to-br from-[var(--surface)] to-[color-mix(in_oklab,var(--primary)_5%,transparent)] shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--primary)] text-white">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base sm:text-lg">
                  {analysis.selectedJobRole} Requirement Fit
                </CardTitle>
                <Badge
                  tone={
                    analysis.matchPercentage >= 70
                      ? "success"
                      : analysis.matchPercentage >= 40
                      ? "primary"
                      : "warning"
                  }
                  className="text-[11px]"
                >
                  {analysis.roleRelevance}
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Role-specific requirement evaluation for {analysis.department} curriculum
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ScoreRing value={analysis.matchPercentage} label="Role Match" size={56} />
            <Link href="/candidate/career">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex text-xs">
                View Roadmap <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-1">
        {/* Skills Comparison Grid */}
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Matched Skills */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--success)] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> Evidenced Skills ({analysis.matchingSkills.length})
              </span>
              <span className="text-[10px] text-[var(--muted-foreground)]">Found on resume</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {analysis.matchingSkills.length > 0 ? (
                analysis.matchingSkills.map((skill, idx) => (
                  <Badge key={`role-match-${skill}-${idx}`} tone="success" className="text-[10px]">
                    ✓ {skill}
                  </Badge>
                ))
              ) : (
                <p className="text-[11px] text-[var(--muted-foreground)] italic">
                  No verified skills for this role detected yet.
                </p>
              )}
            </div>
          </div>

          {/* Missing / Gap Skills */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--warning)] flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" /> Target Role Gaps ({analysis.missingSkills.length})
              </span>
              <span className="text-[10px] text-[var(--muted-foreground)]">Priority to learn</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {analysis.missingSkills.length > 0 ? (
                analysis.missingSkills.map((skill, idx) => (
                  <Badge key={`role-gap-${skill}-${idx}`} tone="warning" className="text-[10px]">
                    → {skill}
                  </Badge>
                ))
              ) : (
                <p className="text-[11px] text-[var(--success)] font-medium">
                  ✓ Excellent! All core role requirements are covered.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Actionable Guidance & Recommended Projects */}
        <div className="rounded-xl border border-[var(--border)]/70 bg-[var(--surface-muted)]/60 p-3.5 text-xs">
          <div className="flex items-start gap-2.5">
            <Lightbulb className="h-4 w-4 text-[var(--primary)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-[var(--foreground)]">
                Next Preparation Step for {analysis.selectedJobRole}:
              </p>
              <p className="text-[var(--muted-foreground)] leading-relaxed">
                {analysis.careerGuidance}
              </p>
              {analysis.recommendedProjects.length > 0 && (
                <div className="pt-1.5">
                  <span className="font-medium text-[var(--foreground)]">Recommended Project: </span>
                  <span className="text-[var(--primary)] font-medium">
                    {analysis.recommendedProjects[0]}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
