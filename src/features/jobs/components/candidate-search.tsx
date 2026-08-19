"use client";

import { Search, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";

export interface RankedCandidateView {
  candidateId: string;
  displayName: string;
  anonymousId: string;
  title: string | null;
  fairhireScore: number;
  atsScore: number;
  skillMatch: number;
  experienceYears: number;
  matchedSkills: string[];
  missingSkills: string[];
  recommendation: string;
  applicationId?: string;
  applicationStatus?: string;
  explanation: string;
}

export function CandidateSearch({ initial, jobs }: { initial: RankedCandidateView[]; jobs: { id: string; title: string }[] }) {
  const [candidates, setCandidates] = useState(initial);
  const [search, setSearch] = useState("");
  const [jobId, setJobId] = useState("");
  const [minScore, setMinScore] = useState("0");
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function runSearch() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (jobId) params.set("jobId", jobId);
      if (minScore && minScore !== "0") params.set("minScore", minScore);
      const result = await apiClient.get<RankedCandidateView[]>(`/api/hr/candidates?${params.toString()}`);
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
      toast.success(action === "shortlist" ? "Candidate shortlisted" : "Candidate rejected");
      await runSearch();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Action failed");
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-5">
          <Input placeholder="Search by skill, e.g. react postgresql" value={search} onChange={(event) => setSearch(event.target.value)} className="max-w-xs" />
          <Select value={jobId} onChange={(event) => setJobId(event.target.value)} className="max-w-xs">
            <option value="">Rank against all roles</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>{job.title}</option>
            ))}
          </Select>
          <Select value={minScore} onChange={(event) => setMinScore(event.target.value)} className="max-w-[180px]">
            <option value="0">Any score</option>
            <option value="50">50+ FairHire</option>
            <option value="70">70+ FairHire</option>
            <option value="85">85+ FairHire</option>
          </Select>
          <Button loading={loading} onClick={runSearch}><Search className="h-4 w-4" /> Search</Button>
        </CardContent>
      </Card>

      {candidates.length === 0 ? (
        <EmptyState title="No candidates match" description="Broaden your filters, or wait for more candidates to complete an analysis." />
      ) : (
        <div className="space-y-3">
          {candidates.map((candidate) => (
            <Card key={candidate.candidateId}>
              <CardContent className="pt-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{candidate.displayName}</p>
                      {candidate.displayName === candidate.anonymousId ? <Badge>anonymous until shortlisted</Badge> : null}
                      <Badge tone={recommendationTone(candidate.recommendation)}>{candidate.recommendation}</Badge>
                      {candidate.applicationStatus ? <Badge tone="primary">{candidate.applicationStatus.replace("_", " ").toLowerCase()}</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {candidate.title ?? "Role not stated"} · {candidate.experienceYears} yrs evidenced
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]"><span>FairHire</span><span>{candidate.fairhireScore}</span></div>
                        <Progress value={candidate.fairhireScore} />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]"><span>Skill match</span><span>{candidate.skillMatch}%</span></div>
                        <Progress value={candidate.skillMatch} tone="var(--accent)" />
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {candidate.matchedSkills.slice(0, 8).map((skill, sIdx) => <Badge key={`cand-${candidate.candidateId}-m-${skill}-${sIdx}`} tone="success">{skill}</Badge>)}
                      {candidate.missingSkills.slice(0, 5).map((skill, sIdx) => <Badge key={`cand-${candidate.candidateId}-ms-${skill}-${sIdx}`} tone="warning">missing: {skill}</Badge>)}
                    </div>
                    {expanded === candidate.candidateId ? (
                      <p className="mt-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm text-[var(--muted-foreground)]">{candidate.explanation}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button variant="outline" size="sm" onClick={() => setExpanded(expanded === candidate.candidateId ? null : candidate.candidateId)}>
                      {expanded === candidate.candidateId ? "Hide reasoning" : "Why ranked"}
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => act(candidate.applicationId, "shortlist")}>
                      <UserCheck className="h-4 w-4" /> Shortlist
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => act(candidate.applicationId, "reject")}>
                      <UserX className="h-4 w-4" /> Reject
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
