"use client";

import { Check, ChevronDown, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import {
  getJobRolesForDepartment,
  type RoleAnalysisResult,
} from "@/services/job-roles/department-roles";

export interface JobRoleSelectorProps {
  department?: string | null;
  academicStage?: string | null;
  initialRole?: string | null;
  candidateSkills?: string[];
  onRoleChange?: (newRole: string, analysis?: RoleAnalysisResult | null) => void;
  className?: string;
}

export function JobRoleSelector({
  department,
  initialRole,
  onRoleChange,
  className = "",
}: JobRoleSelectorProps) {
  const [selectedRole, setSelectedRole] = useState<string | null>(initialRole ?? null);
  const [isOpen, setIsOpen] = useState(false);
  const [isOtherSelected, setIsOtherSelected] = useState(false);
  const [customRoleInput, setCustomRoleInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableRoles = getJobRolesForDepartment(department);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsOtherSelected(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  async function handleSelectRole(role: string) {
    if (role === "Other") {
      setIsOtherSelected(true);
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiClient.post<{
        targetJobRole: string;
        roleAnalysis: RoleAnalysisResult;
      }>("/api/candidate/job-role", { jobRole: role });

      setSelectedRole(role);
      setIsOpen(false);
      setIsOtherSelected(false);
      toast.success(`Target role set to ${role}`);

      if (onRoleChange) {
        onRoleChange(role, res.roleAnalysis);
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to update role");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCustomRoleSubmit() {
    const trimmed = customRoleInput.trim();
    if (!trimmed) {
      toast.error("Please enter a job role");
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiClient.post<{
        targetJobRole: string;
        roleAnalysis: RoleAnalysisResult;
      }>("/api/candidate/job-role", { jobRole: trimmed });

      setSelectedRole(trimmed);
      setIsOpen(false);
      setIsOtherSelected(false);
      setCustomRoleInput("");
      toast.success(`Target role set to ${trimmed}`);

      if (onRoleChange) {
        onRoleChange(trimmed, res.roleAnalysis);
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to update role");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      {/* Target Role Badge / Button Trigger */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          setIsOtherSelected(false);
        }}
        disabled={isSaving}
        className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--primary)]/40 bg-[color-mix(in_oklab,var(--primary)_12%,transparent)] px-2.5 py-1 text-xs font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)] hover:bg-[color-mix(in_oklab,var(--primary)_20%,transparent)] focus:outline-hidden focus:ring-2 focus:ring-[var(--primary)]/30"
      >
        <Sparkles className="h-3 w-3 text-[var(--primary)]" />
        <span>{selectedRole ? selectedRole : "Choose Your Job Role"}</span>
        <ChevronDown
          className={`h-3 w-3 text-[var(--muted-foreground)] transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl animate-in fade-in zoom-in-95">
          {!isOtherSelected ? (
            <div className="space-y-1">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] border-b border-[var(--border)]/60 mb-1">
                {department ? `${department} Job Roles` : "Select Target Role"}
              </div>

              <div className="max-h-56 overflow-y-auto space-y-0.5 custom-scrollbar pr-1">
                {availableRoles.map((role) => {
                  const isSelected = selectedRole === role;
                  const isOther = role === "Other";

                  return (
                    <button
                      key={`role-opt-${role}`}
                      type="button"
                      onClick={() => handleSelectRole(role)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        isSelected
                          ? "bg-[var(--primary)] text-white font-medium"
                          : isOther
                          ? "font-medium text-[var(--primary)] hover:bg-[var(--surface-muted)] border-t border-[var(--border)]/40 mt-1 pt-2"
                          : "text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      <span>{role}</span>
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2 p-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--foreground)]">
                <span>Enter your target job role</span>
                <button
                  type="button"
                  onClick={() => setIsOtherSelected(false)}
                  className="rounded p-0.5 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <Input
                placeholder="e.g. Business Analyst, Cloud Architect..."
                value={customRoleInput}
                onChange={(e) => setCustomRoleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCustomRoleSubmit();
                  }
                }}
                autoFocus
                className="h-8 text-xs"
              />

              <div className="flex justify-end gap-1.5 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsOtherSelected(false)}
                  className="h-7 px-2 text-xs"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="gradient"
                  size="sm"
                  loading={isSaving}
                  onClick={handleCustomRoleSubmit}
                  className="h-7 px-2.5 text-xs"
                >
                  Set Role
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
