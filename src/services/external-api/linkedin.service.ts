import { clamp, roundScore } from "@/lib/utils";
import { extractExperienceYears, extractSkills } from "@/services/ai/deterministic/resume-engine";
import type { DigitalProfileAnalysis } from "@/ai/schemas";

export interface LinkedInSnapshot {
  profileUrl: string | null;
  experienceYears: number;
  skills: string[];
  certifications: number;
  achievements: number;
  recommendations: number;
  wordCount: number;
  summaryPreview: string;
}

/**
 * LinkedIn forbids unauthorised scraping, so FairHire analyses only the public
 * summary a candidate explicitly pastes (or an official API payload in future).
 */
export const linkedinService = {
  buildSnapshot(input: { profileUrl?: string; publicSummary: string }): LinkedInSnapshot {
    const text = input.publicSummary;
    const lower = text.toLowerCase();
    return {
      profileUrl: input.profileUrl ?? null,
      experienceYears: extractExperienceYears(lower),
      skills: extractSkills(lower).slice(0, 40),
      certifications: (lower.match(/\b(certified|certification|certificate|credential)\b/g) ?? []).length,
      achievements: (lower.match(/\b(award|recognition|winner|hackathon|patent|published|speaker)\b/g) ?? []).length,
      recommendations: (lower.match(/\brecommendation/g) ?? []).length,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      summaryPreview: text.slice(0, 4000),
    };
  },

  score(snapshot: LinkedInSnapshot): DigitalProfileAnalysis {
    const experience = clamp(Math.min(30, snapshot.experienceYears * 6));
    const skills = clamp(Math.min(28, snapshot.skills.length * 2.2));
    const credibility = clamp(Math.min(20, snapshot.certifications * 5 + snapshot.recommendations * 3));
    const achievements = clamp(Math.min(12, snapshot.achievements * 4));
    const completeness = snapshot.wordCount > 220 ? 10 : snapshot.wordCount > 120 ? 6 : 3;
    const score = roundScore(experience + skills + credibility + achievements + completeness);

    const improvements: string[] = [];
    if (snapshot.skills.length < 10) improvements.push("List concrete technologies rather than generic soft skills");
    if (snapshot.certifications === 0) improvements.push("Add verifiable certifications to strengthen credibility");
    if (snapshot.wordCount < 220) improvements.push("Expand the About section with measurable outcomes");
    if (snapshot.achievements === 0) improvements.push("Highlight awards, talks, publications or hackathon results");

    return {
      score,
      skills: snapshot.skills,
      strengths: [
        snapshot.experienceYears > 0 ? `${snapshot.experienceYears} years of professional history evidenced` : "Profile content available for review",
        snapshot.skills.length >= 10 ? `Broad technical vocabulary (${snapshot.skills.slice(0, 5).join(", ")})` : "",
        snapshot.certifications > 0 ? `${snapshot.certifications} certification signals` : "",
      ].filter(Boolean),
      improvements: improvements.slice(0, 5),
      explanation: `Professional profile score ${score}/100 from experience depth (${Math.round(experience)}), skill relevance (${Math.round(skills)}), credibility signals (${Math.round(credibility)}), achievements (${Math.round(achievements)}) and completeness (${completeness}). Only professional content is evaluated.`,
    };
  },
};
