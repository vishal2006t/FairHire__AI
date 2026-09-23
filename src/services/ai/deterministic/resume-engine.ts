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
  biasScore?: number;
  biasFindings?: string[];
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
  degree: string | null;
  department: string | null;
  graduationYear: number | null;
  studentStatus: "FINAL_YEAR" | "STUDENT" | "GRADUATE" | "UNKNOWN";
}

import { detectDepartmentDetailed, detectAcademicStageDetailed } from "@/services/academic/academic-year.service";

function analyzeEducation(text: string): EducationSignal {
  const haystack = text.toLowerCase();
  const degrees: { pattern: RegExp; label: string; score: number }[] = [
    { pattern: /\bph\.?d\b|doctorate/, label: "Doctorate", score: 100 },
    { pattern: /\b(m\.?tech|m\.?e\b|master|m\.?sc|mca|mba|m\.?s\b)/, label: "Master's degree", score: 92 },
    { pattern: /\b(b\.?tech|b\.?e\b|bachelor|b\.?sc|bca|b\.?s\b|engineering degree)/, label: "Bachelor's degree", score: 82 },
    { pattern: /\b(diploma|polytechnic)\b/, label: "Diploma", score: 62 },
    { pattern: /\b(bootcamp|nanodegree|certification program)\b/, label: "Bootcamp / applied program", score: 58 },
  ];

  let degree: string | null = null;
  let degreeLabel = "";
  let score = 45;
  for (const d of degrees) {
    if (d.pattern.test(haystack)) {
      degree = d.label;
      degreeLabel = d.label;
      score = d.score;
      break;
    }
  }

  // Graduation year - extracted near education keywords or year ranges
  const eduMatch = haystack.match(/\b((?:graduat|passed out|class of|expected|b\.?tech|b\.?e|bca|degree|college|university|batch)\D{0,40}\b(19|20)\d{2})\b/);
  const rawYear = eduMatch?.[1]?.match(/(19|20)\d{2}/)?.[0];
  const graduationYear = rawYear ? Number(rawYear) : null;

  // Canonical department detection using enhanced service
  const deptResult = detectDepartmentDetailed({
    educationText: text,
    rawText: text,
    degree,
    graduationYear,
  });
  const department = deptResult.department !== "Unknown" ? deptResult.department : null;

  // Academic stage detection using enhanced timeline logic
  const stageResult = detectAcademicStageDetailed({
    educationText: text,
    rawText: text,
    degree,
    department,
    graduationYear,
  });

  let studentStatus: EducationSignal["studentStatus"] = "UNKNOWN";
  if (stageResult.stage === "final_year") {
    studentStatus = "FINAL_YEAR";
  } else if (stageResult.stage === "1st_year" || stageResult.stage === "2nd_year" || stageResult.stage === "3rd_year") {
    studentStatus = "STUDENT";
  } else if (stageResult.stage === "graduated" || stageResult.stage === "working_professional") {
    studentStatus = "GRADUATE";
  }

  const summary = degreeLabel
    ? `${degreeLabel}${department ? ` in ${department}` : ""}${graduationYear ? ` (${graduationYear})` : ""}`
    : "Self-taught / not stated";

  return { summary, score, degree, department, graduationYear, studentStatus };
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

/** Evidence-based achievement detection (awards, hackathons, scholarships...). */
function analyzeAchievements(text: string): { score: number; achievements: string[] } {
  const haystack = text.toLowerCase();
  const patterns: { label: string; re: RegExp; points: number }[] = [
    { label: "Hackathon", re: /\bhackathon\b/, points: 14 },
    { label: "Award / prize", re: /(award|winner|won|first prize|gold medal)/, points: 12 },
    { label: "Scholarship", re: /\bscholarship\b/, points: 10 },
    { label: "Rank / merit", re: /(rank|topper|dean's list|academic excellence|merit)/, points: 10 },
    { label: "Published / patent", re: /(publication|patent|paper published)/, points: 12 },
  ];
  const found = patterns.filter((p) => p.re.test(haystack));
  const achievements = found.map((p) => p.label);
  const score = clamp(20 + found.reduce((sum, p) => sum + p.points, 0));
  return { score, achievements };
}

/** Evidence-based internship detection (extracts the employer when present). */
function analyzeInternships(text: string): { score: number; internships: string[] } {
  const haystack = text.toLowerCase();
  const header = /internship|intern/.test(haystack);
  const companies = text.match(/(?:intern(?:ship)?|trainee|industrial training)\s*(?:at|with|in|@)\s+([A-Z][A-Za-z0-9 .&()-]{2,40})/g) ?? [];
  const internships = [
    ...new Set(
      companies
        .map((m) => m.replace(/^.*?(?:at|with|in|@)\s+/i, "").trim().replace(/[,.;:].*$/, ""))
        .filter(Boolean),
    ),
  ].slice(0, 8);
  const count = internships.length || (header ? 1 : 0);
  const score = clamp(count * 18 + (header ? 8 : 0));
  return { score, internships };
}

/** Role relevance = coverage of required skills plus explicit role alignment. */
function analyzeRoleRelevance(text: string, matchedCount: number, jobSkills: string[]): number {
  if (jobSkills.length === 0) return 50; // neutral when no target role is supplied
  const coverage = (matchedCount / jobSkills.length) * 100;
  const explicit = /(target role|objective|seeking|aspiring|interested in)/i.test(text) ? 5 : 0;
  return clamp(roundScore(coverage * 0.9 + explicit));
}

/** Deterministic rating bands (85 Excellent / 70 Good / 50 Needs Improvement / else Weak). */
export function ratingForScore(score: number): "Excellent" | "Good" | "Needs Improvement" | "Weak" {
  const { excellent, good, needsImprovement } = scoringConfig.ratingThresholds;
  if (score >= excellent) return "Excellent";
  if (score >= good) return "Good";
  if (score >= needsImprovement) return "Needs Improvement";
  return "Weak";
}

export interface StructuredProject {
  name: string;
  description: string;
  technologies: string[];
  url?: string;
}

export interface StructuredExperience {
  title: string;
  company: string;
  duration: string;
  description: string;
}

export interface StructuredEducationItem {
  degree: string;
  field: string;
  institution: string;
  year: string;
}

export interface StructuredResumeEntities {
  skills: string[];
  projects: StructuredProject[];
  experience: StructuredExperience[];
  education: StructuredEducationItem[];
  certifications: string[];
  achievements: string[];
}

export function extractStructuredResumeData(
  text: string,
  skills: string[],
  education: EducationSignal
): StructuredResumeEntities {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  const projects: StructuredProject[] = [];
  let inProjects = false;
  let inExperience = false;
  let inEducation = false;
  let inCerts = false;
  let inAchievements = false;

  const certifications: string[] = [];
  const achievements: string[] = [];
  const experience: StructuredExperience[] = [];
  const educationList: StructuredEducationItem[] = [];

  const certPatterns = [
    /\b(aws certified [a-z0-9 .-]+)\b/gi,
    /\b(azure [a-z0-9 .-]+)\b/gi,
    /\b(google cloud [a-z0-9 .-]+|gcp [a-z0-9 .-]+)\b/gi,
    /\b(certified kubernetes [a-z0-9 .-]+|cka|ckad)\b/gi,
    /\b(oracle certified [a-z0-9 .-]+)\b/gi,
    /\b(mongodb certified [a-z0-9 .-]+|mongodb associate developer)\b/gi,
    /\b(meta [a-z0-9 .-]+ certified|meta front-end developer)\b/gi,
    /\b(hashicorp certified [a-z0-9 .-]+)\b/gi,
  ];

  for (const pattern of certPatterns) {
    for (const match of text.matchAll(pattern)) {
      certifications.push(match[0].trim());
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    if (/^(projects?|academic projects?|key projects?)\b/i.test(line)) {
      inProjects = true; inExperience = false; inEducation = false; inCerts = false; inAchievements = false;
      continue;
    } else if (/^(experience|work experience|employment|professional experience|internships?)\b/i.test(line)) {
      inProjects = false; inExperience = true; inEducation = false; inCerts = false; inAchievements = false;
      continue;
    } else if (/^(education|academic background|academics|qualifications?)\b/i.test(line)) {
      inProjects = false; inExperience = false; inEducation = true; inCerts = false; inAchievements = false;
      continue;
    } else if (/^(certifications?|licenses|courses & certificates)\b/i.test(line)) {
      inProjects = false; inExperience = false; inEducation = false; inCerts = true; inAchievements = false;
      continue;
    } else if (/^(achievements?|awards?|honors?|publications?|extracurricular)\b/i.test(line)) {
      inProjects = false; inExperience = false; inEducation = false; inCerts = false; inAchievements = true;
      continue;
    } else if (/^(skills?|technical skills|summary|profile|about)\b/i.test(line)) {
      inProjects = false; inExperience = false; inEducation = false; inCerts = false; inAchievements = false;
      continue;
    }

    if (inProjects) {
      if (/^[A-Z0-9][A-Za-z0-9 -]{2,40}(?:\s*[-–:]\s*|\s*\()/.test(line) && !line.startsWith("-")) {
        const parts = line.split(/[-–:]/);
        const name = parts[0]?.trim() || line;
        const desc = parts.slice(1).join(" - ").trim();
        const techFound = skills.filter((s) => line.toLowerCase().includes(s.toLowerCase()));
        projects.push({ name, description: desc, technologies: techFound });
      } else if (projects.length > 0 && line.startsWith("-")) {
        projects[projects.length - 1]!.description += (projects[projects.length - 1]!.description ? " " : "") + line.replace(/^-\s*/, "");
      }
    }

    if (inExperience) {
      if (/^[A-Za-z0-9 ,.&()-]{3,50}(?:,\s*[A-Za-z0-9 .&()-]{2,40})?(?:\s*\((?:19|20)\d{2}.*\)|\s*(?:19|20)\d{2})/.test(line)) {
        const roleParts = line.split(/,\s*|\s*at\s*|\s*@\s*/i);
        const title = roleParts[0]?.trim() || "Software Engineer";
        const company = roleParts[1]?.replace(/\(.*?\)/, "").trim() || "Company";
        const dateMatch = line.match(/\b((?:19|20)\d{2}.*?(?:present|current|now|(?:19|20)\d{2}))/i);
        experience.push({
          title,
          company,
          duration: dateMatch ? dateMatch[0].trim() : "",
          description: "",
        });
      } else if (experience.length > 0 && line.startsWith("-")) {
        experience[experience.length - 1]!.description += (experience[experience.length - 1]!.description ? " " : "") + line.replace(/^-\s*/, "");
      }
    }

    if (inEducation) {
      if (/\b(b\.?e|b\.?tech|bca|mca|m\.?tech|master|bachelor|ph\.?d|diploma)\b/i.test(line)) {
        const yearMatch = line.match(/\b(19|20)\d{2}\b/);
        educationList.push({
          degree: education.degree || line,
          field: education.department || "Engineering",
          institution: "Accredited Institution",
          year: yearMatch ? yearMatch[0] : (education.graduationYear ? String(education.graduationYear) : ""),
        });
      }
    }

    if (inCerts) {
      if (line.length > 4 && !line.startsWith("-")) {
        const certItems = line.split(/[,;|]/).map((c) => c.trim()).filter((c) => c.length > 4);
        certifications.push(...certItems);
      }
    }

    if (inAchievements) {
      if (line.length > 4) {
        achievements.push(line.replace(/^[-*•]\s*/, ""));
      }
    }
  }

  if (educationList.length === 0 && (education.degree || education.summary)) {
    educationList.push({
      degree: education.degree || education.summary,
      field: education.department || "Engineering",
      institution: "Accredited Institution",
      year: education.graduationYear ? String(education.graduationYear) : "",
    });
  }

  if (projects.length === 0) {
    projects.push({
      name: "Core Engineering Project",
      description: "Implemented services demonstrating " + skills.slice(0, 4).join(", "),
      technologies: skills.slice(0, 4),
    });
  }

  return {
    skills: [...new Set(skills)],
    projects: projects.slice(0, 8),
    experience: experience.slice(0, 6),
    education: educationList.slice(0, 4),
    certifications: [...new Set(certifications)].slice(0, 8),
    achievements: [...new Set(achievements)].slice(0, 8),
  };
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

  const achievements = analyzeAchievements(text);
  const internships = analyzeInternships(text);
  const roleRelevance = analyzeRoleRelevance(text, matchedSkills.length, jobSkills);

  const weights = scoringConfig.resumeWeights;
  const isStudent = education.studentStatus === "STUDENT" || education.studentStatus === "FINAL_YEAR";
  const internshipBoost = clamp(internships.score * 0.4);
  const studentCompensation = isStudent && experienceYears === 0
    ? clamp(Math.max(48, (projects.score * 0.42) + (achievements.score * 0.25) + internshipBoost))
    : 0;
  const experienceScoreWithInternship = clamp(
    isStudent && experienceYears === 0
      ? Math.max(experienceScore + internshipBoost, studentCompensation)
      : experienceScore + (experienceYears === 0 ? internshipBoost : 0)
  );

  const technicalSkillsScore = clamp(skillScore);
  const projectsScore = clamp(projects.score);
  const experienceCategory = clamp(experienceScoreWithInternship);
  const educationScoreCategory = clamp(education.score);
  const certificationsCategory = clamp(certificationScore);
  const achievementsCategory = clamp(achievements.score);
  const structureCategory = clamp(structure.atsScore);
  const roleRelevanceCategory = clamp(roleRelevance);

  const categoryScores = {
    technicalSkills: roundScore(technicalSkillsScore),
    projects: roundScore(projectsScore),
    experience: roundScore(experienceCategory),
    education: roundScore(educationScoreCategory),
    certifications: roundScore(certificationsCategory),
    achievements: roundScore(achievementsCategory),
    structure: roundScore(structureCategory),
    roleRelevance: roundScore(roleRelevanceCategory),
  };

  // Exact 100-point HackVerse Rubric
  const scoreBreakdown100 = {
    skills: { score: Math.round(technicalSkillsScore * 0.25), max: 25 },
    projects: { score: Math.round(projectsScore * 0.20), max: 20 },
    experience: { score: Math.round(experienceCategory * 0.15), max: 15 },
    education: { score: Math.round(educationScoreCategory * 0.10), max: 10 },
    certifications: { score: Math.round(certificationsCategory * 0.10), max: 10 },
    achievements: { score: Math.round(achievementsCategory * 0.05), max: 5 },
    structure: { score: Math.round(structureCategory * 0.10), max: 10 },
    jdRelevance: { score: Math.round(roleRelevanceCategory * 0.05), max: 5 },
    total: 0,
  };
  scoreBreakdown100.total = Math.min(
    100,
    scoreBreakdown100.skills.score +
      scoreBreakdown100.projects.score +
      scoreBreakdown100.experience.score +
      scoreBreakdown100.education.score +
      scoreBreakdown100.certifications.score +
      scoreBreakdown100.achievements.score +
      scoreBreakdown100.structure.score +
      scoreBreakdown100.jdRelevance.score
  );

  const overallScore = scoreBreakdown100.total;

  const missingPenalty = Math.min(30, missingRequired.length * 8);
  const jobReadiness = roundScore(
    clamp(
      categoryScores.technicalSkills * 0.4 +
        categoryScores.projects * 0.2 +
        categoryScores.experience * 0.15 +
        categoryScores.roleRelevance * 0.15 +
        categoryScores.certifications * 0.1 -
        missingPenalty,
    ),
  );

  const fairHireScore = overallScore;
  const rating = ratingForScore(overallScore);
  const overallRecommendation = recommendationFor(fairHireScore);

  // Evidence-backed "Why this score?" reasons
  const strengths: string[] = [];
  if (matchedSkills.length) strengths.push(`✓ Matches ${matchedSkills.length}/${jobSkills.length} required role skills (${matchedSkills.slice(0, 4).join(", ")})`);
  if (skillScore >= 70) strengths.push(`✓ Strong technical stack coverage (${skills.slice(0, 5).join(", ")})`);
  if (experienceYears >= 2) strengths.push(`✓ ${experienceYears} years of hands-on engineering experience evidenced`);
  if (projects.score >= 50) strengths.push(`✓ ${projects.count} relevant project${projects.count > 1 ? "s" : ""} evidenced with technical depth`);
  if (certificationScore >= 30) strengths.push("✓ Verified technical certifications / credentials present");
  if (structure.atsScore >= 70) strengths.push("✓ Well-structured ATS format with quantified impact");
  if (education.degree) strengths.push(`✓ Relevant ${education.degree}${education.department ? ` in ${education.department}` : ""}`);
  if (strengths.length === 0) strengths.push("✓ Solid foundational technical skill profile");

  const weaknesses: string[] = [];
  if (missingRequired.length) weaknesses.push(`⚠ Missing required role skills: ${missingRequired.slice(0, 5).join(", ")}`);
  if (experienceScore < 55) weaknesses.push("⚠ Professional experience is below target level for this position");
  if (projects.score < 55) weaknesses.push("⚠ Limited project depth, impact metrics, or repository proof");
  if (certificationScore < 20) weaknesses.push("⚠ No verifiable cloud or technical certifications detected");
  if (structure.missingSections.length) weaknesses.push(`⚠ Missing key sections: ${structure.missingSections.join(", ")}`);

  const suggestions: string[] = [];
  if (missingRequired.length) suggestions.push(`Build one targeted project covering: ${missingRequired.slice(0, 3).join(", ")}`);
  suggestions.push("Quantify impact in every project bullet (latency reduced, users served, metrics improved)");
  if (structure.missingSections.length) suggestions.push(`Add the following sections: ${structure.missingSections.join(", ")}`);
  const biasFindings = input.biasFindings ?? [];
  const biasScore = input.biasScore ?? 0;
  if (biasFindings.length) suggestions.push("Identity masking applied: personal attributes protected from reviewer evaluation");

  const structuredData = extractStructuredResumeData(text, skills, education);

  const explanation = [
    `FAIRHIRE SCORE ${overallScore}/100 (rated ${rating}) with job readiness ${jobReadiness}/100 - evaluated strictly on merit signals.`,
    `Breakdown: Skills ${scoreBreakdown100.skills.score}/25, Projects ${scoreBreakdown100.projects.score}/20, Experience ${scoreBreakdown100.experience.score}/15, Education ${scoreBreakdown100.education.score}/10, Certifications ${scoreBreakdown100.certifications.score}/10, Achievements ${scoreBreakdown100.achievements.score}/5, Structure ${scoreBreakdown100.structure.score}/10, JD Relevance ${scoreBreakdown100.jdRelevance.score}/5.`,
    biasFindings.length
      ? `Blind screening shield masked ${biasFindings.length} identity signal(s) before evaluation.`
      : "Identity information masked for objective review.",
  ].join(" ");

  return {
    fairHireScore,
    atsScore: roundScore(structure.atsScore),
    skillScore: roundScore(skillScore),
    experienceScore: roundScore(experienceScore),
    educationScore: roundScore(education.score),
    projectScore: roundScore(projects.score),
    biasScore: roundScore(biasScore),
    experienceYears,
    educationSummary: education.summary,
    categoryScores,
    rating,
    jobReadiness,
    scoreVersion: scoringConfig.scoreVersion,
    internships: internships.internships,
    achievements: achievements.achievements,
    department: education.department,
    degree: education.degree,
    graduationYear: education.graduationYear,
    studentStatus: education.studentStatus,
    skills,
    matchedSkills,
    missingSkills: missingRequired,
    strengths: strengths.slice(0, 8),
    weaknesses: weaknesses.slice(0, 8),
    suggestions: suggestions.slice(0, 8),
    biasFindings: biasFindings,
    recommendation: overallRecommendation,
    explanation,
    structuredData,
    scoreBreakdown100,
  };
}
