"use client";

import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GraduationCap,
  Scale,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, ScoreRing } from "@/components/ui/feedback";
import type { RankedCandidate } from "@/services/job/job.service";

interface CandidateComparisonModalProps {
  candidates: RankedCandidate[];
  onClose: () => void;
  onSelectCandidate?: (candidate: RankedCandidate) => void;
  onShortlist: (applicationId?: string) => void;
  onReject: (applicationId?: string) => void;
}

export function CandidateComparisonModal({
  candidates,
  onClose,
  onSelectCandidate,
  onShortlist,
  onReject,
}: CandidateComparisonModalProps) {
  if (candidates.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="flex max-h-[92vh] w-full max-w-7xl flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4 bg-[var(--surface-muted)]">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-[var(--primary)]" />
              <h2 className="text-lg font-bold">Candidate Merit Comparison</h2>
              <Badge tone="accent">Side-by-Side ({candidates.length} Profiles)</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              Objective skill & proof-of-work metrics. FairHire AI does not pick a forced winner — human review decides.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Blind Governance Notice */}
        <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--primary)_8%,var(--surface))] px-6 py-2.5 text-xs text-[var(--primary)]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Blind Governance Active:</strong> Identity attributes (name, gender, age, address, photo) are masked across all candidates. Ranking is based strictly on merit signals.
          </span>
        </div>

        {/* Scrollable Comparison Content */}
        <div className="flex-1 overflow-x-auto overflow-y-auto p-6">
          <div
            className="grid gap-4"
            style={{
              gridTemplateColumns: `repeat(${candidates.length}, minmax(280px, 1fr))`,
            }}
          >
            {candidates.map((c) => {
              const b = c.scoreBreakdown100 || {};
              const ml = c.mlAssessment || {};
              const structured = c.structuredData || {};

              return (
                <div key={c.candidateId} className="flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
                  {/* Candidate Header */}
                  <div className="border-b border-[var(--border)] pb-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[var(--primary)]">
                        {c.anonymousId || c.displayName}
                      </span>
                      <Badge tone={recommendationTone(c.recommendation)}>{c.recommendation}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {c.title || "Software Engineer"} · {c.experienceYears} yrs evidenced
                    </p>
                  </div>

                  {/* Top Scores */}
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-2.5">
                      <div className="text-xl font-bold text-[var(--primary)]">{c.fairhireScore}</div>
                      <div className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">FairHire Score</div>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-2.5">
                      <div className="text-xl font-bold text-[var(--accent)]">{c.skillMatch}%</div>
                      <div className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">Skill Match</div>
                    </div>
                  </div>

                  {/* ML Confidence */}
                  {ml.score !== undefined ? (
                    <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-2.5 text-xs">
                      <div className="flex items-center justify-between text-purple-400">
                        <span className="flex items-center gap-1 font-semibold">
                          <Sparkles className="h-3.5 w-3.5" /> ML Score
                        </span>
                        <span className="font-bold">{ml.score} / 100</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                        <span>Confidence:</span>
                        <span className="font-medium text-[var(--foreground)]">
                          {Math.round((ml.confidence ?? 0.8) * 100)}%
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {/* 100-Point Breakdown */}
                  <div className="space-y-1.5 rounded-lg border border-[var(--border)] p-3 text-xs">
                    <div className="font-semibold text-[var(--foreground)] mb-1 flex items-center gap-1">
                      <Scale className="h-3 w-3 text-[var(--primary)]" /> 100-Pt Rubric
                    </div>
                    <div className="flex justify-between text-[var(--muted-foreground)]">
                      <span>Skills (25):</span>
                      <span className="font-semibold text-[var(--foreground)]">{b.skills ?? 0}/25</span>
                    </div>
                    <Progress value={((b.skills ?? 0) / 25) * 100} />

                    <div className="flex justify-between text-[var(--muted-foreground)] pt-1">
                      <span>Projects (20):</span>
                      <span className="font-semibold text-[var(--foreground)]">{b.projects ?? 0}/20</span>
                    </div>
                    <Progress value={((b.projects ?? 0) / 20) * 100} />

                    <div className="flex justify-between text-[var(--muted-foreground)] pt-1">
                      <span>Experience (15):</span>
                      <span className="font-semibold text-[var(--foreground)]">{b.experience ?? 0}/15</span>
                    </div>
                    <Progress value={((b.experience ?? 0) / 15) * 100} />

                    <div className="flex justify-between text-[var(--muted-foreground)] pt-1">
                      <span>Education (10):</span>
                      <span className="font-semibold text-[var(--foreground)]">{b.education ?? 0}/10</span>
                    </div>
                    <Progress value={((b.education ?? 0) / 10) * 100} />

                    <div className="flex justify-between text-[var(--muted-foreground)] pt-1">
                      <span>Certifications (10):</span>
                      <span className="font-semibold text-[var(--foreground)]">{b.certifications ?? 0}/10</span>
                    </div>
                    <Progress value={((b.certifications ?? 0) / 10) * 100} />
                  </div>

                  {/* Skills Section */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1">
                      <Code2 className="h-3 w-3 text-emerald-400" /> Matched Skills ({c.matchedSkills.length})
                    </div>
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                      {c.matchedSkills.length > 0 ? (
                        c.matchedSkills.map((s, idx) => (
                          <Badge key={`m-${c.candidateId}-${idx}`} tone="success">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-[11px] text-[var(--muted-foreground)]">None matched</span>
                      )}
                    </div>

                    <div className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1 pt-1">
                      <AlertTriangle className="h-3 w-3 text-amber-400" /> Missing Skills ({c.missingSkills.length})
                    </div>
                    <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                      {c.missingSkills.length > 0 ? (
                        c.missingSkills.map((s, idx) => (
                          <Badge key={`ms-${c.candidateId}-${idx}`} tone="warning">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-[11px] text-emerald-400">All required skills met</span>
                      )}
                    </div>
                  </div>

                  {/* GitHub Proof-of-Work */}
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-2.5 text-xs">
                    <div className="font-semibold flex items-center gap-1.5 mb-1.5">
                      <FolderGit2 className="h-3.5 w-3.5 text-[var(--primary)]" />
                      GitHub Proof-of-Work
                    </div>
                    {c.githubData || c.githubScore ? (
                      <div className="space-y-1 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-[var(--muted-foreground)]">Score:</span>
                          <span className="font-bold text-[var(--foreground)]">{c.githubScore ?? 0} / 100</span>
                        </div>
                        {c.githubData?.topLanguages ? (
                          <div className="flex justify-between">
                            <span className="text-[var(--muted-foreground)]">Top Stack:</span>
                            <span className="font-medium text-[var(--foreground)]">
                              {c.githubData.topLanguages.slice(0, 3).join(", ")}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--muted-foreground)]">No profile connected</p>
                    )}
                  </div>

                  {/* Evidence / Strengths & Gaps */}
                  {b.reasons && b.reasons.length > 0 ? (
                    <div className="space-y-1 text-[11px] max-h-32 overflow-y-auto rounded-lg border border-[var(--border)] p-2.5">
                      <div className="font-semibold text-[var(--foreground)] mb-1">Signal Evidence:</div>
                      {b.reasons.slice(0, 4).map((r: string, rIdx: number) => (
                        <div
                          key={`reason-${c.candidateId}-${rIdx}`}
                          className={r.startsWith("✓") ? "text-emerald-400" : "text-amber-400"}
                        >
                          {r}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Actions for this Candidate */}
                  <div className="mt-auto space-y-2 pt-3 border-t border-[var(--border)]">
                    {onSelectCandidate ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => onSelectCandidate(c)}
                      >
                        View Full Analysis
                      </Button>
                    ) : null}
                    <div className="flex gap-1.5">
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() => onShortlist(c.applicationId)}
                      >
                        <UserCheck className="h-3.5 w-3.5" /> Shortlist
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        onClick={() => onReject(c.applicationId)}
                      >
                        <UserX className="h-3.5 w-3.5" /> Decline
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--border)] px-6 py-3 bg-[var(--surface-muted)] text-xs text-[var(--muted-foreground)]">
          <span>
            Human-in-the-Loop: Review all candidate proof signals before making interviews or offer decisions.
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close Comparison
          </Button>
        </div>
      </div>
    </div>
  );
}
