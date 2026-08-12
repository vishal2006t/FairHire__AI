import { z } from "zod";
import { env } from "@/config/env";
import { ExternalServiceError, NotFoundError } from "@/lib/errors";
import { clamp, roundScore } from "@/lib/utils";
import type { DigitalProfileAnalysis } from "@/ai/schemas";

const GITHUB_API = "https://api.github.com";

const userSchema = z.object({
  login: z.string(),
  name: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  public_repos: z.number(),
  followers: z.number(),
  following: z.number(),
  created_at: z.string(),
});

const repoSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  language: z.string().nullable(),
  stargazers_count: z.number(),
  forks_count: z.number(),
  size: z.number(),
  fork: z.boolean(),
  archived: z.boolean(),
  has_wiki: z.boolean().optional(),
  topics: z.array(z.string()).optional(),
  updated_at: z.string(),
  pushed_at: z.string().nullable().optional(),
  html_url: z.string(),
});

export interface GitHubSnapshot {
  username: string;
  publicRepos: number;
  followers: number;
  accountAgeYears: number;
  totalStars: number;
  totalForks: number;
  languages: { name: string; count: number }[];
  documentedRepos: number;
  activeRepos: number;
  originalRepos: number;
  topRepositories: { name: string; description: string | null; language: string | null; stars: number; url: string; updatedAt: string }[];
}

async function githubFetch<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const token = env().GITHUB_TOKEN;
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "FairHire",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (response.status === 404) throw new NotFoundError("GitHub profile not found or private.");
  if (response.status === 403) throw new ExternalServiceError("GitHub rate limit reached. Add a GITHUB_TOKEN or retry later.");
  if (!response.ok) throw new ExternalServiceError(`GitHub request failed with status ${response.status}.`);
  return schema.parse(await response.json());
}

/** Deterministic engineering-signal scoring - no identity data is requested or used. */
function scoreSnapshot(snapshot: GitHubSnapshot): DigitalProfileAnalysis {
  const depth = clamp(Math.min(35, snapshot.originalRepos * 4) + Math.min(15, snapshot.totalStars * 1.5));
  const documentation = clamp((snapshot.documentedRepos / Math.max(1, snapshot.originalRepos)) * 100) * 0.2;
  const activity = clamp((snapshot.activeRepos / Math.max(1, snapshot.originalRepos)) * 100) * 0.2;
  const breadth = clamp(snapshot.languages.length * 12) * 0.15;
  const community = clamp(Math.min(100, snapshot.followers * 2 + snapshot.totalForks * 3)) * 0.1;

  const score = roundScore(depth + documentation + activity + breadth + community);

  const strengths: string[] = [];
  if (snapshot.originalRepos >= 5) strengths.push(`${snapshot.originalRepos} original repositories demonstrate consistent building`);
  if (snapshot.totalStars > 0) strengths.push(`${snapshot.totalStars} stars earned across projects`);
  if (snapshot.languages.length >= 3) strengths.push(`Polyglot: ${snapshot.languages.slice(0, 4).map((l) => l.name).join(", ")}`);
  if (snapshot.activeRepos >= 3) strengths.push(`${snapshot.activeRepos} repositories updated in the last 12 months`);
  if (strengths.length === 0) strengths.push("Profile exists and is publicly reviewable");

  const improvements: string[] = [];
  if (snapshot.documentedRepos < snapshot.originalRepos) improvements.push(`${snapshot.originalRepos - snapshot.documentedRepos} repositories have no description - add README context`);
  if (snapshot.activeRepos < 2) improvements.push("Recent activity is low - ship small improvements regularly");
  if (snapshot.originalRepos < 4) improvements.push("Publish more original projects instead of forks");
  if (snapshot.languages.length < 3) improvements.push("Show range by building in a second ecosystem");

  return {
    score,
    skills: snapshot.languages.map((l) => l.name.toLowerCase()),
    strengths: strengths.slice(0, 6),
    improvements: improvements.slice(0, 6),
    explanation: `GitHub score ${score}/100 = project depth (${Math.round(depth)}), documentation quality (${Math.round(documentation)}), recent activity (${Math.round(activity)}), language breadth (${Math.round(breadth)}) and community traction (${Math.round(community)}). Based on ${snapshot.originalRepos} original repositories and ${snapshot.totalStars} stars.`,
  };
}

export const githubService = {
  async fetchSnapshot(username: string): Promise<GitHubSnapshot> {
    const user = await githubFetch(`/users/${encodeURIComponent(username)}`, userSchema);
    const repos = await githubFetch(`/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`, z.array(repoSchema));

    const original = repos.filter((repo) => !repo.fork && !repo.archived);
    const yearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
    const languageCounts = new Map<string, number>();
    for (const repo of original) {
      if (repo.language) languageCounts.set(repo.language, (languageCounts.get(repo.language) ?? 0) + 1);
    }

    return {
      username: user.login,
      publicRepos: user.public_repos,
      followers: user.followers,
      accountAgeYears: Number(((Date.now() - new Date(user.created_at).getTime()) / (365 * 24 * 60 * 60 * 1000)).toFixed(1)),
      totalStars: original.reduce((sum, repo) => sum + repo.stargazers_count, 0),
      totalForks: original.reduce((sum, repo) => sum + repo.forks_count, 0),
      languages: [...languageCounts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      documentedRepos: original.filter((repo) => (repo.description ?? "").trim().length > 12).length,
      activeRepos: original.filter((repo) => new Date(repo.pushed_at ?? repo.updated_at).getTime() > yearAgo).length,
      originalRepos: original.length,
      topRepositories: original
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 6)
        .map((repo) => ({
          name: repo.name,
          description: repo.description,
          language: repo.language,
          stars: repo.stargazers_count,
          url: repo.html_url,
          updatedAt: repo.updated_at,
        })),
    };
  },

  score(snapshot: GitHubSnapshot): DigitalProfileAnalysis {
    return scoreSnapshot(snapshot);
  },
};
