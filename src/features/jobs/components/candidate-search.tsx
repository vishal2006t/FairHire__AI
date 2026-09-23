"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  UserX,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import type { RankedCandidate } from "@/services/job/job.service";
import { CandidateAnalysisModal } from "./candidate-analysis-modal";
import { CandidateComparisonModal } from "./candidate-comparison-modal";

export function CandidateSearch({
  initial,
  jobs,
}: {
  initial: RankedCandidate[];
  jobs: { id: string; title: string }[];
}) {
  const [candidates, setCandidates] = useState<RankedCandidate[]>(initial);
  const [search, setSearch] = useState("");
  const [jobId, setJobId] = useState("");
  const [minScore, setMinScore] = useState("0");
  const [loading, setLoading] = useState(false);
  const [expandedReason, setExpandedReason] = useState<string | null>(null);

  // Modals state
  const [analyzingCandidate, setAnalyzingCandidate] = useState<RankedCandidate | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);

  // Compute summary metrics
  const totalCount = candidates.length;
  const avgScore =
    totalCount > 0
      ? Math.round(candidates.reduce((sum, c) => sum + (c.fairhireScore || 0), 0) / totalCount)
      : 0;
  const highMatches = candidates.filter((c) => (c.fairhireScore || 0) >= 70).length;

  async function runSearch() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (jobId) params.set("jobId", jobId);
      if (minScore && minScore !== "0") params.set("minScore", minScore);
      const result = await apiClient.get<RankedCandidate[]>(`/api/hr/candidates?${params.toString()}`);
      setCandidates(result);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  async function act(applicationId: string | undefined, action: "shortlist" | "reject") {
    if (!applicationId) {
      toast.error("This candidate has not applied to the selected role yet.");
      return;
    }
    try {
      await apiClient.post(`/api/hr/${action}`, { applicationId });
      toast.success(action === "shortlist" ? "Candidate shortlisted" : "Candidate declined");
      await runSearch();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action failed");
    }
  }

  function toggleCandidateSelection(candidateId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(candidateId)) {
        next.delete(candidateId);
      } else {
        if (next.size >= 4) {
          toast.error("You can select at most 4 candidates for side-by-side comparison.");
          return prev;
        }
        next.add(candidateId);
      }
      return next;
    });
  }

  const selectedCandidatesList = candidates.filter((c) => selectedIds.has(c.candidateId));

  return (
    <div className="space-y-6">
      {/* KPI Highlights */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
            Total Candidates
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--foreground)]">{totalCount}</p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Across active merit pipelines</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
            Avg Merit Score
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--primary)]">{avgScore} / 100</p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">100-pt rubric calibration</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
            Strong Matches (70+)
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-400">{highMatches}</p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Ready for HR interview review</p>
        </div>
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400 flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" /> Blind Screening
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-emerald-400">100% Active</p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Zero demographic fields used</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-5">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
              Search by Skills or Keywords
            </label>
            <Input
              placeholder="e.g. React, Python, PostgreSQL, AWS"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-64">
            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
              Filter by Role
            </label>
            <Select value={jobId} onChange={(e) => setJobId(e.target.value)}>
              <option value="">Rank across all roles</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <label className="block text-xs font-medium text-[var(--muted-foreground)] mb-1">
              Min FairHire Score
            </label>
            <Select value={minScore} onChange={(e) => setMinScore(e.target.value)}>
              <option value="0">Any Score</option>
              <option value="50">50+ FairHire</option>
              <option value="70">70+ FairHire</option>
              <option value="85">85+ FairHire</option>
            </Select>
          </div>

          <Button loading={loading} onClick={runSearch} variant="primary">
            <Search className="h-4 w-4" /> Filter Candidates
          </Button>
        </CardContent>
      </Card>

      {/* Candidate List */}
      {candidates.length === 0 ? (
        <EmptyState
          title="No candidates match your criteria"
          description="Try broadening your skill keywords or selecting 'Rank across all roles'."
        />
      ) : (
        <div className="space-y-4">
          {candidates.map((candidate) => {
            const isSelected = selectedIds.has(candidate.candidateId);
            const ml = candidate.mlAssessment;

            return (
              <Card
                key={candidate.candidateId}
                className={`transition-all duration-200 ${
                  isSelected ? "border-[var(--primary)] bg-[color-mix(in_oklab,var(--primary)_3%,var(--surface))]" : ""
                }`}
              >
                <CardContent className="pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    {/* Left Checkbox & Identity Column */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {/* Checkbox for side-by-side comparison */}
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCandidateSelection(candidate.candidateId)}
                        title="Select candidate for side-by-side comparison (up to 4)"
                        className="mt-1 h-4 w-4 rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)] cursor-pointer"
                      />

                      <div className="min-w-0 flex-1 space-y-2">
                        {/* Title & Anonymized Handle */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-base font-bold text-[var(--foreground)]">
                            {candidate.anonymousId || candidate.displayName}
                          </span>
                          <Badge tone="accent">Demographics Masked</Badge>
                          <Badge tone={recommendationTone(candidate.recommendation)}>
                            {candidate.recommendation}
                          </Badge>
                          {candidate.applicationStatus ? (
                            <Badge tone="primary">
                              {candidate.applicationStatus.replace("_", " ").toLowerCase()}
                            </Badge>
                          ) : null}
                          {ml && ml.score !== undefined ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 text-[11px] font-semibold text-purple-400 border border-purple-500/20">
                              <Sparkles className="h-3 w-3" /> ML: {ml.score}/100 ({Math.round(ml.confidence * 100)}%)
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs text-[var(--muted-foreground)]">
                          {candidate.title ?? "Software Engineer"} · {candidate.experienceYears} yrs evidenced · ATS: {candidate.atsScore}/100
                        </p>

                        {/* Visual Score Meters */}
                        <div className="grid gap-4 sm:grid-cols-2 pt-1 max-w-xl">
                          <div>
                            <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                              <span className="flex items-center gap-1 font-medium">
                                <Scale className="h-3 w-3 text-[var(--primary)]" /> FairHire Score
                              </span>
                              <span className="font-bold text-[var(--foreground)]">{candidate.fairhireScore} / 100</span>
                            </div>
                            <Progress value={candidate.fairhireScore} />
                          </div>
                          <div>
                            <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                              <span className="flex items-center gap-1 font-medium">
                                <Code2 className="h-3 w-3 text-[var(--accent)]" /> Role Skill Match
                              </span>
                              <span className="font-bold text-[var(--foreground)]">{candidate.skillMatch}%</span>
                            </div>
                            <Progress value={candidate.skillMatch} tone="var(--accent)" />
                          </div>
                        </div>

                        {/* Skill Badges */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {candidate.matchedSkills.slice(0, 7).map((skill, sIdx) => (
                            <Badge key={`cand-${candidate.candidateId}-m-${skill}-${sIdx}`} tone="success">
                              {skill}
                            </Badge>
                          ))}
                          {candidate.missingSkills.slice(0, 4).map((skill, sIdx) => (
                            <Badge key={`cand-${candidate.candidateId}-ms-${skill}-${sIdx}`} tone="warning">
                              missing: {skill}
                            </Badge>
                          ))}
                          {candidate.matchedSkills.length > 7 ? (
                            <span className="text-[11px] text-[var(--muted-foreground)] self-center">
                              +{candidate.matchedSkills.length - 7} more
                            </span>
                          ) : null}
                        </div>

                        {/* Collapsible Why Ranked Evidence */}
                        {expandedReason === candidate.candidateId ? (
                          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs space-y-1.5 animate-in fade-in duration-150">
                            <p className="font-semibold text-[var(--foreground)]">Merit Evaluation Reasoning:</p>
                            <p className="text-[var(--muted-foreground)] leading-relaxed">{candidate.explanation}</p>
                            {candidate.scoreBreakdown100?.reasons && (
                              <div className="mt-2 space-y-1 pt-2 border-t border-[var(--border)]">
                                {candidate.scoreBreakdown100.reasons.slice(0, 3).map((r: string, rIdx: number) => (
                                  <div
                                    key={`r-${candidate.candidateId}-${rIdx}`}
                                    className={r.startsWith("✓") ? "text-emerald-400" : "text-amber-400"}
                                  >
                                    {r}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Right Actions Column */}
                    <div className="flex sm:flex-col items-center sm:items-stretch gap-2 shrink-0">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setAnalyzingCandidate(candidate)}
                        className="w-full text-xs font-semibold"
                      >
                        <FileText className="h-3.5 w-3.5" /> View Analysis
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setExpandedReason(
                            expandedReason === candidate.candidateId ? null : candidate.candidateId
                          )
                        }
                        className="w-full text-xs"
                      >
                        {expandedReason === candidate.candidateId ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" /> Hide Reasoning
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" /> Why Ranked
                          </>
                        )}
                      </Button>

                      <div className="flex gap-1.5 w-full">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 text-xs text-emerald-400 hover:text-emerald-300"
                          onClick={() => act(candidate.applicationId, "shortlist")}
                        >
                          <UserCheck className="h-3.5 w-3.5" /> Shortlist
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="flex-1 text-xs text-[var(--muted-foreground)] hover:text-rose-400"
                          onClick={() => act(candidate.applicationId, "reject")}
                        >
                          <UserX className="h-3.5 w-3.5" /> Decline
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Comparison Action Bar */}
      {selectedIds.size >= 1 && (
        <div className="sticky bottom-4 z-40 flex items-center justify-between rounded-xl border border-[var(--primary)] bg-[var(--surface)]/95 px-5 py-3 shadow-xl backdrop-blur-md animate-in slide-in-from-bottom-4">
          <div className="flex items-center gap-3 text-xs">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--primary)] font-bold text-white text-[11px]">
              {selectedIds.size}
            </span>
            <span className="font-semibold text-[var(--foreground)]">
              Candidate{selectedIds.size > 1 ? "s" : ""} selected for merit comparison (Max 4)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs"
            >
              Clear
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={selectedIds.size < 2}
              onClick={() => setIsComparisonOpen(true)}
              className="text-xs font-semibold"
            >
              <Scale className="h-3.5 w-3.5" /> Compare ({selectedIds.size}) Side-by-Side
            </Button>
          </div>
        </div>
      )}

      {/* Candidate Analysis Modal */}
      {analyzingCandidate && (
        <CandidateAnalysisModal
          candidate={analyzingCandidate}
          onClose={() => setAnalyzingCandidate(null)}
          onShortlist={async (appId) => {
            await act(appId || analyzingCandidate.applicationId, "shortlist");
            setAnalyzingCandidate(null);
          }}
          onReject={async (appId) => {
            await act(appId || analyzingCandidate.applicationId, "reject");
            setAnalyzingCandidate(null);
          }}
        />
      )}

      {/* Candidate Comparison Modal */}
      {isComparisonOpen && (
        <CandidateComparisonModal
          candidates={selectedCandidatesList}
          onClose={() => setIsComparisonOpen(false)}
          onSelectCandidate={(c) => {
            setIsComparisonOpen(false);
            setAnalyzingCandidate(c);
          }}
          onShortlist={async (appId) => {
            await act(appId, "shortlist");
          }}
          onReject={async (appId) => {
            await act(appId, "reject");
          }}
        />
      )}
    </div>
  );
}
