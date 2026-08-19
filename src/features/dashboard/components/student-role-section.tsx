"use client";

import { useState } from "react";
import { JobRoleSelector } from "@/features/jobs/components/job-role-selector";
import { RoleAnalysisCard } from "@/features/jobs/components/role-analysis-card";
import {
  analyzeRoleRequirements,
  type RoleAnalysisResult,
} from "@/services/job-roles/department-roles";

export interface StudentRoleSectionProps {
  department?: string | null;
  academicStage?: string | null;
  initialRole?: string | null;
  candidateSkills?: string[];
}

export function StudentRoleHeaderBadge({
  department,
  academicStage,
  initialRole,
  candidateSkills = [],
  onRoleChange,
}: StudentRoleSectionProps & {
  onRoleChange?: (role: string, analysis?: RoleAnalysisResult | null) => void;
}) {
  return (
    <JobRoleSelector
      department={department}
      academicStage={academicStage}
      initialRole={initialRole}
      candidateSkills={candidateSkills}
      onRoleChange={onRoleChange}
    />
  );
}

export function StudentRoleSection({
  department,
  academicStage,
  initialRole,
  candidateSkills = [],
}: StudentRoleSectionProps) {
  const [selectedRole, setSelectedRole] = useState<string | null>(initialRole ?? null);
  const [analysis, setAnalysis] = useState<RoleAnalysisResult | null>(() => {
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

  function handleRoleChange(newRole: string, newAnalysis?: RoleAnalysisResult | null) {
    setSelectedRole(newRole);
    if (newAnalysis) {
      setAnalysis(newAnalysis);
    } else {
      setAnalysis(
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
    <div className="space-y-4">
      <RoleAnalysisCard
        analysis={analysis}
        selectedRole={selectedRole}
      />
    </div>
  );
}
