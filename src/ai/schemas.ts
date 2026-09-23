import { z } from "zod";

/** AI output is never trusted - every response is validated against these schemas. */
export const resumeAnalysisSchema = z.object({
  fairHireScore: z.number().min(0).max(100),
  atsScore: z.number().min(0).max(100),
  skillScore: z.number().min(0).max(100),
  experienceScore: z.number().min(0).max(100),
  educationScore: z.number().min(0).max(100),
  projectScore: z.number().min(0).max(100),
  biasScore: z.number().min(0).max(100),
  experienceYears: z.number().min(0).max(60),
  educationSummary: z.string().max(300).default(""),
  skills: z.array(z.string()).max(80).default([]),
  matchedSkills: z.array(z.string()).max(80).default([]),
  missingSkills: z.array(z.string()).max(80).default([]),
  strengths: z.array(z.string()).max(20).default([]),
  weaknesses: z.array(z.string()).max(20).default([]),
  suggestions: z.array(z.string()).max(20).default([]),
  biasFindings: z.array(z.string()).max(20).default([]),
  recommendation: z.enum(["Strong Hire", "Hire", "Maybe Hire", "Needs Improvement", "Not Recommended"]),
  explanation: z.string().min(1).max(4000),
  // Structured, deterministic scoring fields. The LLM may NOT set these as the
  // final values - the backend always recomputes them (source of truth).
  categoryScores: z
    .object({
      technicalSkills: z.number().min(0).max(100),
      projects: z.number().min(0).max(100),
      experience: z.number().min(0).max(100),
      education: z.number().min(0).max(100),
      certifications: z.number().min(0).max(100),
      achievements: z.number().min(0).max(100),
      structure: z.number().min(0).max(100),
      roleRelevance: z.number().min(0).max(100),
    })
    .default({
      technicalSkills: 0,
      projects: 0,
      experience: 0,
      education: 0,
      certifications: 0,
      achievements: 0,
      structure: 0,
      roleRelevance: 0,
    }),
  rating: z.enum(["Excellent", "Good", "Needs Improvement", "Weak"]).default("Needs Improvement"),
  jobReadiness: z.number().min(0).max(100).default(0),
  scoreVersion: z.string().default("fairhire-2026.1"),
  internships: z.array(z.string()).max(40).default([]),
  achievements: z.array(z.string()).max(40).default([]),
  department: z.string().nullable().default(null),
  degree: z.string().nullable().default(null),
  graduationYear: z.number().nullable().default(null),
  studentStatus: z.enum(["FINAL_YEAR", "STUDENT", "GRADUATE", "UNKNOWN"]).default("UNKNOWN"),
  structuredData: z
    .object({
      skills: z.array(z.string()).default([]),
      projects: z
        .array(
          z.object({
            name: z.string(),
            description: z.string().default(""),
            technologies: z.array(z.string()).default([]),
            url: z.string().optional(),
          }),
        )
        .default([]),
      experience: z
        .array(
          z.object({
            title: z.string().default(""),
            company: z.string().default(""),
            duration: z.string().default(""),
            description: z.string().default(""),
          }),
        )
        .default([]),
      education: z
        .array(
          z.object({
            degree: z.string().default(""),
            field: z.string().default(""),
            institution: z.string().default(""),
            year: z.string().default(""),
          }),
        )
        .default([]),
      certifications: z.array(z.string()).default([]),
      achievements: z.array(z.string()).default([]),
    })
    .default({
      skills: [],
      projects: [],
      experience: [],
      education: [],
      certifications: [],
      achievements: [],
    }),
  scoreBreakdown100: z
    .object({
      skills: z.object({ score: z.number(), max: z.number().default(25) }).default({ score: 0, max: 25 }),
      projects: z.object({ score: z.number(), max: z.number().default(20) }).default({ score: 0, max: 20 }),
      experience: z.object({ score: z.number(), max: z.number().default(15) }).default({ score: 0, max: 15 }),
      education: z.object({ score: z.number(), max: z.number().default(10) }).default({ score: 0, max: 10 }),
      certifications: z.object({ score: z.number(), max: z.number().default(10) }).default({ score: 0, max: 10 }),
      achievements: z.object({ score: z.number(), max: z.number().default(5) }).default({ score: 0, max: 5 }),
      structure: z.object({ score: z.number(), max: z.number().default(10) }).default({ score: 0, max: 10 }),
      jdRelevance: z.object({ score: z.number(), max: z.number().default(5) }).default({ score: 0, max: 5 }),
      total: z.number().default(0),
    })
    .default({
      skills: { score: 0, max: 25 },
      projects: { score: 0, max: 20 },
      experience: { score: 0, max: 15 },
      education: { score: 0, max: 10 },
      certifications: { score: 0, max: 10 },
      achievements: { score: 0, max: 5 },
      structure: { score: 0, max: 10 },
      jdRelevance: { score: 0, max: 5 },
      total: 0,
    }),
  mlAssessment: z
    .object({
      score: z.number(),
      confidence: z.number(),
      status: z.string(),
      feature_importances: z.record(z.string(), z.number()).default({}),
      model_type: z.string().default("Random Forest Regressor (Prototype Demo)"),
      human_review_required: z.boolean().default(true),
      disclaimer: z.string().default("AI-assisted assessment. Final hiring decision rests with human HR reviewer."),
    })
    .optional(),
});
export type ResumeAnalysisResult = z.infer<typeof resumeAnalysisSchema>;
export type StructuredResumeData = ResumeAnalysisResult["structuredData"];
export type ScoreBreakdown100 = ResumeAnalysisResult["scoreBreakdown100"];
export type CategoryScoreBreakdown = ResumeAnalysisResult["categoryScores"];

export const interviewQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(8).max(600),
        category: z.enum(["Technical", "Behavioral", "System Design", "Coding"]),
        difficulty: z.enum(["Easy", "Medium", "Hard"]),
        expectedSignals: z.array(z.string()).max(8).default([]),
      }),
    )
    .min(1)
    .max(12),
});

export const interviewEvaluationSchema = z.object({
  evaluations: z
    .array(z.object({ questionId: z.string(), score: z.number().min(0).max(100), feedback: z.string().max(1200) }))
    .min(1),
  overallScore: z.number().min(0).max(100),
  recommendation: z.enum(["Strong Hire", "Hire", "Maybe Hire", "Needs Improvement", "Not Recommended"]),
  feedback: z.string().max(3000),
});

export const careerPlanSchema = z.object({
  targetRole: z.string().max(140),
  readinessScore: z.number().min(0).max(100),
  skillGaps: z.array(z.string()).max(20).default([]),
  roadmap: z
    .array(z.object({ phase: z.string().max(80), focus: z.string().max(300), durationWeeks: z.number().min(1).max(52) }))
    .max(8)
    .default([]),
  projectIdeas: z.array(z.string()).max(10).default([]),
  resources: z.array(z.string()).max(10).default([]),
  summary: z.string().max(2000),
});
export type CareerPlanResult = z.infer<typeof careerPlanSchema>;

export const digitalProfileAnalysisSchema = z.object({
  score: z.number().min(0).max(100),
  skills: z.array(z.string()).max(50).default([]),
  strengths: z.array(z.string()).max(12).default([]),
  improvements: z.array(z.string()).max(12).default([]),
  explanation: z.string().max(2000),
});
export type DigitalProfileAnalysis = z.infer<typeof digitalProfileAnalysisSchema>;
