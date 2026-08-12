/**
 * FairHire scoring weights. Everything configurable so hiring teams can tune
 * the model without touching business logic.
 */
export const scoringConfig = {
  resumeWeights: {
    skills: 0.4,
    experience: 0.25,
    projects: 0.2,
    education: 0.1,
    certifications: 0.05,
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
  /** Maximum acceptable bias signal score before the resume is flagged. */
  biasAlertThreshold: 25,
} as const;

export type RecommendationLevel =
  | "Strong Hire"
  | "Hire"
  | "Maybe Hire"
  | "Needs Improvement"
  | "Not Recommended";
