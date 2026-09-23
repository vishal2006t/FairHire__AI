"use client";

import { Braces, Globe, Link2, Trash2, Code2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress, ScoreRing } from "@/components/ui/feedback";
import { Input, Label, Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import type { DigitalProvider } from "@/constants";

export interface DigitalProfileView {
  provider: DigitalProvider;
  handle: string;
  score: number;
  explanation: string | null;
  strengths: string[];
  improvements: string[];
  updatedAt: string;
}

export interface DigitalScoreView {
  resumeScore: number;
  githubScore: number;
  leetcodeScore: number;
  linkedinScore: number;
  portfolioScore: number;
  totalScore: number;
  weights: Record<string, number>;
}

const PROVIDER_META: Record<DigitalProvider, { label: string; icon: typeof Braces }> = {
  GITHUB: { label: "GitHub", icon: Braces },
  LEETCODE: { label: "LeetCode", icon: Code2 },
  LINKEDIN: { label: "LinkedIn", icon: Link2 },
  PORTFOLIO: { label: "Portfolio", icon: Globe },
};

export function DigitalProfileWorkspace({ profiles, score }: { profiles: DigitalProfileView[]; score: DigitalScoreView }) {
  const router = useRouter();
  const [github, setGithub] = useState("");
  const [leetcode, setLeetcode] = useState("");
  const [portfolio, setPortfolio] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [linkedinSummary, setLinkedinSummary] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function run(provider: string, path: string, body: Record<string, unknown>) {
    setBusy(provider);
    const toastId = toast.loading(`Analysing ${provider}...`);
    try {
      await apiClient.post(path, body);
      toast.success(`${provider} analysed`, { id: toastId });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : `${provider} analysis failed`, { id: toastId });
    } finally {
      setBusy(null);
    }
  }

  async function disconnect(provider: DigitalProvider) {
    setBusy(provider);
    try {
      await apiClient.del("/api/profile/digital-score", { provider });
      toast.success("Profile disconnected");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not disconnect");
    } finally {
      setBusy(null);
    }
  }

  const breakdown = [
    { label: "Resume", value: score.resumeScore, weight: score.weights.resume },
    { label: "GitHub", value: score.githubScore, weight: score.weights.github },
    { label: "LeetCode", value: score.leetcodeScore, weight: score.weights.leetcode },
    { label: "LinkedIn", value: score.linkedinScore, weight: score.weights.linkedin },
    { label: "Portfolio", value: score.portfolioScore, weight: score.weights.portfolio },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="gradient-border flex flex-col items-center justify-center gap-3 p-6">
          <ScoreRing value={score.totalScore} label="digital" size={140} />
          <p className="text-center text-xs text-[var(--muted-foreground)]">
            Weighted blend of resume merit and verified proof of work
          </p>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <CardTitle className="mb-4">Composite breakdown</CardTitle>
          <div className="space-y-4">
            {breakdown.map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex justify-between text-xs text-[var(--muted-foreground)]">
                  <span>
                    {row.label} <span className="opacity-60">· weight {Math.round((row.weight ?? 0) * 100)}%</span>
                  </span>
                  <span className="tabular-nums">{row.value}/100</span>
                </div>
                <Progress value={row.value} tone={row.value >= 70 ? "var(--success)" : "var(--primary)"} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Braces className="h-4 w-4" /> GitHub</CardTitle>
            <CardDescription>Public repositories, languages, documentation quality and recency.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="github">Username or profile URL</Label>
            <Input id="github" placeholder="torvalds" value={github} onChange={(event) => setGithub(event.target.value)} />
            <Button className="w-full" loading={busy === "GitHub"} onClick={() => run("GitHub", "/api/github/analyze", { username: github })}>
              Analyse GitHub
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Code2 className="h-4 w-4" /> LeetCode</CardTitle>
            <CardDescription>Problem volume, difficulty mix and contest performance.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="leetcode">Username</Label>
            <Input id="leetcode" placeholder="your-handle" value={leetcode} onChange={(event) => setLeetcode(event.target.value)} />
            <Button className="w-full" loading={busy === "LeetCode"} onClick={() => run("LeetCode", "/api/leetcode/analyze", { username: leetcode })}>
              Analyse LeetCode
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Globe className="h-4 w-4" /> Portfolio</CardTitle>
            <CardDescription>Content depth, case studies, stack signals and performance.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="portfolio">Website URL</Label>
            <Input id="portfolio" placeholder="https://yourname.dev" value={portfolio} onChange={(event) => setPortfolio(event.target.value)} />
            <Button className="w-full" loading={busy === "Portfolio"} onClick={() => run("Portfolio", "/api/portfolio/analyze", { url: portfolio })}>
              Analyse portfolio
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Link2 className="h-4 w-4" /> LinkedIn</CardTitle>
            <CardDescription>Scraping is not permitted - paste your own public summary instead.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="linkedin-url">Profile URL (optional)</Label>
            <Input id="linkedin-url" placeholder="https://linkedin.com/in/you" value={linkedinUrl} onChange={(event) => setLinkedinUrl(event.target.value)} />
            <Label htmlFor="linkedin-summary">Public summary</Label>
            <Textarea
              id="linkedin-summary"
              placeholder="Paste your About section, experience and certifications..."
              value={linkedinSummary}
              onChange={(event) => setLinkedinSummary(event.target.value)}
            />
            <Button
              className="w-full"
              loading={busy === "LinkedIn"}
              onClick={() =>
                run("LinkedIn", "/api/linkedin/analyze", {
                  ...(linkedinUrl ? { profileUrl: linkedinUrl } : {}),
                  publicSummary: linkedinSummary,
                })
              }
            >
              Analyse LinkedIn summary
            </Button>
          </CardContent>
        </Card>
      </div>

      {profiles.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {profiles.map((profile) => {
            const meta = PROVIDER_META[profile.provider];
            return (
              <Card key={profile.provider}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2"><meta.icon className="h-4 w-4" /> {meta.label}</CardTitle>
                      <CardDescription className="truncate">{profile.handle}</CardDescription>
                    </div>
                    <Badge tone={profile.score >= 70 ? "success" : profile.score >= 45 ? "primary" : "warning"}>{profile.score}/100</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-[var(--muted-foreground)]">{profile.explanation}</p>
                  {profile.strengths.length ? (
                    <div className="space-y-1">
                      {profile.strengths.map((item, idx) => (
                        <p key={`dp-str-${profile.provider}-${idx}`} className="rounded-lg bg-[var(--surface-muted)] p-2 text-xs">✓ {item}</p>
                      ))}
                    </div>
                  ) : null}
                  {profile.improvements.length ? (
                    <div className="space-y-1">
                      {profile.improvements.map((item, idx) => (
                        <p key={`dp-imp-${profile.provider}-${idx}`} className="rounded-lg border border-dashed border-[var(--border)] p-2 text-xs text-[var(--muted-foreground)]">→ {item}</p>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex gap-2 pt-1">
                    <Button variant="ghost" size="sm" loading={busy === profile.provider} onClick={() => disconnect(profile.provider)}>
                      <Trash2 className="h-4 w-4" /> Disconnect
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => router.refresh()}>
                      <RefreshCw className="h-4 w-4" /> Refresh
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
