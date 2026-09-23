"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatRelative } from "@/lib/utils";

export interface JobRow {
  id: string;
  title: string;
  status: string;
  requiredSkills: string[];
  experienceRequired: number;
  workMode: string;
  applicationCount: number;
  createdAt: string;
}

export function JobManager({ jobs }: { jobs: JobRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(jobs.length === 0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    requiredSkills: "",
    niceToHaveSkills: "",
    experienceRequired: "2",
    workMode: "REMOTE",
    employmentType: "FULL_TIME",
    salaryMin: "",
    salaryMax: "",
    currency: "USD",
    status: "PUBLISHED",
  });

  async function createJob() {
    setSaving(true);
    try {
      await apiClient.post("/api/jobs", {
        title: form.title,
        description: form.description,
        requiredSkills: form.requiredSkills.split(",").map((skill) => skill.trim()).filter(Boolean),
        niceToHaveSkills: form.niceToHaveSkills.split(",").map((skill) => skill.trim()).filter(Boolean),
        experienceRequired: Number(form.experienceRequired) || 0,
        workMode: form.workMode,
        employmentType: form.employmentType,
        ...(form.salaryMin ? { salaryMin: Number(form.salaryMin) } : {}),
        ...(form.salaryMax ? { salaryMax: Number(form.salaryMax) } : {}),
        currency: form.currency,
        status: form.status,
      });
      toast.success("Job published");
      setForm({ ...form, title: "", description: "", requiredSkills: "", niceToHaveSkills: "" });
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not create job");
    } finally {
      setSaving(false);
    }
  }

  async function removeJob(id: string) {
    try {
      await apiClient.del(`/api/jobs/${id}`);
      toast.success("Job deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not delete job");
    }
  }

  async function setStatus(id: string, status: string) {
    try {
      await apiClient.put(`/api/jobs/${id}`, { status });
      toast.success(`Job ${status.toLowerCase()}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not update job");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button variant={open ? "outline" : "gradient"} onClick={() => setOpen(!open)}>
          <Plus className="h-4 w-4" /> {open ? "Close form" : "New job"}
        </Button>
      </div>

      {open ? (
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle>Create a role</CardTitle>
            <CardDescription>Required skills drive the merit matching engine - be specific.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" placeholder="Senior Backend Engineer" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" placeholder="Responsibilities, stack, expectations..." value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="required">Required skills (comma separated)</Label>
              <Input id="required" placeholder="typescript, node.js, postgresql" value={form.requiredSkills} onChange={(event) => setForm({ ...form, requiredSkills: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="nice">Nice to have</Label>
              <Input id="nice" placeholder="docker, kubernetes" value={form.niceToHaveSkills} onChange={(event) => setForm({ ...form, niceToHaveSkills: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="experience">Experience (years)</Label>
              <Input id="experience" type="number" min={0} value={form.experienceRequired} onChange={(event) => setForm({ ...form, experienceRequired: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="workmode">Work mode</Label>
              <Select id="workmode" value={form.workMode} onChange={(event) => setForm({ ...form, workMode: event.target.value })}>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">Onsite</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="salaryMin">Salary min</Label>
              <Input id="salaryMin" type="number" min={0} value={form.salaryMin} onChange={(event) => setForm({ ...form, salaryMin: event.target.value })} />
            </div>
            <div>
              <Label htmlFor="salaryMax">Salary max</Label>
              <Input id="salaryMax" type="number" min={0} value={form.salaryMax} onChange={(event) => setForm({ ...form, salaryMax: event.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Button variant="gradient" loading={saving} onClick={createJob}>Publish role</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {jobs.length === 0 ? (
        <EmptyState title="No jobs yet" description="Publish your first role to start receiving anonymised, merit-ranked applications." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {jobs.map((job) => (
            <Card key={job.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{job.title}</CardTitle>
                    <CardDescription>{job.applicationCount} applications · {formatRelative(job.createdAt)}</CardDescription>
                  </div>
                  <Badge tone={job.status === "PUBLISHED" ? "success" : job.status === "CLOSED" ? "danger" : "warning"}>{job.status.toLowerCase()}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills.slice(0, 6).map((skill, sIdx) => <Badge key={`jm-${job.id}-${skill}-${sIdx}`} tone="primary">{skill}</Badge>)}
                </div>
                <p className="text-xs text-[var(--muted-foreground)]">{job.experienceRequired}+ years · {job.workMode.toLowerCase()}</p>
                <div className="flex gap-2">
                  {job.status === "PUBLISHED" ? (
                    <Button variant="outline" size="sm" onClick={() => setStatus(job.id, "CLOSED")}>Close</Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setStatus(job.id, "PUBLISHED")}>Publish</Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => removeJob(job.id)}>
                    <Trash2 className="h-4 w-4 text-[var(--danger)]" /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
