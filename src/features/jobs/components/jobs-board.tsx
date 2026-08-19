"use client";

import { Briefcase, MapPin, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { Input } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatRelative } from "@/lib/utils";

export interface JobCardView {
  id: string;
  title: string;
  description: string;
  requiredSkills: string[];
  experienceRequired: number;
  workMode: string;
  employmentType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  matchScore: number;
  applied: boolean;
  createdAt: string;
}

export interface ApplicationView {
  id: string;
  jobTitle: string;
  status: string;
  matchScore: number;
  createdAt: string;
}

export function JobsBoard({ jobs, applications }: { jobs: JobCardView[]; applications: ApplicationView[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const filtered = jobs.filter((job) =>
    query.trim()
      ? `${job.title} ${job.requiredSkills.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())
      : true,
  );

  async function apply(jobId: string) {
    setBusy(jobId);
    try {
      await apiClient.post("/api/applications", { jobId });
      toast.success("Application submitted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not apply");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-5">
          <Input placeholder="Search roles or skills" value={query} onChange={(event) => setQuery(event.target.value)} className="max-w-sm" />
          <Badge tone="primary">{filtered.length} open roles</Badge>
          <Badge tone="accent">{applications.length} applications</Badge>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={<Briefcase className="h-5 w-5" />} title="No matching roles" description="Try a different search, or check back soon - recruiters publish new roles regularly." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((job) => (
            <Card key={job.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{job.title}</CardTitle>
                    <CardDescription className="flex items-center gap-2">
                      <MapPin className="h-3 w-3" /> {job.workMode.toLowerCase()} · {job.employmentType.replace("_", " ").toLowerCase()}
                    </CardDescription>
                  </div>
                  <Badge tone={job.matchScore >= 70 ? "success" : job.matchScore >= 45 ? "primary" : "default"}>{job.matchScore}%</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                <p className="line-clamp-3 text-sm text-[var(--muted-foreground)]">{job.description}</p>
                <Progress value={job.matchScore} />
                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills.slice(0, 6).map((skill, sIdx) => (
                    <Badge key={`jb-${job.id}-${skill}-${sIdx}`}>{skill}</Badge>
                  ))}
                </div>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {job.experienceRequired}+ yrs
                  {job.salaryMin && job.salaryMax ? ` · ${job.currency} ${job.salaryMin.toLocaleString()} - ${job.salaryMax.toLocaleString()}` : ""}
                  {` · posted ${formatRelative(job.createdAt)}`}
                </p>
              </CardContent>
              <div className="border-t border-[var(--border)] p-4">
                <Button
                  className="w-full"
                  variant={job.applied ? "secondary" : "primary"}
                  disabled={job.applied}
                  loading={busy === job.id}
                  onClick={() => apply(job.id)}
                >
                  <Send className="h-4 w-4" /> {job.applied ? "Applied" : "Apply with latest resume"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Application tracker</CardTitle>
          <CardDescription>Status updates arrive as recruiters progress your application.</CardDescription>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">No applications yet.</p>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
                    <th className="pb-2">Role</th>
                    <th className="pb-2">Match</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Applied</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application) => (
                    <tr key={application.id} className="border-t border-[var(--border)]">
                      <td className="py-3 font-medium">{application.jobTitle}</td>
                      <td className="py-3 tabular-nums">{application.matchScore}%</td>
                      <td className="py-3">
                        <Badge tone={statusTone(application.status)}>{application.status.replace("_", " ").toLowerCase()}</Badge>
                      </td>
                      <td className="py-3 text-[var(--muted-foreground)]">{formatRelative(application.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
