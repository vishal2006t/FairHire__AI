import { runDigitalProfileAgent } from "@/ai/agents/digital-profile.agent";
import { scoringConfig } from "@/config/scoring.config";
import { digitalProfileRepository, digitalScoreRepository } from "@/db/repositories/platform.repository";
import { analysisRepository } from "@/db/repositories/resume.repository";
import { userRepository } from "@/db/repositories/user.repository";
import { roundScore } from "@/lib/utils";
import { githubService } from "@/services/external-api/github.service";
import { leetcodeService } from "@/services/external-api/leetcode.service";
import { linkedinService } from "@/services/external-api/linkedin.service";
import { portfolioService } from "@/services/external-api/portfolio.service";
import type { DigitalProfileAnalysis } from "@/ai/schemas";
import type { DigitalProvider } from "@/constants";
import type { DigitalProfileRow } from "@/db/schema";

export interface DigitalScoreSummary {
  resumeScore: number;
  githubScore: number;
  leetcodeScore: number;
  linkedinScore: number;
  portfolioScore: number;
  totalScore: number;
  weights: typeof scoringConfig.digitalWeights;
  profiles: DigitalProfileRow[];
}

async function persist(
  candidateId: string,
  provider: DigitalProvider,
  handle: string,
  raw: Record<string, unknown>,
  deterministic: DigitalProfileAnalysis,
  payloadForAi: string,
): Promise<DigitalProfileRow> {
  const agentResult = await runDigitalProfileAgent({ provider, payload: payloadForAi, deterministic, userId: candidateId });
  const analysis = agentResult.data;
  const row = await digitalProfileRepository.upsert({
    candidateId,
    provider,
    handle,
    score: analysis.score,
    rawData: raw,
    analysis: { ...analysis },
    explanation: analysis.explanation,
  });
  await digitalProfileService.recomputeScore(candidateId);
  return row;
}

export const digitalProfileService = {
  async analyzeGithub(candidateId: string, username: string): Promise<DigitalProfileRow> {
    const snapshot = await githubService.fetchSnapshot(username);
    const deterministic = githubService.score(snapshot);
    await userRepository.upsertProfile(candidateId, { githubUrl: `https://github.com/${snapshot.username}` });
    return persist(candidateId, "GITHUB", snapshot.username, { ...snapshot }, deterministic, JSON.stringify(snapshot).slice(0, 8000));
  },

  async analyzeLeetcode(candidateId: string, username: string): Promise<DigitalProfileRow> {
    const snapshot = await leetcodeService.fetchSnapshot(username);
    const deterministic = leetcodeService.score(snapshot);
    await userRepository.upsertProfile(candidateId, { leetcodeUrl: `https://leetcode.com/u/${snapshot.username}` });
    return persist(candidateId, "LEETCODE", snapshot.username, { ...snapshot }, deterministic, JSON.stringify(snapshot));
  },

  async analyzePortfolio(candidateId: string, url: string): Promise<DigitalProfileRow> {
    const snapshot = await portfolioService.fetchSnapshot(url);
    const deterministic = portfolioService.score(snapshot);
    await userRepository.upsertProfile(candidateId, { portfolioUrl: url });
    return persist(candidateId, "PORTFOLIO", url, { ...snapshot }, deterministic, snapshot.textPreview);
  },

  async analyzeLinkedin(candidateId: string, input: { profileUrl?: string; publicSummary: string }): Promise<DigitalProfileRow> {
    const snapshot = linkedinService.buildSnapshot(input);
    const deterministic = linkedinService.score(snapshot);
    if (input.profileUrl) await userRepository.upsertProfile(candidateId, { linkedinUrl: input.profileUrl });
    return persist(candidateId, "LINKEDIN", input.profileUrl ?? "linkedin-summary", { ...snapshot }, deterministic, snapshot.summaryPreview);
  },

  async remove(candidateId: string, provider: DigitalProvider): Promise<void> {
    await digitalProfileRepository.remove(candidateId, provider);
    await this.recomputeScore(candidateId);
  },

  /** Combines resume merit with verified proof-of-work using configurable weights. */
  async recomputeScore(candidateId: string): Promise<DigitalScoreSummary> {
    const [profiles, analysis] = await Promise.all([
      digitalProfileRepository.listForCandidate(candidateId),
      analysisRepository.latestForCandidate(candidateId),
    ]);
    const byProvider = new Map(profiles.map((profile) => [profile.provider, profile.score]));
    const weights = scoringConfig.digitalWeights;

    const resumeScore = analysis?.fairhireScore ?? 0;
    const githubScore = byProvider.get("GITHUB") ?? 0;
    const leetcodeScore = byProvider.get("LEETCODE") ?? 0;
    const linkedinScore = byProvider.get("LINKEDIN") ?? 0;
    const portfolioScore = byProvider.get("PORTFOLIO") ?? 0;

    const parts = [
      { value: resumeScore, weight: weights.resume, present: Boolean(analysis) },
      { value: githubScore, weight: weights.github, present: byProvider.has("GITHUB") },
      { value: leetcodeScore, weight: weights.leetcode, present: byProvider.has("LEETCODE") },
      { value: linkedinScore, weight: weights.linkedin, present: byProvider.has("LINKEDIN") },
      { value: portfolioScore, weight: weights.portfolio, present: byProvider.has("PORTFOLIO") },
    ].filter((part) => part.present);

    const weightSum = parts.reduce((sum, part) => sum + part.weight, 0);
    const totalScore = weightSum > 0 ? roundScore(parts.reduce((sum, part) => sum + part.value * part.weight, 0) / weightSum) : 0;

    await digitalScoreRepository.upsert(candidateId, { resumeScore, githubScore, leetcodeScore, linkedinScore, portfolioScore, totalScore });
    return { resumeScore, githubScore, leetcodeScore, linkedinScore, portfolioScore, totalScore, weights, profiles };
  },

  async summary(candidateId: string): Promise<DigitalScoreSummary> {
    return this.recomputeScore(candidateId);
  },
};
