"use client";

import { useState } from "react";
import { Sparkles, Check, X, ShieldAlert, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

interface AiAssistModalProps {
  isOpen: boolean;
  onClose: () => void;
  originalText: string;
  suggestedText: string;
  reason: string;
  onApply: (refinedText: string) => void;
}

export function AiAssistModal({
  isOpen,
  onClose,
  originalText,
  suggestedText,
  reason,
  onApply,
}: AiAssistModalProps) {
  const [editedSuggestion, setEditedSuggestion] = useState(suggestedText);

  // Sync state if suggestedText changes
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-500/10 text-indigo-500">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">AI Phrasing Suggestion</h3>
              <p className="text-xs text-[var(--muted-foreground)]">Review and edit before accepting</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Safety banner */}
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 flex items-start gap-2.5 text-xs text-emerald-600 dark:text-emerald-400">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            <strong>Fairness Guarantee:</strong> AI suggestions only enhance active verbs and grammatical clarity.
            Antigravity and FairHire AI never fabricate achievements, metrics, or qualifications.
          </p>
        </div>

        {/* Comparison grid */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Original Text
            </span>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted-foreground)] min-h-[120px] whitespace-pre-wrap leading-relaxed">
              {originalText}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Improved Suggestion
            </span>
            <Textarea
              className="min-h-[120px] text-xs leading-relaxed"
              value={editedSuggestion}
              onChange={(e) => setEditedSuggestion(e.target.value)}
            />
          </div>
        </div>

        {reason && (
          <p className="text-xs text-[var(--muted-foreground)] italic bg-[var(--surface-muted)] px-3 py-2 rounded-xl">
            💡 <strong>Why this was suggested:</strong> {reason}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)]">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Discard
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={() => {
              onApply(editedSuggestion);
              onClose();
            }}
          >
            <Check className="h-3.5 w-3.5 mr-1" /> Apply to Resume
          </Button>
        </div>
      </div>
    </div>
  );
}
