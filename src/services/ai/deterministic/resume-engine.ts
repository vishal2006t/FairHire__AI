import { ALL_SKILLS, IMPACT_VERBS, RESUME_SECTIONS, SKILL_TAXONOMY } from "@/constants/skill-taxonomy";
import { scoringConfig, type RecommendationLevel } from "@/config/scoring.config";
import { clamp, roundScore } from "@/lib/utils";
import type { ResumeAnalysisResult } from "@/ai/schemas";

/**
 * Deterministic merit engine.
 *
 * This is a real rule-based evaluator (skill taxonomy matching, experience
 * extraction, structure analysis, impact detection). It powers analysis when no
 * LLM provider is configured and is also used to sanity-bound LLM output.
 */

export interface JobContext {
  title?: string;
  description?: string;
  requiredSkills: string[];
  niceToHaveSkills?: string[];
  experienceRequired?: number;
}

export interface DeterministicInput {
  anonymizedText: string;
  biasScore: number;
  biasFindings: string[];
  job?: JobContext;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsSkill(haystack: string, skill: string): boolean {
  const escaped = escapeRegExp(skill.toLowerCase());
  const boundaryStart = /^[a-z0-9]/.test(skill) ? "(^|[^a-z0-9+#.])" : "";
  const boundaryEnd = /[a-z0-9]$/.test(skill) ? "([^a-z0-9+#]|$)" : "";
  return new RegExp(`${boundaryStart}${escaped}${boundaryEnd}`, "i").test(haystack);
}

export function extractSkills(text: string, extraVocabulary: string[] = []): string[] {
  const haystack = text.toLowerCase();
  const vocabulary = [...new Set([...ALL_SKILLS, ...extraVocabulary.map((s) => s.toLowerCase())])];
  const found = vocabulary.filter((skill) => containsSkill(haystack, skill));
  return [...new Set(found)].sort();
}

export function extractExperienceYears(text: string): number {
  const haystack = text.toLowerCase();
  let best = 0;

  for (const match of haystack.matchAll(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)\b/g)) {
    best = Math.max(best, Number(match[1]));
  }

  // Date ranges such as "2019 - 2023" or "Jan 2020 – Present"
  const currentYear = new Date().getFullYear();
  let rangeTotal = 0;
  for (const match of haystack.matchAll(/(19|20)\d{2}\s*(?:-|–|to)\s*((19|20)\d{2}|present|current|now)/g)) {
    const start = Number(match[0].slice(0, 4));
    const endToken = match[2]!;
    const end = /^\d{4}$/.test(endToken) ? Number(endToken) : currentYear;
    if (end >= start && end - start <= 40) rangeTotal += end - start;
  }
  best = Math.max(best, rangeTotal);
  return Math.min(40, Number(best.toFixed(1)));
}

interface EducationSignal {
  summary: string;
  score: number;
}

function analyzeEducation(text: string): EducationSignal {
  const haystack = text.toLowerCase();
  const degrees: { pattern: RegExp; label: string; score: number }[] = [
    { pattern: /\bph\.?d\b|doctorate/, label: "Doctorate", score: 100 },
    { pattern: /\b(m\.?tech|m\.?e\b|master|m\.?sc|mca|mba|m\.?s\b)/, label: "Master's degree", score: 92 },
    { pattern: /\b(b\.?tech|b\.?e\b|bachelor|b\.?sc|bca|b\.?s\b|engineering degree)/, label: "Bachelor's degree", score: 82 },
    { pattern: /\b(diploma|polytechnic)\b/, label: "Diploma", score: 62 },
    { pattern: /\b(bootcamp|nanodegree|certification program)\b/, label: "Bootcamp / applied program", score: 58 },
  ];
  for (const degree of degrees) {
    if (degree.pattern.test(haystack)) {
      const field = haystack.match(/\b(computer science|information technology|software engineering|electronics|data science|mathematics|mechanical|civil|electrical)\b/);
      return {
        summary: field ? `${degree.label} in ${field[0].replace(/\b\w/g, (c) => c.toUpperCase())}` : degree.label,
        score: degree.score,
      };
    }
  }
  return { summary: "Self-taught / not stated", score: 45 };
}

function countMatches(text: string, pattern: RegExp): number {
  return (text.match(pattern) ?? []).length;
}

function analyzeProjects(text: string): { count: number; score: number } {
  const haystack = text.toLowerCase();
  const projectHeader = /\bprojects?\b/.test(haystack);
  const bulletCount = countMatches(text, /^\s*[-*]\s+/gm);
  const namedProjects = countMatches(haystack, /\b(project|built|developed|created|designed|implemented)\b/g);
  const repoLinks = countMatches(haystack, /github\.com\/[a-z0-9-]+\/[a-z0-9._-]+/g);

  const count = Math.min(12, Math.round(namedProjects / 2) + repoLinks);
  let score = 0;
  score += Math.min(45, count * 8);
  score += Math.min(25, bulletCount * 2);
  score += projectHeader ? 15 : 0;
  score += Math.min(15, repoLinks * 5);
  return { count, score: clamp(score) };
}

function analyzeStructure(text: string): { atsScore: number; missingSections: string[] } {
  const haystack = text.toLowerCase();
  const coreSections = ["experience", "education", "skills", "projects"];
  const presentSections = RESUME_SECTIONS.filter((section) => haystack.includes(section));
  const missingSections = coreSections.filter((section) => !haystack.includes(section));

  const bullets = countMatches(text, /^\s*[-*]\s+/gm);
  const quantified = countMatches(text, /\b\d+(\.\d+)?\s*(%|percent|x|k\b|million|users|requests|ms\b|seconds)/gi);
  const impactVerbs = IMPACT_VERBS.filter((verb) => haystack.includes(verb)).length;
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const hasContactBlock = /\[redacted_(email|phone)\]/i.test(text);

  let score = 0;
  score += Math.min(30, presentSections.length * 5);
  score += Math.min(18, bullets * 1.2);
  score += Math.min(18, quantified * 3);
  score += Math.min(16, impactVerbs * 2);
  score += hasContactBlock ? 8 : 0;
  score += wordCount >= 250 && wordCount <= 1200 ? 10 : wordCount > 1200 ? 4 : 2;
  return { atsScore: clamp(score), missingSections };
}

function analyzeCertifications(text: string): number {
  const haystack = text.toLowerCase();
  const hits = countMatches(haystack, /\b(certified|certification|certificate|credential|badge)\b/g);
  const vendors = countMatches(haystack, /\b(aws|azure|gcp|google cloud|oracle|cisco|coursera|udemy|meta|nptel|hackerrank)\b/g);
  return clamp(hits * 14 + vendors * 8);
}

function skillCoverage(skills: string[]): number {
  const groups = Object.entries(SKILL_TAXONOMY).filter(([, values]) => values.some((v) => skills.includes(v)));
  const breadth = (groups.length / Object.keys(SKILL_TAXONOMY).length) * 100;
  const depth = Math.min(100, skills.length * 6);
  return clamp(breadth * 0.45 + depth * 0.55);
}

function recommendationFor(score: number): RecommendationLevel {
  const { strongHire, hire, maybe } = scoringConfig.recommendationThresholds;
  if (score >= strongHire) return "Strong Hire";
  if (score >= hire) return "Hire";
  if (score >= maybe) return "Maybe Hire";
  if (score >= 35) return "Needs Improvement";
  return "Not Recommended";
}

export function analyzeResumeDeterministic(input: DeterministicInput): ResumeAnalysisResult {
  const text = input.anonymizedText;
  const jobSkills = (input.job?.requiredSkills ?? []).map((s) => s.toLowerCase().trim()).filter(Boolean);
  const niceToHave = (input.job?.niceToHaveSkills ?? []).map((s) => s.toLowerCase().trim()).filter(Boolean);

  const skills = extractSkills(text, [...jobSkills, ...niceToHave]);
  const matchedSkills = jobSkills.filter((skill) => skills.includes(skill));
  const missingRequired = jobSkills.filter((skill) => !skills.includes(skill));
  const matchedNiceToHave = niceToHave.filter((skill) => skills.includes(skill));

  const experienceYears = extractExperienceYears(text);
  const education = analyzeEducation(text);
  const projects = analyzeProjects(text);
  const structure = analyzeStructure(text);
  const certificationScore = analyzeCertifications(text);

  const requiredExperience = input.job?.experienceRequired ?? 2;
  const experienceScore = clamp(
    requiredExperience <= 0 ? Math.min(100, 45 + experienceYears * 9) : (experienceYears / requiredExperience) * 85 + (experienceYears > 0 ? 15 : 0),
  );

  const skillScore = jobSkills.length
    ? clamp((matchedSkills.length / jobSkills.length) * 82 + (matchedNiceToHave.length / Math.max(1, niceToHave.length)) * 8 + skillCoverage(skills) * 0.1)
    : skillCoverage(skills);

  const weights = scoringConfig.resumeWeights;
  const meritScore =
    skillScore * weights.skills +
    experienceScore * weights.experience +
    projects.score * weights.projects +
    education.score * weights.education +
    certificationScore * weights.certifications;

  const fairHireScore = roundScore(meritScore);
  const overallRecommendation = recommendationFor(fairHireScore);

  const strengths: string[] = [];
  if (skillScore >= 70) strengths.push(`Strong technical stack coverage (${skills.slice(0, 6).join(", ")})`);
  if (matchedSkills.length) strengths.push(`Matches ${matchedSkills.length}/${jobSkills.length} required skills for the role`);
  if (experienceYears >= 2) strengths.push(`${experienceYears} years of hands-on engineering experience evidenced`);
  if (projects.score >= 60) strengths.push(`${projects.count} substantial projects with implementation detail`);
  if (certificationScore >= 40) strengths.push("Verified certifications strengthen the technical profile");
  if (structure.atsScore >= 70) strengths.push("Resume is well structured and ATS friendly");
  if (strengths.length === 0) strengths.push("Foundational profile with room to demonstrate applied engineering work");

  const weaknesses: string[] = [];
  if (missingRequired.length) weaknesses.push(`Missing required skills: ${missingRequired.slice(0, 6).join(", ")}`);
  if (experienceScore < 55) weaknesses.push("Professional experience is below the level expected for this role");
  if (projects.score < 55) weaknesses.push("Project section lacks depth, impact metrics or repository links");
  if (structure.missingSections.length) weaknesses.push(`Missing resume sections: ${structure.missingSections.join(", ")}`);
  if (certificationScore < 20) weaknesses.push("No certifications or external validation detected");

  const suggestions: string[] = [];
  if (missingRequired.length) suggestions.push(`Build one project per missing skill: ${missingRequired.slice(0, 3).join(", ")}`);
  suggestions.push("Quantify impact in every bullet (latency reduced, users served, cost saved)");
  if (structure.missingSections.length) suggestions.push(`Add the following sections: ${structure.missingSections.join(", ")}`);
  if (!/github\.com/i.test(text)) suggestions.push("Link a GitHub repository so reviewers can inspect real code");
  if (input.biasFindings.length) suggestions.push("Remove personal identity details - they add zero hiring value and invite bias");

  const explanation = [
    `FairHire score ${fairHireScore}/100 was produced from merit signals only.`,
    `Skills ${roundScore(skillScore)}/100 (${skills.length} recognised technologies${jobSkills.length ? `, ${matchedSkills.length} of ${jobSkills.length} role requirements matched` : ""}).`,
    `Experience ${roundScore(experienceScore)}/100 based on ${experienceYears} evidenced years.`,
    `Projects ${roundScore(projects.score)}/100 from ${projects.count} detected initiatives.`,
    `Education relevance ${education.score}/100 (${education.summary}).`,
    `ATS readability ${structure.atsScore}/100.`,
    input.biasFindings.length
      ? `Bias shield removed ${input.biasFindings.length} identity signal(s) before scoring, so they had no effect on the result.`
      : "No identity signals were present - the document is already bias neutral.",
  ].join(" ");

  return {
    fairHireScore,
    atsScore: roundScore(structure.atsScore),
    skillScore: roundScore(skillScore),
    experienceScore: roundScore(experienceScore),
    educationScore: roundScore(education.score),
    projectScore: roundScore(projects.score),
    biasScore: roundScore(input.biasScore),
    experienceYears,
    educationSummary: education.summary,
    skills,
    matchedSkills,
    missingSkills: missingRequired,
    strengths: strengths.slice(0, 8),
    weaknesses: weaknesses.slice(0, 8),
    suggestions: suggestions.slice(0, 8),
    biasFindings: input.biasFindings,
    recommendation: overallRecommendation,
    explanation,
  };
}
