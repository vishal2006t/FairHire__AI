/**
 * Test suite for AI Learning Portal, Voice Interview & Evaluation Services
 */

import {
  LEARNING_COURSES,
  getRecommendedCourses,
} from "../src/constants/learning-data";
import { learningService } from "../src/services/learning/learning.service";

function runLearningPortalTests() {
  console.log("=================================================");
  console.log("TESTING LEARNING CATALOG & COURSE METADATA");
  console.log("=================================================");

  console.log(`Total catalog courses: ${LEARNING_COURSES.length}`);
  if (LEARNING_COURSES.length < 5) {
    throw new Error("Learning catalog has too few courses!");
  }

  for (const course of LEARNING_COURSES) {
    if (!course.id || !course.title || !course.skill || !course.modules.length) {
      throw new Error(`Invalid course metadata for course: ${course.id}`);
    }
    if (!course.assignment || !course.assignment.requirements.length) {
      throw new Error(`Course ${course.id} missing valid assignment specifications!`);
    }
    if (!course.trainerQuestions || !course.trainerQuestions.length) {
      throw new Error(`Course ${course.id} missing AI Trainer questions!`);
    }
  }
  console.log("✓ All courses have valid modules, AI Trainer questions, and assignment rubrics.");

  console.log("\n=================================================");
  console.log("TESTING DYNAMIC RECOMMENDATION ENGINE");
  console.log("=================================================");

  // Scenario 1: CSE Student targeting Frontend Developer with React skill gap
  const frontendRecs = getRecommendedCourses({
    candidateSkills: ["HTML", "CSS", "JavaScript"],
    department: "CSE",
    targetRole: "Frontend Developer",
    skillGaps: ["React", "TypeScript", "Next.js"],
  });

  console.log("Frontend Recommendations Top 2:", frontendRecs.recommended.slice(0, 2).map((c) => ({
    title: c.title,
    skill: c.skill,
    type: c.type,
  })));

  if (!frontendRecs.recommended.some((c) => c.skill === "React")) {
    throw new Error("Recommendation engine failed to prioritize React course for React skill gap!");
  }

  // Scenario 2: ECE Student targeting Embedded Engineer
  const eceRecs = getRecommendedCourses({
    candidateSkills: ["C", "Digital Electronics"],
    department: "ECE",
    targetRole: "Embedded Engineer",
    skillGaps: ["Embedded C", "Microcontrollers", "RTOS"],
  });

  console.log("ECE Recommendations Top 1:", eceRecs.recommended[0]?.title);
  if (eceRecs.recommended[0]?.skill !== "Embedded C") {
    throw new Error("Recommendation engine failed to prioritize Embedded C for ECE Embedded Engineer!");
  }

  console.log("\n=================================================");
  console.log("TESTING AI TRAINER EVALUATION (DETERMINISTIC)");
  console.log("=================================================");

  const reactCourse = learningService.getCourseById("course-react-fundamentals")!;
  const q1 = reactCourse.trainerQuestions[0];

  // Test good detailed answer
  const goodEval = learningService.evaluateTrainerAnswer({
    question: q1,
    candidateAnswer:
      "A React component is a reusable piece of UI that manages its own state and props. Functional components return JSX to render UI on the screen.",
  });

  console.log("Good Answer Evaluation:", {
    score: `${goodEval.score}/10`,
    feedback: goodEval.feedback,
    matchedConcepts: goodEval.matchedConcepts,
  });

  if (goodEval.score < 7) {
    throw new Error(`Expected score >= 7 for good answer, got ${goodEval.score}`);
  }

  // Test short weak answer
  const weakEval = learningService.evaluateTrainerAnswer({
    question: q1,
    candidateAnswer: "it is code",
  });

  console.log("Weak Answer Evaluation:", {
    score: `${weakEval.score}/10`,
    feedback: weakEval.feedback,
  });

  if (weakEval.score > 5) {
    throw new Error(`Expected low score for weak answer, got ${weakEval.score}`);
  }

  console.log("\n=================================================");
  console.log("TESTING AI ASSIGNMENT EVALUATION & RUBRICS");
  console.log("=================================================");

  const assignEval = learningService.evaluateAssignmentSubmission({
    assignment: reactCourse.assignment,
    githubUrl: "https://github.com/student/react-todo-app",
    demoUrl: "https://react-todo-app.vercel.app",
    description:
      "Implemented a responsive React Todo application with localStorage persistence, category filters, task completion metrics, and accessible keyboard navigation.",
  });

  console.log("Assignment Review:", {
    overallScore: `${assignEval.overallScore}/100`,
    rating: assignEval.rating,
    breakdown: assignEval.breakdown,
    strengthsCount: assignEval.strengths.length,
    needsImprovementCount: assignEval.needsImprovement.length,
  });

  if (assignEval.overallScore < 70) {
    throw new Error(`Expected passing score for full submission, got ${assignEval.overallScore}`);
  }
  if (!assignEval.breakdown.functionality || !assignEval.breakdown.codeQuality) {
    throw new Error("Missing rubric breakdown dimensions!");
  }

  console.log("\n>>> ALL AI LEARNING PORTAL & VOICE INTERVIEW TESTS PASSED WITH 100% SUCCESS! <<<");
}

runLearningPortalTests();
