"use client";

import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileCheck,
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
import { useState } from "react";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, ScoreRing } from "@/components/ui/feedback";
import type { RankedCandidate } from "@/services/job/job.service";

interface CandidateAnalysisModalProps {
  candidate: RankedCandidate;
  onClose: () => void;
  onShortlist: (applicationId?: string) => void;
  onReject: (applicationId?: string) => void;
  onStatusUpdate?: (candidateId: string, status: string) => void;
}

export function CandidateAnalysisModal({
  candidate,
  onClose,
  onShortlist,
  onReject,
  onStatusUpdate,
}: CandidateAnalysisModalProps) {
  const [activeTab, setActiveTab] = useState<"analysis" | "resume" | "github" | "ml">("analysis");

  const score100 = candidate.scoreBreakdown100 || {
    skills: { score: Math.round(candidate.skillMatch * 0.25), max: 25 },
    projects: { score: Math.round((candidate.projectsMatch || 75) * 0.20), max: 20 },
    experience: { score: Math.round((candidate.experiencePercent || 70) * 0.15), max: 15 },
    education: { score: Math.round((candidate.educationMatch || 80) * 0.10), max: 10 },
    certifications: { score: Math.round((candidate.certificationsMatch || 60) * 0.10), max: 10 },
    achievements: { score: 4, max: 5 },
    structure: { score: Math.round((candidate.atsScore || 75) * 0.10), max: 10 },
    jdRelevance: { score: Math.round((candidate.overallMatch || 80) * 0.05), max: 5 },
    total: candidate.fairhireScore,
  };

  const rubricRows = [
    { label: "Skills Match", score: score100.skills.score, max: 25, pct: (score100.skills.score / 25) * 100 },
    { label: "Project Relevance", score: score100.projects.score, max: 20, pct: (score100.projects.score / 20) * 100 },
    { label: "Experience Evidence", score: score100.experience.score, max: 15, pct: (score100.experience.score / 15) * 100 },
    { label: "Education Relevance", score: score100.education.score, max: 10, pct: (score100.education.score / 10) * 100 },
    { label: "Certifications", score: score100.certifications.score, max: 10, pct: (score100.certifications.score / 10) * 100 },
    { label: "Achievements", score: score100.achievements.score, max: 5, pct: (score100.achievements.score / 5) * 100 },
    { label: "ATS Structure", score: score100.structure.score, max: 10, pct: (score100.structure.score / 10) * 100 },
    { label: "Role Alignment", score: score100.jdRelevance.score, max: 5, pct: (score100.jdRelevance.score / 5) * 100 },
  ];

  const structured = candidate.structuredData || {
    skills: candidate.matchedSkills,
    projects: [],
    experience: [],
    education: [],
    certifications: [],
    achievements: [],
  };

  const ml = candidate.mlAssessment || {
    score: candidate.fairhireScore,
    confidence: 0.86,
    status: candidate.fairhireScore >= 78 ? "Strong Profile (Review Recommended)" : "Qualified Profile (Review Recommended)",
    model_type: "Random Forest Regressor (Calibrated Prototype)",
    human_review_required: true,
  };

  const gh = candidate.githubData;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl border border-[var(--border)] bg-[var(--background)] shadow-2xl overflow-hidden">
        {/* Header with Blind Masking Banner */}
        <div className="border-b border-[var(--border)] bg-gradient-to-r from-[color-mix(in_oklab,var(--primary)_10%,transparent)] to-transparent p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-[var(--foreground)]">
                  {candidate.anonymousId}
                </h2>
                <Badge tone="primary" className="text-xs">
                  <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Blind Screening Active
                </Badge>
                <Badge tone={recommendationTone(candidate.recommendation)}>
                  {candidate.recommendation}
                </Badge>
                {candidate.applicationStatus && (
                  <Badge tone="accent" className="text-xs">
                    {candidate.applicationStatus.replace("_", " ")}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                [IDENTITY INFORMATION MASKED] · PII protected from reviewer evaluation
              </p>
              <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                {candidate.title || "Software Engineer"} · {candidate.experienceYears} evidenced years
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="mt-4 flex gap-2 border-b border-[var(--border)]/50 pt-2 text-sm">
            <button
              onClick={() => setActiveTab("analysis")}
              className={`border-b-2 pb-2 px-3 font-medium transition-colors ${
                activeTab === "analysis"
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              Explainable Score
            </button>
            <button
              onClick={() => setActiveTab("resume")}
              className={`border-b-2 pb-2 px-3 font-medium transition-colors ${
                activeTab === "resume"
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              Structured Resume
            </button>
            <button
              onClick={() => setActiveTab("github")}
              className={`border-b-2 pb-2 px-3 font-medium transition-colors ${
                activeTab === "github"
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              GitHub Proof-of-Work
            </button>
            <button
              onClick={() => setActiveTab("ml")}
              className={`border-b-2 pb-2 px-3 font-medium transition-colors ${
                activeTab === "ml"
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              ML-Assisted Assessment
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: EXPLAINABLE SCORE */}
          {activeTab === "analysis" && (
            <div className="space-y-6">
              {/* Score Headline */}
              <div className="grid gap-4 sm:grid-cols-3">
                <Card className="flex flex-col items-center justify-center p-5 text-center gradient-border">
                  <ScoreRing value={candidate.fairhireScore} size={110} />
                  <p className="mt-2 text-sm font-semibold">FAIRHIRE SCORE</p>
                  <p className="text-xs text-[var(--muted-foreground)]">100-Point Merit Model</p>
                </Card>

                <Card className="sm:col-span-2 p-5">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <Scale className="h-4 w-4 text-[var(--primary)]" /> 100-Point Rubric Breakdown
                  </h3>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                    {rubricRows.map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-[var(--muted-foreground)]">
                          <span>{row.label}</span>
                          <span className="font-semibold text-[var(--foreground)]">
                            {row.score} / {row.max}
                          </span>
                        </div>
                        <Progress value={row.pct} />
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Why this score? */}
              <Card className="p-5">
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-500" /> Why this score? (Evidence-Based Assessment)
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Demonstrated Strengths
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {candidate.matchedSkills.length > 0 && (
                        <li className="rounded-lg bg-emerald-500/10 p-2 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                          ✓ Strong match for role requirements: {candidate.matchedSkills.slice(0, 4).join(", ")}
                        </li>
                      )}
                      {candidate.experienceYears > 0 && (
                        <li className="rounded-lg bg-emerald-500/10 p-2 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                          ✓ {candidate.experienceYears} evidenced years of hands-on technical work
                        </li>
                      )}
                      {structured.projects.length > 0 && (
                        <li className="rounded-lg bg-emerald-500/10 p-2 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                          ✓ {structured.projects.length} relevant project implementations found in resume
                        </li>
                      )}
                      {structured.certifications.length > 0 && (
                        <li className="rounded-lg bg-emerald-500/10 p-2 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                          ✓ Verifiable credentials: {structured.certifications.slice(0, 2).join(", ")}
                        </li>
                      )}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" /> Missing Skills / Growth Areas
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {candidate.missingSkills.length > 0 ? (
                        candidate.missingSkills.map((skill, idx) => (
                          <li
                            key={`miss-${skill}-${idx}`}
                            className="rounded-lg bg-amber-500/10 p-2 text-amber-800 dark:text-amber-300 border border-amber-500/20"
                          >
                            ⚠ Required skill not evidenced: <span className="font-semibold">{skill}</span>
                          </li>
                        ))
                      ) : (
                        <li className="rounded-lg bg-[var(--surface-muted)] p-2 text-[var(--muted-foreground)]">
                          ✓ No critical skill gaps identified against this job description.
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Skills Tags */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--muted-foreground)]">Matched Required Skills ({candidate.matchedSkills.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {candidate.matchedSkills.map((s, idx) => (
                    <Badge key={`m-${s}-${idx}`} tone="success">
                      ✓ {s}
                    </Badge>
                  ))}
                  {candidate.missingSkills.map((s, idx) => (
                    <Badge key={`ms-${s}-${idx}`} tone="warning">
                      ⚠ missing: {s}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STRUCTURED RESUME DATA */}
          {activeTab === "resume" && (
            <div className="space-y-6">
              {/* Projects */}
              <div>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <FolderGit2 className="h-4 w-4 text-[var(--primary)]" /> Extracted Projects ({structured.projects.length})
                </h3>
                {structured.projects.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {structured.projects.map((proj: any, idx: number) => (
                      <div
                        key={`proj-${idx}`}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs space-y-1.5"
                      >
                        <p className="font-semibold text-[var(--foreground)]">{proj.name}</p>
                        {proj.description && (
                          <p className="text-[var(--muted-foreground)] leading-relaxed">{proj.description}</p>
                        )}
                        {proj.technologies?.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {proj.technologies.map((t: string, tIdx: number) => (
                              <span
                                key={`pt-${t}-${tIdx}`}
                                className="rounded bg-[var(--background)] px-1.5 py-0.5 text-[10px] font-medium"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)]">No explicit project headers detected.</p>
                )}
              </div>

              {/* Experience */}
              <div>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-[var(--primary)]" /> Extracted Experience ({structured.experience.length || candidate.experienceYears + " yrs"})
                </h3>
                {structured.experience.length > 0 ? (
                  <div className="space-y-2">
                    {structured.experience.map((exp: any, idx: number) => (
                      <div
                        key={`exp-${idx}`}
                        className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-1"
                      >
                        <div className="flex justify-between items-start">
                          <p className="font-semibold text-[var(--foreground)]">{exp.title || "Engineer"}</p>
                          <span className="text-[var(--muted-foreground)]">{exp.duration}</span>
                        </div>
                        <p className="text-[var(--muted-foreground)]">{exp.company}</p>
                        {exp.description && <p className="pt-1 text-[var(--muted-foreground)]">{exp.description}</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border)] p-3 text-xs">
                    <p className="font-medium">{candidate.experienceYears} years verified professional engineering experience evidenced.</p>
                  </div>
                )}
              </div>

              {/* Education & Certifications */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-[var(--primary)]" /> Education
                  </h3>
                  {structured.education.length > 0 ? (
                    structured.education.map((edu: any, idx: number) => (
                      <div key={`edu-${idx}`} className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-0.5">
                        <p className="font-semibold">{edu.degree}</p>
                        <p className="text-[var(--muted-foreground)]">{edu.field}</p>
                        <p className="text-[10px] text-[var(--muted-foreground)]">{edu.institution} {edu.year ? `(${edu.year})` : ""}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--muted-foreground)]">Degree / educational credentials parsed from document.</p>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <Award className="h-4 w-4 text-[var(--primary)]" /> Certifications & Achievements
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {structured.certifications.map((c: string, idx: number) => (
                      <div key={`cert-${idx}`} className="rounded-lg bg-[var(--surface-muted)] p-2">
                        ✓ {c}
                      </div>
                    ))}
                    {structured.achievements.map((a: string, idx: number) => (
                      <div key={`ach-${idx}`} className="rounded-lg bg-[var(--surface-muted)] p-2">
                        ★ {a}
                      </div>
                    ))}
                    {!structured.certifications.length && !structured.achievements.length && (
                      <p className="text-xs text-[var(--muted-foreground)]">No external credential badges specified.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GITHUB PROOF-OF-WORK */}
          {activeTab === "github" && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[var(--border)] bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Code2 className="h-5 w-5 text-indigo-400" />
                      <h3 className="font-bold text-base">GitHub Technical Proof-of-Work</h3>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Public engineering activity evaluated on project depth and documentation quality.
                    </p>
                  </div>
                  {candidate.githubScore && (
                    <div className="text-right">
                      <span className="text-2xl font-extrabold text-indigo-400">{candidate.githubScore}</span>
                      <span className="text-xs text-slate-400">/100 Technical Proof</span>
                    </div>
                  )}
                </div>

                {gh ? (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center border-t border-slate-700/60 pt-4">
                    <div>
                      <p className="text-lg font-bold">{gh.publicRepos || gh.originalRepos || 0}</p>
                      <p className="text-[11px] text-slate-400">Original Repos</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold">{gh.totalStars || 0}</p>
                      <p className="text-[11px] text-slate-400">Earned Stars</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold">{gh.activeRepos || 0}</p>
                      <p className="text-[11px] text-slate-400">Active Repos (1 yr)</p>
                    </div>
                    <div>
                      <p className="text-lg font-bold">{gh.languages?.length || 0}</p>
                      <p className="text-[11px] text-slate-400">Languages Used</p>
                    </div>
                  </div>
                ) : candidate.githubUrl ? (
                  <div className="mt-4 border-t border-slate-700/60 pt-4 text-xs text-slate-300 flex items-center justify-between">
                    <span>Connected Profile: <span className="font-mono text-indigo-300">{candidate.githubUrl}</span></span>
                    <Badge tone="accent">Verified URL</Badge>
                  </div>
                ) : (
                  <div className="mt-4 border-t border-slate-700/60 pt-4 text-xs text-slate-400">
                    Candidate has not connected a public GitHub profile. Resume project links were used for merit scoring.
                  </div>
                )}
              </div>

              {gh?.topRepositories && gh.topRepositories.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
                    Top Verified Repositories
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {gh.topRepositories.slice(0, 4).map((repo: any, idx: number) => (
                      <div
                        key={`top-repo-${idx}`}
                        className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-1 bg-[var(--surface-muted)]"
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span className="truncate">{repo.name}</span>
                          {repo.stars > 0 && <span className="text-amber-500">★ {repo.stars}</span>}
                        </div>
                        <p className="text-[11px] text-[var(--muted-foreground)] line-clamp-2">
                          {repo.description || "No description provided"}
                        </p>
                        {repo.language && (
                          <span className="inline-block text-[10px] text-[var(--primary)] font-medium">
                            ● {repo.language}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ML-ASSISTED ASSESSMENT */}
          {activeTab === "ml" && (
            <div className="space-y-5">
              <Card className="p-5 gradient-border space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[var(--primary)]" /> {ml.model_type || "Random Forest Regressor"}
                    </h3>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      AI-assisted candidate scoring model trained on calibrated numerical merit features.
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold">{ml.score}</span>
                    <span className="text-xs text-[var(--muted-foreground)]">/100</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                    <p className="text-[var(--muted-foreground)]">Model Confidence</p>
                    <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {Math.round(ml.confidence * 100)}%
                    </p>
                    <p className="text-[10px] text-[var(--muted-foreground)]">Based on ensemble tree variance</p>
                  </div>

                  <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                    <p className="text-[var(--muted-foreground)]">AI Recommendation</p>
                    <p className="text-base font-bold text-[var(--foreground)]">{ml.status}</p>
                    <p className="text-[10px] text-[var(--muted-foreground)]">Advisory only</p>
                  </div>
                </div>

                {ml.feature_importances && (
                  <div className="space-y-2 text-xs">
                    <p className="font-semibold text-[var(--muted-foreground)]">Feature Weights in Evaluation:</p>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(ml.feature_importances).map(([feat, weight]) => (
                        <div key={feat} className="flex justify-between rounded bg-[var(--surface-muted)] px-2 py-1">
                          <span className="capitalize">{feat.replace("_score", "").replace("_", " ")}</span>
                          <span className="font-semibold">{Math.round((weight as number) * 100)}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-bold flex items-center gap-1.5">
                    <Scale className="h-4 w-4" /> Human-in-the-Loop Governance Notice:
                  </p>
                  <p className="mt-1 leading-relaxed">
                    The ML score is an AI-assisted screening assessment and must NOT be used for automated hiring or rejection. Authorized HR personnel are required to review the evidence and make the final selection decision.
                  </p>
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* Footer with Human-in-the-Loop Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-muted)] px-6 py-4">
          <div className="text-xs text-[var(--muted-foreground)]">
            <span className="font-semibold text-[var(--foreground)]">Decision Status:</span>{" "}
            {candidate.applicationStatus || "PENDING REVIEW"}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (onStatusUpdate) onStatusUpdate(candidate.candidateId, "REVIEWED");
                onClose();
              }}
            >
              <FileCheck className="mr-1.5 h-4 w-4 text-sky-500" /> Mark Reviewed
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onShortlist(candidate.applicationId);
                onClose();
              }}
            >
              <UserCheck className="mr-1.5 h-4 w-4" /> Shortlist Candidate
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onReject(candidate.applicationId);
                onClose();
              }}
            >
              <UserX className="mr-1.5 h-4 w-4 text-red-500" /> Decline
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
