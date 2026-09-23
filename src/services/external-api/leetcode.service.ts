import { z } from "zod";
import { ExternalServiceError, NotFoundError } from "@/lib/errors";
import { clamp, roundScore } from "@/lib/utils";
import type { DigitalProfileAnalysis } from "@/ai/schemas";

const LEETCODE_GRAPHQL = "https://leetcode.com/graphql";

const responseSchema = z.object({
  data: z.object({
    matchedUser: z
      .object({
        username: z.string(),
        submitStatsGlobal: z.object({
          acSubmissionNum: z.array(z.object({ difficulty: z.string(), count: z.number() })),
        }),
        profile: z.object({ ranking: z.number().nullable().optional(), reputation: z.number().nullable().optional() }).nullable().optional(),
      })
      .nullable(),
    userContestRanking: z
      .object({ rating: z.number().nullable(), globalRanking: z.number().nullable(), attendedContestsCount: z.number().nullable() })
      .nullable()
      .optional(),
  }),
});

const QUERY = `query fairhireProfile($username: String!) {
  matchedUser(username: $username) {
    username
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    profile { ranking reputation }
  }
  userContestRanking(username: $username) { rating globalRanking attendedContestsCount }
}`;

export interface LeetCodeSnapshot {
  username: string;
  solved: number;
  easy: number;
  medium: number;
  hard: number;
  ranking: number | null;
  contestRating: number | null;
  contestsAttended: number | null;
}

export const leetcodeService = {
  async fetchSnapshot(username: string): Promise<LeetCodeSnapshot> {
    const response = await fetch(LEETCODE_GRAPHQL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com", "User-Agent": "FairHire" },
      body: JSON.stringify({ query: QUERY, variables: { username } }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) throw new ExternalServiceError(`LeetCode request failed with status ${response.status}.`);
    const parsed = responseSchema.safeParse(await response.json());
    if (!parsed.success) throw new ExternalServiceError("Unexpected LeetCode response format.");
    const user = parsed.data.data.matchedUser;
    if (!user) throw new NotFoundError("LeetCode profile not found.");

    const stats = Object.fromEntries(user.submitStatsGlobal.acSubmissionNum.map((s) => [s.difficulty.toLowerCase(), s.count]));
    return {
      username: user.username,
      solved: stats.all ?? (stats.easy ?? 0) + (stats.medium ?? 0) + (stats.hard ?? 0),
      easy: stats.easy ?? 0,
      medium: stats.medium ?? 0,
      hard: stats.hard ?? 0,
      ranking: user.profile?.ranking ?? null,
      contestRating: parsed.data.data.userContestRanking?.rating ? Math.round(parsed.data.data.userContestRanking.rating) : null,
      contestsAttended: parsed.data.data.userContestRanking?.attendedContestsCount ?? null,
    };
  },

  /** Weighted by difficulty: hard problems and contest rating carry the signal. */
  score(snapshot: LeetCodeSnapshot): DigitalProfileAnalysis {
    const volume = clamp(Math.min(40, snapshot.solved / 8));
    const difficulty = clamp(Math.min(35, snapshot.medium * 0.25 + snapshot.hard * 0.9));
    const contest = snapshot.contestRating ? clamp(((snapshot.contestRating - 1200) / 900) * 25) : 0;
    const score = roundScore(volume + difficulty + contest);

    const strengths: string[] = [];
    if (snapshot.solved >= 150) strengths.push(`${snapshot.solved} problems solved shows sustained practice`);
    if (snapshot.hard >= 20) strengths.push(`${snapshot.hard} hard problems indicate strong algorithmic depth`);
    if (snapshot.contestRating && snapshot.contestRating >= 1600) strengths.push(`Contest rating ${snapshot.contestRating} is competitive`);
    if (strengths.length === 0) strengths.push("Active problem-solving profile detected");

    const recommendations: string[] = [];
    if (snapshot.hard < 20) recommendations.push("Increase hard problem coverage (graphs, DP, intervals)");
    if (!snapshot.contestRating) recommendations.push("Attend rated contests to prove performance under time pressure");
    if (snapshot.medium < 100) recommendations.push("Target 100+ medium problems - most interviews live at this level");

    return {
      score,
      skills: ["data structures", "algorithms", "problem solving"],
      strengths: strengths.slice(0, 5),
      improvements: recommendations.slice(0, 5),
      explanation: `LeetCode score ${score}/100 from volume (${Math.round(volume)}), difficulty weighting (${Math.round(difficulty)}: ${snapshot.medium} medium / ${snapshot.hard} hard) and contest performance (${Math.round(contest)}).`,
    };
  },
};
