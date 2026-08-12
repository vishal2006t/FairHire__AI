import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "primary" | "accent" | "success" | "warning" | "danger";
  className?: string;
}) {
  const toneVar = `var(--${tone === "primary" ? "primary" : tone})`;
  return (
    <Card className={cn("gradient-border relative overflow-hidden p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)]">{label}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
          {hint ? <p className="mt-1 text-xs text-[var(--muted-foreground)]">{hint}</p> : null}
        </div>
        {icon ? (
          <div
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
            style={{ background: `color-mix(in oklab, ${toneVar} 16%, transparent)`, color: toneVar }}
          >
            {icon}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
