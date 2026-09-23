"use client";

import {
  Mic,
  MicOff,
  PenLine,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { speak, stopSpeech } from "@/lib/speech";

export interface Question {
  id: string;
  question: string;
  category: string;
  difficulty: string;
}

export interface AnswerResult {
  questionId: string;
  answer: string;
  score: number;
  feedback: string;
}

export interface QuestionAnswerCardProps {
  question: Question;
  index: number;
  value: string;
  result?: AnswerResult;
  onChange: (value: string) => void;
  isCompleted: boolean;
}

export function QuestionAnswerCard({
  question,
  index,
  value,
  result,
  onChange,
  isCompleted,
}: QuestionAnswerCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [inputMode, setInputMode] = useState<"type" | "voice">("type");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);

  // Initialize SpeechRecognition if available
  useEffect(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      null;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        if (currentTranscript.trim()) {
          onChange(currentTranscript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        let msg = "Speech recognition error.";
        if (event.error === "not-allowed") {
          msg = "Microphone permission was denied. You can continue by typing your answer.";
        } else if (event.error === "no-speech") {
          msg = "No speech was detected. Please try speaking again.";
        } else if (event.error === "network") {
          msg = "Network error during speech recognition.";
        }
        setVoiceError(msg);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup
        }
      }
    };
  }, [onChange]);

  function handleToggleRead() {
    if (isPlaying) {
      stopSpeech();
      setIsPlaying(false);
    } else {
      stopSpeech();
      setIsPlaying(true);
      speak(question.question);
      // Auto reset playing indicator after estimated duration
      const durationMs = Math.max(3000, question.question.length * 75);
      setTimeout(() => setIsPlaying(false), durationMs);
    }
  }

  function handleStartRecording() {
    setVoiceError(null);
    if (!recognitionRef.current) {
      setVoiceError("Voice input is not supported in this browser. Please use manual typing.");
      return;
    }
    try {
      recognitionRef.current.start();
      setIsListening(true);
      toast.info("Microphone active — speak your answer clearly");
    } catch {
      // If already started or other error
    }
  }

  function handleStopRecording() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsListening(false);
  }

  function handleRetryVoice() {
    handleStopRecording();
    onChange("");
    setVoiceError(null);
  }

  return (
    <Card className="transition hover:border-[var(--primary)]/40">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">{question.category}</Badge>
            <Badge
              tone={
                question.difficulty === "Hard"
                  ? "danger"
                  : question.difficulty === "Medium"
                  ? "warning"
                  : "success"
              }
            >
              {question.difficulty}
            </Badge>
            {result ? <Badge tone="accent">{result.score}/100</Badge> : null}
          </div>

          {/* Text-to-Speech: Read Question Aloud */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleRead}
            className={`h-7 px-2.5 text-xs transition ${
              isPlaying
                ? "border-[var(--primary)] bg-[color-mix(in_oklab,var(--primary)_15%,transparent)] text-[var(--primary)]"
                : ""
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current text-[var(--primary)]" /> Stop Reading
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[var(--primary)]" /> Read Question
              </>
            )}
          </Button>
        </div>

        <CardTitle className="mt-2 text-base font-medium leading-relaxed">
          {index + 1}. {question.question}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        {result ? (
          <>
            <div className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">
              <span className="text-xs font-semibold text-[var(--muted-foreground)] block mb-1">
                Your Answer:
              </span>
              <p className="whitespace-pre-wrap">{result.answer}</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">
              <span className="text-xs font-semibold text-[var(--primary)] block mb-1">
                AI Evaluation & Feedback:
              </span>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                {result.feedback}
              </p>
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            {/* Answer Mode Tabs: Type Answer vs Answer with Voice */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                How would you like to answer?
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setInputMode("type")}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    inputMode === "type"
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <PenLine className="h-3 w-3" /> Type Answer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode("voice");
                    setVoiceError(null);
                  }}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    inputMode === "voice"
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <Mic className="h-3 w-3" /> Answer with Voice
                </button>
              </div>
            </div>

            {/* Voice Controls when Voice Mode is active */}
            {inputMode === "voice" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-2.5">
                <div className="flex items-center gap-2">
                  {isListening ? (
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--danger)]">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--danger)] opacity-75"></span>
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--danger)]"></span>
                      </span>
                      <span>Listening... Speak now</span>
                    </div>
                  ) : (
                    <span className="text-xs text-[var(--muted-foreground)]">
                      Click Record to speak your answer
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {!isListening ? (
                    <Button
                      type="button"
                      variant="gradient"
                      size="sm"
                      onClick={handleStartRecording}
                      className="h-7 px-2.5 text-xs"
                    >
                      <Mic className="h-3 w-3" /> Start Recording
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={handleStopRecording}
                      className="h-7 px-2.5 text-xs"
                    >
                      <Square className="h-3 w-3 fill-current" /> Stop
                    </Button>
                  )}

                  {value && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRetryVoice}
                      className="h-7 px-2 text-xs"
                    >
                      <RotateCcw className="h-3 w-3" /> Retry
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Graceful Voice Error / Fallback Notice */}
            {voiceError && (
              <p className="text-xs text-[var(--warning)] bg-[color-mix(in_oklab,var(--warning)_10%,transparent)] p-2 rounded-lg">
                ⚠️ {voiceError}
              </p>
            )}

            {/* Answer Textarea (always editable) */}
            <Textarea
              placeholder={
                inputMode === "voice"
                  ? "Your recognized speech will appear here. You can also edit it directly..."
                  : "Structure your answer: approach, trade-offs, complexity, outcome."
              }
              value={value ?? ""}
              onChange={(event) => onChange(event.target.value)}
              rows={3}
              className="text-xs"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
