import { nanoid } from "nanoid";
import type { InterviewAnswer, InterviewQuestion } from "@/db/schema";
import { clamp, roundScore } from "@/lib/utils";
import type { RecommendationLevel } from "@/config/scoring.config";

/**
 * Deterministic interview generator + evaluator.
 * Structured question templates are instantiated against the candidate's own
 * skill set so the interview is always relevant and never identity based.
 */

type Category = InterviewQuestion["category"];
type Difficulty = InterviewQuestion["difficulty"];

interface Template {
  category: Category;
  difficulty: Difficulty;
  build: (skill: string, role: string) => string;
  signals: string[];
}

const TEMPLATES: Template[] = [
  {
    category: "Technical",
    difficulty: "Medium",
    build: (skill) => `Explain how you would debug a production issue in a ${skill} codebase where latency suddenly doubled. Walk through your instrumentation and hypotheses.`,
    signals: ["metrics", "profiling", "hypothesis", "root cause", "monitoring"],
  },
  {
    category: "Technical",
    difficulty: "Hard",
    build: (skill) => `What are the most common performance pitfalls when working with ${skill}, and how have you mitigated them in a real project?`,
    signals: ["caching", "batching", "memory", "benchmark", "trade-off"],
  },
  {
    category: "Coding",
    difficulty: "Medium",
    build: () => "Design a function that returns the top K most frequent elements in a stream of integers. State the time and space complexity and justify your data structure choice.",
    signals: ["heap", "hash map", "o(n log k)", "complexity", "edge case"],
  },
  {
    category: "Coding",
    difficulty: "Easy",
    build: () => "Given two sorted arrays, describe an algorithm to merge them in place with minimal extra memory. What edge cases matter?",
    signals: ["two pointer", "in place", "edge case", "complexity"],
  },
  {
    category: "System Design",
    difficulty: "Hard",
    build: (_skill, role) => `Design a scalable service for a ${role} platform that ingests 10k events per second and serves aggregated analytics with sub-second latency.`,
    signals: ["queue", "partition", "cache", "scaling", "consistency", "availability"],
  },
  {
    category: "System Design",
    difficulty: "Medium",
    build: () => "How would you design an idempotent file upload and processing pipeline that survives worker crashes?",
    signals: ["idempotency", "retry", "queue", "checkpoint", "storage"],
  },
  {
    category: "Behavioral",
    difficulty: "Medium",
    build: () => "Describe a technical decision you made that turned out to be wrong. How did you detect it and what did you change?",
    signals: ["situation", "action", "result", "learning", "ownership"],
  },
  {
    category: "Behavioral",
    difficulty: "Easy",
    build: () => "Tell us about a time you improved a process or codebase for your team without being asked.",
    signals: ["initiative", "impact", "collaboration", "measurable"],
  },
];

export function generateInterviewQuestions(input: { role: string; skills: string[]; count: number }): InterviewQuestion[] {
  const skills = input.skills.length ? input.skills : ["JavaScript", "system design", "databases"];
  const questions: InterviewQuestion[] = [];
  for (let i = 0; i < input.count; i += 1) {
    const template = TEMPLATES[i % TEMPLATES.length]!;
    const skill = skills[i % skills.length]!;
    questions.push({
      id: nanoid(10),
      question: template.build(skill, input.role),
      category: template.category,
      difficulty: template.difficulty,
      expectedSignals: template.signals,
    });
  }
  return questions;
}

function scoreAnswer(question: InterviewQuestion, answer: string): { score: number; feedback: string } {
  const normalized = answer.toLowerCase();
  const words = normalized.split(/\s+/).filter(Boolean).length;
  const signals = question.expectedSignals ?? [];
  const hits = signals.filter((signal) => normalized.includes(signal.toLowerCase()));

  const depthScore = clamp(Math.min(45, (words / 140) * 45));
  const signalScore = signals.length ? (hits.length / signals.length) * 40 : 20;
  const structureScore =
    (/(first|then|finally|step)/.test(normalized) ? 8 : 0) +
    (/(because|therefore|trade-?off|however)/.test(normalized) ? 7 : 0);

  const score = roundScore(depthScore + signalScore + structureScore);
  const missing = signals.filter((signal) => !hits.includes(signal)).slice(0, 3);
  const feedback = [
    words < 45 ? "Answer is too brief - interviewers need reasoning, not conclusions." : "Good level of detail.",
    hits.length ? `Covered key signals: ${hits.slice(0, 4).join(", ")}.` : "Key technical signals were missing.",
    missing.length ? `Strengthen by addressing: ${missing.join(", ")}.` : "Signal coverage is complete.",
  ].join(" ");
  return { score, feedback };
}

export function evaluateInterviewDeterministic(
  questions: InterviewQuestion[],
  submitted: { questionId: string; answer: string }[],
): { answers: InterviewAnswer[]; overallScore: number; recommendation: RecommendationLevel; feedback: string } {
  const answers: InterviewAnswer[] = submitted.map((entry) => {
    const question = questions.find((q) => q.id === entry.questionId);
    if (!question) return { questionId: entry.questionId, answer: entry.answer, score: 0, feedback: "Question not found in this interview." };
    const { score, feedback } = scoreAnswer(question, entry.answer);
    return { questionId: entry.questionId, answer: entry.answer, score, feedback };
  });

  const overallScore = answers.length ? roundScore(answers.reduce((sum, a) => sum + a.score, 0) / answers.length) : 0;
  const recommendation: RecommendationLevel =
    overallScore >= 85 ? "Strong Hire" : overallScore >= 70 ? "Hire" : overallScore >= 55 ? "Maybe Hire" : overallScore >= 35 ? "Needs Improvement" : "Not Recommended";

  const strongest = [...answers].sort((a, b) => b.score - a.score)[0];
  const weakest = [...answers].sort((a, b) => a.score - b.score)[0];
  const feedback = [
    `Overall interview score ${overallScore}/100 across ${answers.length} answered question(s).`,
    strongest ? `Strongest response scored ${strongest.score}/100.` : "",
    weakest && weakest !== strongest ? `Weakest response scored ${weakest.score}/100 - focus your preparation there.` : "",
    "Scoring is based purely on technical depth, structure and reasoning quality.",
  ]
    .filter(Boolean)
    .join(" ");

  return { answers, overallScore, recommendation, feedback };
}
