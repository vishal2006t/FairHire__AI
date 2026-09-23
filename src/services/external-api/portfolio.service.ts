import { ExternalServiceError } from "@/lib/errors";
import { clamp, roundScore } from "@/lib/utils";
import { extractSkills } from "@/services/ai/deterministic/resume-engine";
import type { DigitalProfileAnalysis } from "@/ai/schemas";

export interface PortfolioSnapshot {
  url: string;
  title: string;
  description: string;
  wordCount: number;
  https: boolean;
  responseTimeMs: number;
  hasProjects: boolean;
  hasCaseStudies: boolean;
  hasBlog: boolean;
  hasContact: boolean;
  detectedSkills: string[];
  textPreview: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export const portfolioService = {
  async fetchSnapshot(url: string): Promise<PortfolioSnapshot> {
    const startedAt = Date.now();
    let response: Response;
    try {
      response = await fetch(url, { headers: { "User-Agent": "FairHire-PortfolioAnalyzer" }, signal: AbortSignal.timeout(15_000) });
    } catch {
      throw new ExternalServiceError("Could not reach that portfolio URL.");
    }
    if (!response.ok) throw new ExternalServiceError(`Portfolio responded with status ${response.status}.`);

    const html = await response.text();
    const responseTimeMs = Date.now() - startedAt;
    const text = stripHtml(html);
    const lower = text.toLowerCase();

    return {
      url,
      title: html.match(/<title[^>]*>([^<]{1,160})<\/title>/i)?.[1]?.trim() ?? url,
      description: html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,300})/i)?.[1] ?? "",
      wordCount: text.split(/\s+/).filter(Boolean).length,
      https: url.startsWith("https://"),
      responseTimeMs,
      hasProjects: /\bprojects?\b|\bwork\b|\bportfolio\b/.test(lower),
      hasCaseStudies: /case stud|deep dive|architecture|write-?up/.test(lower),
      hasBlog: /\bblog\b|\barticles?\b|\bwriting\b/.test(lower),
      hasContact: /\bcontact\b|\bhire me\b|\bemail\b/.test(lower),
      detectedSkills: extractSkills(lower).slice(0, 30),
      textPreview: text.slice(0, 4000),
    };
  },

  score(snapshot: PortfolioSnapshot): DigitalProfileAnalysis {
    const content = clamp(Math.min(30, snapshot.wordCount / 25));
    const structure =
      (snapshot.hasProjects ? 18 : 0) + (snapshot.hasCaseStudies ? 14 : 0) + (snapshot.hasBlog ? 8 : 0) + (snapshot.hasContact ? 6 : 0);
    const tech = clamp(Math.min(16, snapshot.detectedSkills.length * 2));
    const performance = snapshot.responseTimeMs < 800 ? 8 : snapshot.responseTimeMs < 2000 ? 5 : 2;
    const security = snapshot.https ? 6 : 0;
    const score = roundScore(content + structure + tech + performance + security);

    const improvements: string[] = [];
    if (!snapshot.hasCaseStudies) improvements.push("Add case studies explaining problem, architecture and measurable outcome");
    if (!snapshot.https) improvements.push("Serve the site over HTTPS");
    if (snapshot.responseTimeMs > 2000) improvements.push(`Improve load time (currently ${snapshot.responseTimeMs}ms)`);
    if (snapshot.detectedSkills.length < 6) improvements.push("Make the technology stack explicit on each project");
    if (!snapshot.description) improvements.push("Add a meta description for search and social previews");

    return {
      score,
      skills: snapshot.detectedSkills,
      strengths: [
        snapshot.hasProjects ? "Projects are showcased clearly" : "Site is live and reachable",
        snapshot.hasCaseStudies ? "Includes engineering case studies" : "",
        snapshot.responseTimeMs < 800 ? `Fast response time (${snapshot.responseTimeMs}ms)` : "",
      ].filter(Boolean),
      improvements: improvements.slice(0, 5),
      explanation: `Portfolio score ${score}/100 from content depth (${Math.round(content)}), structure (${structure}), technology signals (${Math.round(tech)}), performance (${performance}) and transport security (${security}).`,
    };
  },
};
