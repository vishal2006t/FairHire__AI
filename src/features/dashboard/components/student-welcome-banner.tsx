"use client";

import { Compass, FileText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { JobRoleSelector } from "@/features/jobs/components/job-role-selector";
import { RoleAnalysisCard } from "@/features/jobs/components/role-analysis-card";
import {
  analyzeRoleRequirements,
  type RoleAnalysisResult,
} from "@/services/job-roles/department-roles";

export interface StudentWelcomeBannerProps {
  firstName: string;
  department: string | null;
  stageLabel: string | null;
  academicStage: string | null;
  initialRole: string | null;
  candidateSkills: string[];
}

export function StudentWelcomeBanner({
  firstName,
  department,
  stageLabel,
  academicStage,
  initialRole,
  candidateSkills = [],
}: StudentWelcomeBannerProps) {
  const [selectedRole, setSelectedRole] = useState<string | null>(initialRole ?? null);
  const [roleAnalysis, setRoleAnalysis] = useState<RoleAnalysisResult | null>(() => {
    if (initialRole) {
      return analyzeRoleRequirements({
        candidateSkills,
        department,
        selectedJobRole: initialRole,
        academicStage,
      });
    }
    return null;
  });

  function handleRoleChange(newRole: string, analysis?: RoleAnalysisResult | null) {
    setSelectedRole(newRole);
    if (analysis) {
      setRoleAnalysis(analysis);
    } else {
      setRoleAnalysis(
        analyzeRoleRequirements({
          candidateSkills,
          department,
          selectedJobRole: newRole,
          academicStage,
        })
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Student Welcome Header with Badges & Dynamic Job Role Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
              Welcome back, {firstName}
            </h1>
            {department ? (
              <Badge tone="primary" className="text-xs">
                Dept: {department}
              </Badge>
            ) : null}
            {stageLabel && stageLabel !== "Academic Stage Unknown" ? (
              <Badge tone="accent" className="text-xs font-semibold">
                {stageLabel}
              </Badge>
            ) : null}

            {/* Dynamic Job Role Selector */}
            <JobRoleSelector
              department={department}
              academicStage={academicStage}
              initialRole={selectedRole}
              candidateSkills={candidateSkills}
              onRoleChange={handleRoleChange}
            />
          </div>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Your personalized student guidance hub, scored transparently on skills and projects only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/candidate/career">
            <Button variant="gradient">
              <Compass className="h-4 w-4" /> Open Full Roadmap
            </Button>
          </Link>
          <Link href="/candidate/resumes">
            <Button variant="outline">
              <FileText className="h-4 w-4" /> Upload Resume
            </Button>
          </Link>
        </div>
      </div>

      {/* Role-Specific Fit & Guidance Card */}
      {selectedRole && (
        <RoleAnalysisCard
          analysis={roleAnalysis}
          selectedRole={selectedRole}
        />
      )}
    </div>
  );
}
