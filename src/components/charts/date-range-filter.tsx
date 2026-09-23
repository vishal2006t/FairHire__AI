"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

export type DateRangeOption = "7d" | "14d" | "30d" | "90d" | "1y";

const RANGES: { value: DateRangeOption; label: string }[] = [
  { value: "7d", label: "7D" },
  { value: "14d", label: "14D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "1y", label: "1Y" },
];

interface DateRangeFilterProps {
  currentRange?: string;
  onRangeChange?: (range: DateRangeOption) => void;
  paramName?: string;
  className?: string;
}

export function DateRangeFilter({
  currentRange,
  onRangeChange,
  paramName = "range",
  className,
}: DateRangeFilterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const activeRange = (
    currentRange ??
    searchParams.get(paramName) ??
    "14d"
  ).toLowerCase() as DateRangeOption;

  const handleSelect = (range: DateRangeOption) => {
    if (onRangeChange) {
      onRangeChange(range);
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    params.set(paramName, range);

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/70 p-1 text-xs",
        isPending && "opacity-75 pointer-events-none",
        className,
      )}
    >
      <div className="flex items-center gap-1 px-1.5 text-[var(--muted-foreground)]">
        <Calendar className="h-3.5 w-3.5" />
        <span className="hidden sm:inline font-medium text-[11px]">Range:</span>
      </div>
      <div className="flex items-center gap-0.5">
        {RANGES.map((r) => {
          const isSelected = activeRange === r.value;
          return (
            <button
              key={r.value}
              type="button"
              onClick={() => handleSelect(r.value)}
              className={cn(
                "rounded-lg px-2.5 py-1 font-medium transition-all text-[11px]",
                isSelected
                  ? "bg-[var(--primary)] text-white shadow-sm font-semibold"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--surface)]",
              )}
            >
              {r.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
