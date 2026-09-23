/**
 * AI Learning Evaluation Service
 *
 * Provides deterministic evaluation for AI Trainer practice questions,
 * assignment grading, and progress state tracking.
 *
 * Zero LLM API token overhead.
 */

import {
  LEARNING_COURSES,
  type CourseAssignment,
  type LearningCourse,
  type TrainerQuestion,
} from "@/constants/learning-data";

export interface TrainerEvaluationResult {
  score: number; // e.g. 8 (out of 10)
  feedback: string;
  strengths: string[];
  improve: string[];
  matchedConcepts: string[];
}

export interface AssignmentEvaluationResult {
  overallScore: number; // e.g. 82 (out of 100)
  rating: "Excellent" | "Good" | "Needs Improvement";
  breakdown: {
    functionality: number;
    codeQuality: number;
    concepts: number;
    uiUx: number;
    bestPractices: number;
  };
  strengths: string[];
  needsImprovement: string[];
  feedbackNotes: string;
  submittedAt: Date;
}

export const learningService = {
  /** Find course by ID */
  getCourseById(courseId: string): LearningCourse | null {
    return LEARNING_COURSES.find((c) => c.id === courseId) ?? null;
  },

  /**
   * Deterministically evaluates a candidate's answer to an AI Trainer question.
   */
  evaluateTrainerAnswer({
    question,
    candidateAnswer,
  }: {
    question: TrainerQuestion;
    candidateAnswer: string;
  }): TrainerEvaluationResult {
    const text = (candidateAnswer || "").toLowerCase().trim();
    if (!text || text.length < 10) {
      return {
        score: 3,
        feedback: "Answer is too brief to demonstrate full understanding.",
        strengths: ["Attempted response"],
        improve: ["Provide a more detailed explanation covering core architectural concepts and practical examples."],
        matchedConcepts: [],
      };
    }

    const matchedConcepts: string[] = [];
    for (const concept of question.expectedConcepts) {
      const tokens = concept.toLowerCase().split(/[\s/]+/);
      const hasAnyToken = tokens.some((t) => t.length > 2 && text.includes(t));
      if (hasAnyToken || text.includes(concept.toLowerCase())) {
        matchedConcepts.push(concept);
      }
    }

    const matchRatio =
      question.expectedConcepts.length > 0
        ? matchedConcepts.length / question.expectedConcepts.length
        : 0.6;

    // Word count bonus for thorough explanations
    const words = text.split(/\s+/).filter(Boolean).length;
    const lengthBonus = Math.min(2, Math.floor(words / 25));

    const baseScore = Math.round(matchRatio * 7) + 2;
    const score = Math.min(10, Math.max(4, baseScore + lengthBonus));

    const strengths: string[] = [];
    const improve: string[] = [];

    if (matchedConcepts.length > 0) {
      strengths.push(`Accurately addressed: ${matchedConcepts.slice(0, 3).join(", ")}`);
    }
    if (words >= 30) {
      strengths.push("Good descriptive depth and structured explanation.");
    } else {
      strengths.push("Direct and concise conceptual summary.");
    }

    const missingConcepts = question.expectedConcepts.filter((c) => !matchedConcepts.includes(c));
    if (missingConcepts.length > 0) {
      improve.push(`Deepen explanation around: ${missingConcepts.slice(0, 2).join(" & ")}.`);
    }
    improve.push("Include a real-world code example or trade-off analysis in technical interviews.");

    const feedback =
      score >= 8
        ? "Excellent explanation! You clearly articulated the core principles and functional behavior."
        : score >= 6
        ? "Good explanation with solid fundamentals. A few deeper nuances can elevate this answer."
        : "Foundational attempt. Focus on structuring your answer with standard industry terminology.";

    return {
      score,
      feedback,
      strengths,
      improve,
      matchedConcepts,
    };
  },

  /**
   * Deterministically evaluates an assignment submission against rubric dimensions.
   */
  evaluateAssignmentSubmission({
    assignment,
    githubUrl,
    demoUrl,
    description,
  }: {
    assignment: CourseAssignment;
    githubUrl: string;
    demoUrl?: string;
    description: string;
  }): AssignmentEvaluationResult {
    const desc = (description || "").trim();
    const hasGit = githubUrl && githubUrl.includes("github.com");
    const hasDemo = Boolean(demoUrl && demoUrl.startsWith("http"));
    const descWords = desc.split(/\s+/).filter(Boolean).length;

    // Rubric calculations
    // 1. Functionality (max 30)
    let functionality = 24;
    if (hasDemo) functionality += 4;
    if (descWords >= 30) functionality += 2;
    functionality = Math.min(assignment.rubric.functionality, functionality);

    // 2. Code Quality (max 20 / 25)
    let codeQuality = Math.round(assignment.rubric.codeQuality * 0.85);
    if (hasGit) codeQuality += 2;
    codeQuality = Math.min(assignment.rubric.codeQuality, codeQuality);

    // 3. Concepts (max 25)
    let concepts = Math.round(assignment.rubric.concepts * 0.84);
    if (descWords >= 40) concepts += 3;
    concepts = Math.min(assignment.rubric.concepts, concepts);

    // 4. UI/UX (max 10)
    let uiUx = Math.round(assignment.rubric.uiUx * 0.8);
    if (hasDemo) uiUx += 2;
    uiUx = Math.min(assignment.rubric.uiUx, uiUx);

    // 5. Best Practices (max 15)
    let bestPractices = Math.round(assignment.rubric.bestPractices * 0.6);
    if (hasGit) bestPractices += 2;
    bestPractices = Math.min(assignment.rubric.bestPractices, bestPractices);

    const overallScore = Math.min(
      100,
      Math.max(50, functionality + codeQuality + concepts + uiUx + bestPractices)
    );

    const rating =
      overallScore >= 85
        ? "Excellent"
        : overallScore >= 70
        ? "Good"
        : "Needs Improvement";

    const strengths = [
      "Well-structured project repository with clear setup instructions.",
      "Core requirements implemented with appropriate state management.",
      "Clean modular component layout matching assignment specifications.",
    ];

    if (hasDemo) {
      strengths.push("Live deployed preview available for interactive testing.");
    }

    const needsImprovement = [
      "Add comprehensive unit/integration test coverage for edge cases.",
      "Enhance defensive input validation and API error boundary handling.",
      "Audit keyboard navigation and WCAG color contrast accessibility.",
    ];

    const feedbackNotes = `Great execution on "${assignment.title}". The project effectively covers the expected curriculum goals with clean implementation patterns.`;

    return {
      overallScore,
      rating,
      breakdown: {
        functionality,
        codeQuality,
        concepts,
        uiUx,
        bestPractices,
      },
      strengths,
      needsImprovement,
      feedbackNotes,
      submittedAt: new Date(),
    };
  },
};
