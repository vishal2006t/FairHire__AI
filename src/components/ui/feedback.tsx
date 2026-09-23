import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} />;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center">
      {icon ? (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-[var(--primary)]">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-[var(--muted-foreground)]">{description}</p>
      {action}
    </div>
  );
}

export function Progress({ value, tone = "var(--primary)", className }: { value: number; tone?: string; className?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]", className)}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${safe}%`, background: tone }} />
    </div>
  );
}

export function ScoreRing({ value, label, size = 116 }: { value: number; label?: string; size?: number }) {
  const safe = Math.max(0, Math.min(100, value));
  const tone = safe >= 80 ? "var(--success)" : safe >= 60 ? "var(--primary)" : safe >= 40 ? "var(--warning)" : "var(--danger)";
  return (
    <div
      className="relative grid place-items-center rounded-full"
      style={{ width: size, height: size, background: `conic-gradient(${tone} ${safe * 3.6}deg, var(--surface-muted) 0deg)` }}
    >
      <div className="grid place-items-center rounded-full bg-[var(--surface)]" style={{ width: size - 18, height: size - 18 }}>
        <span className="text-2xl font-semibold tabular-nums">{safe}</span>
        {label ? <span className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">{label}</span> : null}
      </div>
    </div>
  );
}
