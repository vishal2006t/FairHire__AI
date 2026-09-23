/**
 * Blind recruitment pipeline.
 *
 * Every resume is stripped of identity signals BEFORE it reaches any evaluation
 * engine. The bias report is kept for the candidate (so they can clean their CV)
 * but the evaluation itself only ever sees the anonymised text.
 */

export interface BiasFinding {
  category: string;
  evidence: string;
}

export interface AnonymizationResult {
  anonymizedText: string;
  findings: BiasFinding[];
  /** 0 = fully identity neutral, 100 = saturated with identity signals. */
  biasScore: number;
}

interface DetectorRule {
  category: string;
  pattern: RegExp;
  replacement: string;
  weight: number;
}

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const PHONE = /(\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g;

const DETECTORS: DetectorRule[] = [
  {
    category: "Gender",
    pattern: /\b(gender|sex)\s*[:\-]?\s*(male|female|man|woman|other|non[- ]?binary)\b/gi,
    replacement: "[REDACTED_GENDER]",
    weight: 14,
  },
  { category: "Gender", pattern: /\b(mr\.|mrs\.|ms\.|miss)\s+[a-z]+/gi, replacement: "[REDACTED_TITLE]", weight: 8 },
  {
    // Standalone demographic tokens on a personal-details line, e.g. "Female, 24, Chennai".
    category: "Gender",
    pattern: /(^|[\n,;|])\s*(male|female|non[- ]?binary|transgender)\s*(?=[\n,;|]|$)/gi,
    replacement: "$1 [REDACTED_GENDER]",
    weight: 14,
  },
  {
    category: "Age / Date of birth",
    pattern: /\b\d{1,2}\s*(?:years?|yrs?)\s*old\b/gi,
    replacement: "[REDACTED_AGE]",
    weight: 14,
  },
  {
    // "Chennai, India" style location lines.
    category: "Location",
    pattern:
      /\b[A-Z][a-zA-Z.'-]{2,20},\s*(India|USA|United States|UK|United Kingdom|Canada|Australia|Germany|France|Netherlands|Singapore|UAE|Pakistan|Bangladesh|Sri Lanka|Nepal|Nigeria|Kenya|Brazil|Mexico|Japan|China|Philippines|Indonesia|Poland|Spain|Italy|Ireland)\b/g,
    replacement: "[REDACTED_LOCATION]",
    weight: 10,
  },
  {
    category: "Age / Date of birth",
    pattern: /\b(date of birth|d\.?o\.?b\.?|birth\s*date|age)\s*[:\-]?\s*[a-z0-9,/\- ]{2,24}/gi,
    replacement: "[REDACTED_AGE]",
    weight: 14,
  },
  {
    category: "Marital status",
    pattern: /\b(marital status|marital)\s*[:\-]?\s*(single|married|divorced|widowed)\b/gi,
    replacement: "[REDACTED_MARITAL_STATUS]",
    weight: 10,
  },
  {
    category: "Nationality",
    pattern: /\b(nationality|citizenship|country of origin)\s*[:\-]?\s*[a-z ]{3,24}/gi,
    replacement: "[REDACTED_NATIONALITY]",
    weight: 12,
  },
  {
    category: "Religion",
    pattern: /\b(religion|caste|community|race|ethnicity)\s*[:\-]?\s*[a-z ]{3,24}/gi,
    replacement: "[REDACTED_PROTECTED_ATTRIBUTE]",
    weight: 16,
  },
  {
    category: "Address",
    pattern: /\b(address|residence|permanent address|current address|located at|city|pin ?code|postal code|zip)\s*[:\-]?\s*[^\n]{3,80}/gi,
    replacement: "[REDACTED_LOCATION]",
    weight: 10,
  },
  { category: "Photo", pattern: /\b(photo|photograph|headshot|profile picture|passport size)\b/gi, replacement: "[REDACTED_PHOTO]", weight: 8 },
  {
    category: "Personal details block",
    pattern: /\b(father'?s name|mother'?s name|spouse|guardian|blood group|passport (no|number)|aadhaar|ssn)\s*[:\-]?\s*[^\n]{0,60}/gi,
    replacement: "[REDACTED_PERSONAL_DETAILS]",
    weight: 12,
  },
  {
    category: "Institution prestige",
    pattern: /\b(rank(ed)?\s*#?\d{1,3}\s*(nationally|in india|worldwide|globally)|tier\s*[-]?\s*[123]\s*college|ivy league)\b/gi,
    replacement: "[REDACTED_INSTITUTION_PRESTIGE]",
    weight: 6,
  },
];

export function formatCandidateId(candidateId?: string): string {
  if (!candidateId) return "CANDIDATE-FH-1024";
  const clean = candidateId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const suffix = clean.length >= 4 ? clean.slice(0, 4) : "1024";
  return `CANDIDATE-FH-${suffix}`;
}

/** Removes a likely candidate name from the top header lines of the document. */
function maskHeaderName(text: string, findings: BiasFinding[], candidateHandle = "CANDIDATE-FH-1024"): string {
  const lines = text.split("\n");
  const scanDepth = Math.min(5, lines.length);
  let nameMasked = false;

  for (let i = 0; i < scanDepth; i += 1) {
    const line = lines[i]!.trim();
    if (!line || line.length > 50) continue;
    const words = line.split(/\s+/);
    const looksLikeName =
      words.length >= 2 &&
      words.length <= 4 &&
      words.every((word) => /^[A-Z][a-zA-Z.'-]{1,25}$/.test(word)) &&
      !/(resume|curriculum|vitae|cv|engineer|developer|profile|summary|portfolio|software)/i.test(line);
    if (looksLikeName) {
      findings.push({ category: "Name", evidence: "Full name detected in document header" });
      lines[i] = `${candidateHandle}\n[IDENTITY INFORMATION MASKED]`;
      nameMasked = true;
      break;
    }
  }

  if (!nameMasked) {
    lines.unshift(`${candidateHandle}\n[IDENTITY INFORMATION MASKED]`);
  }

  return lines.join("\n");
}

export function anonymizeResumeText(rawText: string, candidateId?: string): AnonymizationResult {
  const findings: BiasFinding[] = [];
  let weight = 0;
  let text = rawText;
  const candidateHandle = formatCandidateId(candidateId);

  text = maskHeaderName(text, findings, candidateHandle);
  if (findings.length) weight += 12;

  for (const rule of DETECTORS) {
    const matches = text.match(rule.pattern);
    if (matches && matches.length > 0) {
      findings.push({ category: rule.category, evidence: matches[0]!.trim().slice(0, 90) });
      weight += rule.weight;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }

  // Contact identifiers are removed from the evaluation copy but are not bias signals.
  text = text.replace(EMAIL, "[REDACTED_EMAIL]").replace(PHONE, "[REDACTED_PHONE]");

  return {
    anonymizedText: text.trim(),
    findings,
    biasScore: Math.min(100, weight),
  };
}

/** Normalises OCR / PDF noise into clean, section-aware plain text. */
export function cleanExtractedText(input: string): string {
  return input
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[•▪●◦‣]/g, "- ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}
