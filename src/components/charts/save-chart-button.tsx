"use client";

import { BookmarkPlus, Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export interface SaveChartButtonProps {
  title: string;
  chartType: string;
  dashboard: "CANDIDATE" | "HR" | "SUPER_ADMIN" | "GENERAL";
  dateRange?: string;
  description?: string;
  filters?: Record<string, unknown>;
  chartConfig?: Record<string, unknown>;
  dataSnapshot?: unknown;
  className?: string;
  variant?: "icon" | "button";
}

export function SaveChartButton({
  title,
  chartType,
  dashboard,
  dateRange = "14d",
  description,
  filters,
  chartConfig,
  dataSnapshot,
  className,
  variant = "icon",
}: SaveChartButtonProps) {
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    if (loading || saved) return;
    setLoading(true);

    try {
      await apiClient.post("/api/analytics/history", {
        title,
        chartType,
        dashboard,
        dateRange,
        description,
        filters,
        chartConfig,
        dataSnapshot,
      });

      setSaved(true);
      window.dispatchEvent(new CustomEvent("fairhire:chart-history-updated"));

      toast.success(`"${title}" view saved to History`, {
        description: "You can review and reload saved chart snapshots anytime.",
        action: {
          label: "View History",
          onClick: () => {
            window.dispatchEvent(new CustomEvent("fairhire:open-chart-history"));
          },
        },
      });

      setTimeout(() => {
        setSaved(false);
      }, 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save chart view";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={handleSave}
        disabled={loading}
        title="Save chart view to history"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--muted-foreground)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] disabled:opacity-60",
          saved && "text-[var(--success)] border-[var(--success)]/40",
          className,
        )}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : saved ? (
          <Check className="h-3.5 w-3.5 text-[var(--success)]" />
        ) : (
          <BookmarkPlus className="h-3.5 w-3.5" />
        )}
        <span>{saved ? "Saved" : "Save View"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSave}
      disabled={loading}
      title="Save chart view snapshot to history"
      aria-label="Save chart view"
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] disabled:opacity-60",
        saved && "text-[var(--success)] border-[var(--success)]/40",
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : saved ? (
        <Check className="h-3.5 w-3.5 text-[var(--success)]" />
      ) : (
        <BookmarkPlus className="h-3.5 w-3.5" />
      )}
    </button>
  );
}
