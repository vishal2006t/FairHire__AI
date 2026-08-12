"use client";

import { Bot, Play } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, recommendationTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Progress } from "@/components/ui/feedback";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";

interface Question {
  id: string;
  question: string;
  category: string;
  difficulty: string;
}

interface AnswerResult {
  questionId: string;
  answer: string;
  score: number;
  feedback: string;
}

interface InterviewState {
  id: string;
  role: string;
  status: string;
  questions: Question[];
  answers: AnswerResult[];
  overallScore: number;
  recommendation: string | null;
  feedback: string | null;
}

export function InterviewWorkspace({ initialInterviews }: { initialInterviews: InterviewState[] }) {
  const [interviews, setInterviews] = useState(initialInterviews);
  const [active, setActive] = useState<InterviewState | null>(initialInterviews[0] ?? null);
  const [role, setRole] = useState("Full Stack Engineer");
  const [count, setCount] = useState(5);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function createInterview() {
    setBusy(true);
    const toastId = toast.loading("Generating a structured interview...");
    try {
      const interview = await apiClient.post<InterviewState>("/api/interview/create", { role, questionCount: count, focusSkills: [] });
      setInterviews([interview, ...interviews]);
      setActive(interview);
      setAnswers({});
      toast.success("Interview ready", { id: toastId });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not generate interview", { id: toastId });
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!active) return;
    const payload = Object.entries(answers)
      .filter(([, value]) => value.trim().length > 0)
      .map(([questionId, answer]) => ({ questionId, answer }));
    if (payload.length === 0) {
      toast.error("Answer at least one question first");
      return;
    }
    setBusy(true);
    const toastId = toast.loading("Evaluating your answers...");
    try {
      const result = await apiClient.post<InterviewState>(`/api/interview/${active.id}/answer`, { answers: payload });
      setActive(result);
      setInterviews(interviews.map((item) => (item.id === result.id ? result : item)));
      toast.success(`Scored ${result.overallScore}/100`, { id: toastId });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Evaluation failed", { id: toastId });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="space-y-4">
        <Card className="gradient-border">
          <CardHeader>
            <CardTitle>New AI interview</CardTitle>
            <CardDescription>Questions adapt to your evidenced skills - never to who you are.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="role">Target role</Label>
              <Input id="role" value={role} onChange={(event) => setRole(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="count">Questions</Label>
              <Select id="count" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                {[3, 5, 7, 10].map((value) => (
                  <option key={value} value={value}>{value} questions</option>
                ))}
              </Select>
            </div>
            <Button className="w-full" variant="gradient" loading={busy} onClick={createInterview}>
              <Play className="h-4 w-4" /> Generate interview
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {interviews.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No interviews yet.</p>
            ) : (
              interviews.map((interview) => (
                <button
                  key={interview.id}
                  type="button"
                  onClick={() => {
                    setActive(interview);
                    setAnswers({});
                  }}
                  className={`w-full rounded-xl border p-3 text-left text-sm transition ${
                    active?.id === interview.id ? "border-[var(--primary)] bg-[color-mix(in_oklab,var(--primary)_10%,transparent)]" : "border-[var(--border)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <p className="truncate font-medium">{interview.role}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {interview.status.toLowerCase()} · {interview.questions.length} questions
                    {interview.status === "COMPLETED" ? ` · ${interview.overallScore}/100` : ""}
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        {!active ? (
          <EmptyState icon={<Bot className="h-5 w-5" />} title="No interview selected" description="Generate an interview to practise with structured, skills-only questions and instant scoring." />
        ) : (
          <>
            {active.status === "COMPLETED" ? (
              <Card className="gradient-border">
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-3">
                    <CardTitle>Result · {active.overallScore}/100</CardTitle>
                    {active.recommendation ? <Badge tone={recommendationTone(active.recommendation)}>{active.recommendation}</Badge> : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Progress value={active.overallScore} />
                  <p className="text-sm text-[var(--muted-foreground)]">{active.feedback}</p>
                </CardContent>
              </Card>
            ) : null}

            {active.questions.map((question, index) => {
              const result = active.answers.find((answer) => answer.questionId === question.id);
              return (
                <Card key={question.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="primary">{question.category}</Badge>
                      <Badge tone={question.difficulty === "Hard" ? "danger" : question.difficulty === "Medium" ? "warning" : "success"}>
                        {question.difficulty}
                      </Badge>
                      {result ? <Badge tone="accent">{result.score}/100</Badge> : null}
                    </div>
                    <CardTitle className="mt-2 text-base font-medium leading-relaxed">
                      {index + 1}. {question.question}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {result ? (
                      <>
                        <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{result.answer}</p>
                        <p className="text-sm text-[var(--muted-foreground)]">{result.feedback}</p>
                      </>
                    ) : (
                      <Textarea
                        placeholder="Structure your answer: approach, trade-offs, complexity, outcome."
                        value={answers[question.id] ?? ""}
                        onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
                      />
                    )}
                  </CardContent>
                </Card>
              );
            })}

            {active.status !== "COMPLETED" ? (
              <Button variant="gradient" size="lg" loading={busy} onClick={submit}>
                Submit for AI evaluation
              </Button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
