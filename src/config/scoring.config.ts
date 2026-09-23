/**
 * FairHire scoring weights. Everything configurable so hiring teams can tune
 * the model without touching business logic.
 */
export const scoringConfig = {
  /** Version of the scoring model that produced a result. */
  scoreVersion: "fairhire-2026.1",
  /**
   * Deterministic 8-category weights. Sum = 1.0 (100%).
   * The backend computes these - the LLM only explains the result.
   */
  resumeWeights: {
    technicalSkills: 0.25,
    projects: 0.2,
    internshipExperience: 0.15,
    education: 0.1,
    certifications: 0.1,
    achievements: 0.05,
    structure: 0.1,
    roleRelevance: 0.05,
  },
  digitalWeights: {
    resume: 0.4,
    github: 0.25,
    leetcode: 0.15,
    linkedin: 0.1,
    portfolio: 0.1,
  },
  recommendationThresholds: {
    strongHire: 85,
    hire: 70,
    maybe: 55,
  },
  /** Resume rating bands (inclusive lower bound). */
  ratingThresholds: {
    excellent: 85,
    good: 70,
    needsImprovement: 50,
  },
  /** Maximum acceptable bias signal score before the resume is flagged. */
  biasAlertThreshold: 25,
} as const;

export type RecommendationLevel =
  | "Strong Hire"
  | "Hire"
  | "Maybe Hire"
  | "Needs Improvement"
  | "Not Recommended";
