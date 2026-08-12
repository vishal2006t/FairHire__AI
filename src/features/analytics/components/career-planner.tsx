"use client";

import { Compass, Rocket } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";

interface CareerPlan {
  targetRole: string;
  readinessScore: number;
  skillGaps: string[];
  roadmap: { phase: string; focus: string; durationWeeks: number }[];
  projectIdeas: string[];
  resources: string[];
  summary: string;
}

export function CareerPlanner() {
  const [targetRole, setTargetRole] = useState("Full Stack Engineer");
  const [plan, setPlan] = useState<CareerPlan | null>(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    const toastId = toast.loading("Building your roadmap...");
    try {
      const result = await apiClient.post<{ plan: CareerPlan }>("/api/career/plan", { targetRole });
      setPlan(result.plan);
      toast.success("Roadmap ready", { id: toastId });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not build roadmap", { id: toastId });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="gradient-border">
        <CardContent className="flex flex-wrap items-end gap-3 pt-5">
          <div className="min-w-[240px] flex-1">
            <Label htmlFor="target-role">Target role</Label>
            <Input id="target-role" value={targetRole} onChange={(event) => setTargetRole(event.target.value)} />
          </div>
          <Button variant="gradient" loading={loading} onClick={generate}>
            <Compass className="h-4 w-4" /> Generate roadmap
          </Button>
        </CardContent>
      </Card>

      {!plan ? (
        <EmptyState
          icon={<Rocket className="h-5 w-5" />}
          title="No roadmap yet"
          description="Generate a plan to see readiness, skill gaps, phased milestones and project ideas."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Readiness for {plan.targetRole}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-4xl font-semibold tabular-nums">{plan.readinessScore}%</p>
              <Progress value={plan.readinessScore} />
              <p className="text-sm text-[var(--muted-foreground)]">{plan.summary}</p>
              <div className="flex flex-wrap gap-1.5">
                {plan.skillGaps.map((gap) => (
                  <Badge key={gap} tone="warning">{gap}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Phased roadmap</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {plan.roadmap.map((phase) => (
                <div key={phase.phase} className="rounded-xl border border-[var(--border)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{phase.phase}</p>
                    <Badge tone="primary">{phase.durationWeeks} weeks</Badge>
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">{phase.focus}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Project ideas</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {plan.projectIdeas.map((idea) => (
                <div key={idea} className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{idea}</div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resources</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {plan.resources.map((resource) => (
                <p key={resource} className="text-sm text-[var(--muted-foreground)]">· {resource}</p>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
