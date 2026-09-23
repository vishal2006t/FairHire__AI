import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "default" | "primary" | "success" | "warning" | "danger" | "accent";

const tones: Record<Tone, string> = {
  default: "bg-[var(--surface-muted)] text-[var(--muted-foreground)]",
  primary: "bg-[color-mix(in_oklab,var(--primary)_16%,transparent)] text-[var(--primary)]",
  success: "bg-[color-mix(in_oklab,var(--success)_16%,transparent)] text-[var(--success)]",
  warning: "bg-[color-mix(in_oklab,var(--warning)_18%,transparent)] text-[var(--warning)]",
  danger: "bg-[color-mix(in_oklab,var(--danger)_16%,transparent)] text-[var(--danger)]",
  accent: "bg-[color-mix(in_oklab,var(--accent)_18%,transparent)] text-[var(--accent)]",
};

export function Badge({ tone = "default", className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium tracking-wide", tones[tone], className)}
      {...props}
    />
  );
}

export function recommendationTone(recommendation: string): Tone {
  if (recommendation === "Strong Hire") return "success";
  if (recommendation === "Hire") return "primary";
  if (recommendation === "Maybe Hire") return "accent";
  if (recommendation === "Needs Improvement") return "warning";
  return "danger";
}

export function statusTone(status: string): Tone {
  switch (status) {
    case "SELECTED":
      return "success";
    case "REJECTED":
      return "danger";
    case "SHORTLISTED":
    case "INTERVIEW":
      return "primary";
    case "FINAL_REVIEW":
      return "accent";
    default:
      return "default";
  }
}
