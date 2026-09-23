"use client";

import { useState } from "react";
import { CheckCircle2, AlertTriangle, Briefcase, Sparkles, X, Target, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/feedback";
import { apiClient } from "@/lib/api-client";
import { toast } from "sonner";
import type { ResumeBuilderInput } from "../types";
import type { JobOptimizationResult } from "@/services/resume/resume-builder.service";

interface JobOption {
  id: string;
  title: string;
  companyName?: string;
}

interface JobOptimizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  resumeData: ResumeBuilderInput;
  platformJobs?: JobOption[];
}

export function JobOptimizationModal({
  isOpen,
  onClose,
  resumeData,
  platformJobs = [],
}: JobOptimizationModalProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(platformJobs[0]?.id || "");
  const [customTitle, setCustomTitle] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [mode, setMode] = useState<"select" | "custom">(platformJobs.length > 0 ? "select" : "custom");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<JobOptimizationResult | null>(null);

  if (!isOpen) return null;

  async function handleAnalyze() {
    setLoading(true);
    try {
      const payload = {
        resumeData,
        jobId: mode === "select" && selectedJobId ? selectedJobId : undefined,
        customTitle: mode === "custom" ? customTitle || "Target Role" : undefined,
        customDescription: mode === "custom" ? customDescription : undefined,
      };

      const res = await apiClient.post<JobOptimizationResult>("/api/resumes/builder/optimize-job", payload);
      setResult(res);
      toast.success("Job match analysis complete!");
    } catch (err) {
      toast.error("Analysis failed. Please ensure job details are provided.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-teal-500/10 text-teal-500">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">Job Description Optimization</h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Compare your resume against a target role for honest skill gaps
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Input selection */}
        {!result && (
          <div className="space-y-4">
            {platformJobs.length > 0 && (
              <div className="flex gap-2 p-1 bg-[var(--surface-muted)] rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setMode("select")}
                  className={`flex-1 py-1.5 rounded-lg font-medium transition ${
                    mode === "select" ? "bg-[var(--surface)] shadow-sm text-[var(--foreground)]" : "text-[var(--muted-foreground)]"
                  }`}
                >
                  Choose Active Platform Job
                </button>
                <button
                  type="button"
                  onClick={() => setMode("custom")}
                  className={`flex-1 py-1.5 rounded-lg font-medium transition ${
                    mode === "custom" ? "bg-[var(--surface)] shadow-sm text-[var(--foreground)]" : "text-[var(--muted-foreground)]"
                  }`}
                >
                  Paste External Job Description
                </button>
              </div>
            )}

            {mode === "select" && platformJobs.length > 0 ? (
              <div className="space-y-1.5">
                <Label>Select Job</Label>
                <Select value={selectedJobId} onChange={(e) => setSelectedJobId(e.target.value)}>
                  {platformJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} {j.companyName ? `(${j.companyName})` : ""}
                    </option>
                  ))}
                </Select>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label>Target Job Title</Label>
                  <Input
                    placeholder="e.g. Full Stack Developer, DevOps Engineer..."
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Job Description or Required Skills</Label>
                  <Textarea
                    placeholder="Paste the requirements, responsibilities, or skills mentioned in the job post..."
                    value={customDescription}
                    onChange={(e) => setCustomDescription(e.target.value)}
                    className="min-h-[140px]"
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted-foreground)]">
              💡 <strong>Deterministic Analysis:</strong> We extract real technical requirements and compare them to your
              resume. We never auto-inject false skills or claim false ATS guarantees.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="gradient" size="sm" loading={loading} onClick={handleAnalyze}>
                Run Match Analysis
              </Button>
            </div>
          </div>
        )}

        {/* Results view */}
        {result && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 flex items-center justify-between">
              <div>
                <span className="text-xs text-[var(--muted-foreground)]">Target Job</span>
                <h4 className="text-base font-bold text-[var(--foreground)]">{result.jobTitle}</h4>
              </div>
              <div className="text-right">
                <span className="text-xs text-[var(--muted-foreground)]">Resume Match</span>
                <div className="text-2xl font-black text-indigo-500 tabular-nums">{result.matchScore}%</div>
              </div>
            </div>

            <div>
              <Progress value={result.matchScore} tone="var(--primary)" />
            </div>

            {/* Matched skills */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Matched Skills ({result.matchedSkills.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {result.matchedSkills.length > 0 ? (
                  result.matchedSkills.map((s, idx) => (
                    <Badge key={idx} tone="success">
                      {s}
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)] italic">No direct overlap detected yet.</p>
                )}
              </div>
            </div>

            {/* Missing skills */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-amber-600 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" /> Missing / Weak Areas ({result.missingSkills.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {result.missingSkills.length > 0 ? (
                  result.missingSkills.map((s, idx) => (
                    <Badge key={idx} tone="warning">
                      {s}
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)] italic">All core skills matched!</p>
                )}
              </div>
            </div>

            {/* Suggestions */}
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <span className="text-xs font-semibold text-[var(--foreground)]">Suggested Improvements:</span>
              <ul className="list-disc list-outside ml-4 space-y-1 text-xs text-[var(--muted-foreground)]">
                {result.suggestions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
              <p className="text-[11px] text-slate-500 italic mt-2 border-t border-[var(--border)] pt-1.5">
                * Note: Only add missing technologies if you genuinely know or have worked with them.
              </p>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-[var(--border)]">
              <Button variant="ghost" size="sm" onClick={() => setResult(null)}>
                ← Analyze Another Job
              </Button>
              <Button variant="outline" size="sm" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
