"use client";

import {
  ArrowRight,
  Bot,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";
import type { TrainerQuestion } from "@/constants/learning-data";
import type { TrainerEvaluationResult } from "@/services/learning/learning.service";

export interface AiTrainerViewProps {
  courseId: string;
  courseTitle: string;
  questions: TrainerQuestion[];
}

export function AiTrainerView({
  courseId,
  courseTitle,
  questions,
}: AiTrainerViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [candidateAnswer, setCandidateAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState<TrainerEvaluationResult | null>(null);

  if (!questions || questions.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-sm text-[var(--muted-foreground)]">
          No practice questions available for this track yet.
        </CardContent>
      </Card>
    );
  }

  const currentQ = questions[currentIndex];

  async function handleSubmit() {
    if (!candidateAnswer.trim()) {
      toast.error("Please enter an answer first");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiClient.post<{
        questionId: string;
        evaluation: TrainerEvaluationResult;
      }>("/api/learning/trainer/evaluate", {
        courseId,
        questionId: currentQ.id,
        answer: candidateAnswer,
      });

      setEvaluation(res.evaluation);
      toast.success(`Evaluated: ${res.evaluation.score}/10`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Evaluation failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleNextQuestion() {
    setCandidateAnswer("");
    setEvaluation(null);
    setCurrentIndex((prev) => (prev + 1) % questions.length);
  }

  return (
    <div className="space-y-4">
      <Card className="border-[var(--primary)]/30 bg-gradient-to-br from-[var(--surface)] to-[color-mix(in_oklab,var(--primary)_5%,transparent)]">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--primary)] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">AI Trainer</CardTitle>
                <CardDescription className="text-xs">
                  Interactive conceptual interview practice for {courseTitle}
                </CardDescription>
              </div>
            </div>

            <Badge tone="primary" className="text-xs font-mono">
              Question {currentIndex + 1} of {questions.length}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Question Box */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <Badge tone="accent" className="text-[10px]">
                {currentQ.category}
              </Badge>
            </div>
            <p className="text-sm font-medium text-[var(--foreground)] leading-relaxed">
              {currentQ.question}
            </p>
            {currentQ.hints && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                <Lightbulb className="h-3.5 w-3.5 text-[var(--primary)] shrink-0" />
                <span>Hint: {currentQ.hints}</span>
              </p>
            )}
          </div>

          {/* Answer Input */}
          {!evaluation ? (
            <div className="space-y-3">
              <Textarea
                placeholder="Type your explanation here. Focus on core concepts, terminology, and practical code behavior..."
                value={candidateAnswer}
                onChange={(e) => setCandidateAnswer(e.target.value)}
                rows={4}
                className="text-xs"
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="gradient"
                  loading={isSubmitting}
                  onClick={handleSubmit}
                  className="text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Submit Answer
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 animate-in fade-in">
              {/* Score Header */}
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div>
                  <span className="text-xs text-[var(--muted-foreground)]">AI Assessment</span>
                  <p className="text-sm font-bold text-[var(--foreground)]">
                    {evaluation.feedback}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-extrabold text-[var(--primary)]">
                    {evaluation.score}
                  </span>
                  <span className="text-xs text-[var(--muted-foreground)]"> / 10</span>
                </div>
              </div>

              {/* Your Answer */}
              <div className="rounded-lg bg-[var(--surface-muted)] p-3 text-xs">
                <span className="font-semibold text-[var(--muted-foreground)] block mb-1">
                  Your Response:
                </span>
                <p className="text-[var(--foreground)]">{candidateAnswer}</p>
              </div>

              {/* Strengths & Improvement */}
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="space-y-1.5 rounded-lg border border-[var(--border)] p-3">
                  <span className="font-semibold text-[var(--success)] flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Strengths:
                  </span>
                  <ul className="space-y-1 text-[var(--muted-foreground)]">
                    {evaluation.strengths.map((str, idx) => (
                      <li key={`str-${idx}`}>• {str}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5 rounded-lg border border-[var(--border)] p-3">
                  <span className="font-semibold text-[var(--warning)] flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5" /> Areas to Improve:
                  </span>
                  <ul className="space-y-1 text-[var(--muted-foreground)]">
                    {evaluation.improve.map((imp, idx) => (
                      <li key={`imp-${idx}`}>• {imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Next Question Button */}
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="gradient"
                  onClick={handleNextQuestion}
                  className="text-xs font-semibold"
                >
                  Next Question <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
