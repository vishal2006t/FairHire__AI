"use client";

import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  FileCheck2,
  FolderGit2,
  Globe,
  Layers,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, ScoreRing } from "@/components/ui/feedback";
import { Input, Label, Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import type { CourseAssignment } from "@/constants/learning-data";
import type { AssignmentEvaluationResult } from "@/services/learning/learning.service";

export interface AssignmentViewProps {
  courseId: string;
  assignment: CourseAssignment;
}

export function AssignmentView({ courseId, assignment }: AssignmentViewProps) {
  const [githubUrl, setGithubUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState<AssignmentEvaluationResult | null>(null);

  async function handleSubmit() {
    if (!githubUrl.trim()) {
      toast.error("Please enter a valid GitHub repository URL");
      return;
    }
    if (!description.trim()) {
      toast.error("Please provide a short description of your implementation");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiClient.post<{
        evaluation: AssignmentEvaluationResult;
      }>(`/api/learning/${courseId}/assignment`, {
        githubUrl,
        demoUrl: demoUrl || undefined,
        description,
      });

      setEvaluation(res.evaluation);
      toast.success(`Assignment reviewed! Score: ${res.evaluation.overallScore}/100`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Assignment Brief Card */}
      <Card className="border-[var(--border)] bg-[var(--surface)]">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge tone="primary" className="text-xs">
                  {assignment.difficulty} Assignment
                </Badge>
                <span className="text-xs text-[var(--muted-foreground)]">
                  Est. Time: {assignment.estimatedTime}
                </span>
              </div>
              <CardTitle className="text-lg">{assignment.title}</CardTitle>
            </div>

            <FileCheck2 className="h-6 w-6 text-[var(--primary)]" />
          </div>
          <CardDescription className="text-xs leading-relaxed mt-1">
            {assignment.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-1">
          {/* Requirements list */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4">
            <span className="text-xs font-semibold text-[var(--foreground)] block mb-2">
              Assignment Requirements:
            </span>
            <ul className="space-y-1.5 text-xs text-[var(--muted-foreground)]">
              {assignment.requirements.map((req, idx) => (
                <li key={`req-${idx}`} className="flex items-start gap-2">
                  <span className="text-[var(--primary)] font-bold">•</span>
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Submission Form */}
          {!evaluation ? (
            <div className="space-y-3.5 pt-2">
              <span className="text-xs font-bold text-[var(--foreground)] block">
                Submit Your Project for AI Review:
              </span>

              <div>
                <Label htmlFor="git-url" className="text-xs">
                  GitHub Repository URL <span className="text-[var(--danger)]">*</span>
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="git-url"
                    placeholder="https://github.com/username/project-repo"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    className="pl-8 text-xs font-mono"
                  />
                  <FolderGit2 className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                </div>
              </div>

              <div>
                <Label htmlFor="live-demo-url" className="text-xs">
                  Live Demo URL (Optional)
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="live-demo-url"
                    placeholder="https://my-demo-app.vercel.app"
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    className="pl-8 text-xs font-mono"
                  />
                  <Globe className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                </div>
              </div>

              <div>
                <Label htmlFor="assign-desc" className="text-xs">
                  Implementation Notes & Key Architecture <span className="text-[var(--danger)]">*</span>
                </Label>
                <Textarea
                  id="assign-desc"
                  placeholder="Explain how you handled state management, edge cases, responsive layout, and clean coding practices..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="text-xs mt-1"
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  variant="gradient"
                  loading={isSubmitting}
                  onClick={handleSubmit}
                  className="text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Submit for AI Review
                </Button>
              </div>
            </div>
          ) : (
            /* AI Assignment Review Output */
            <div className="space-y-4 rounded-xl border border-[var(--primary)]/40 bg-[color-mix(in_oklab,var(--primary)_5%,transparent)] p-5 animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <Badge tone="success" className="text-xs mb-1">
                    AI ASSIGNMENT REVIEW
                  </Badge>
                  <h4 className="text-base font-bold text-[var(--foreground)]">
                    Review for: {assignment.title}
                  </h4>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Overall Rating: <span className="font-semibold text-[var(--primary)]">{evaluation.rating}</span>
                  </p>
                </div>

                <ScoreRing value={evaluation.overallScore} label="Assignment" size={64} />
              </div>

              {/* Rubric Breakdown */}
              <div className="space-y-2 text-xs">
                <span className="font-semibold text-[var(--foreground)] block">
                  Detailed Dimension Scores:
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
                    <span>Functionality</span>
                    <span className="font-mono font-bold text-[var(--primary)]">
                      {evaluation.breakdown.functionality} / {assignment.rubric.functionality}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
                    <span>Code Quality</span>
                    <span className="font-mono font-bold text-[var(--primary)]">
                      {evaluation.breakdown.codeQuality} / {assignment.rubric.codeQuality}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
                    <span>Concepts & Architecture</span>
                    <span className="font-mono font-bold text-[var(--primary)]">
                      {evaluation.breakdown.concepts} / {assignment.rubric.concepts}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
                    <span>UI / UX & Accessibility</span>
                    <span className="font-mono font-bold text-[var(--primary)]">
                      {evaluation.breakdown.uiUx} / {assignment.rubric.uiUx}
                    </span>
                  </div>
                </div>
              </div>

              {/* Strengths & Needs Improvement */}
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-1.5">
                  <span className="font-semibold text-[var(--success)] flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Strengths:
                  </span>
                  <ul className="space-y-1 text-[var(--muted-foreground)]">
                    {evaluation.strengths.map((s, idx) => (
                      <li key={`s-${idx}`}>✓ {s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-1.5">
                  <span className="font-semibold text-[var(--warning)] flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" /> Needs Improvement:
                  </span>
                  <ul className="space-y-1 text-[var(--muted-foreground)]">
                    {evaluation.needsImprovement.map((imp, idx) => (
                      <li key={`imp-${idx}`}>⚠ {imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEvaluation(null)}
                  className="text-xs"
                >
                  Resubmit Revision
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
