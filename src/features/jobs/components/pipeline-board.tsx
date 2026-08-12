"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { apiClient, ApiError } from "@/lib/api-client";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/constants";
import { cn, formatRelative } from "@/lib/utils";

export interface PipelineCard {
  id: string;
  jobId: string;
  jobTitle: string;
  status: ApplicationStatus;
  matchScore: number;
  fairhireScore: number;
  displayName: string;
  anonymous: boolean;
  appliedAt: string;
}

const COLUMN_LABEL: Record<ApplicationStatus, string> = {
  APPLIED: "Applied",
  SCREENING: "Screening",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview",
  FINAL_REVIEW: "Final review",
  SELECTED: "Selected",
  REJECTED: "Rejected",
};

export function PipelineBoard({ cards }: { cards: PipelineCard[] }) {
  const router = useRouter();
  const [items, setItems] = useState(cards);
  const [dragging, setDragging] = useState<string | null>(null);

  async function move(applicationId: string, status: ApplicationStatus) {
    const previous = items;
    setItems(items.map((item) => (item.id === applicationId ? { ...item, status } : item)));
    try {
      await apiClient.patch("/api/hr/applications", { applicationId, status });
      toast.success(`Moved to ${COLUMN_LABEL[status]}`);
      router.refresh();
    } catch (error) {
      setItems(previous);
      toast.error(error instanceof ApiError ? error.message : "Could not update stage");
    }
  }

  if (cards.length === 0) {
    return <EmptyState title="Pipeline is empty" description="Applications will appear here as candidates apply to your published roles." />;
  }

  return (
    <div className="scroll-thin flex gap-4 overflow-x-auto pb-4">
      {APPLICATION_STATUSES.map((status) => {
        const columnItems = items.filter((item) => item.status === status);
        return (
          <div
            key={status}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (dragging) void move(dragging, status);
              setDragging(null);
            }}
            className="w-[264px] shrink-0"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-sm font-medium">{COLUMN_LABEL[status]}</p>
              <Badge>{columnItems.length}</Badge>
            </div>
            <div className={cn("min-h-[180px] space-y-2 rounded-2xl border border-dashed border-[var(--border)] p-2", columnItems.length === 0 && "bg-[var(--surface-muted)]/40")}>
              {columnItems.map((item) => (
                <Card
                  key={item.id}
                  draggable
                  onDragStart={() => setDragging(item.id)}
                  onDragEnd={() => setDragging(null)}
                  className="cursor-grab active:cursor-grabbing"
                >
                  <CardContent className="space-y-2 p-3">
                    <p className="truncate text-sm font-medium">{item.displayName}</p>
                    <p className="truncate text-xs text-[var(--muted-foreground)]">{item.jobTitle}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="primary">merit {item.fairhireScore}</Badge>
                      <Badge tone="accent">match {item.matchScore}%</Badge>
                      {item.anonymous ? <Badge>anonymous</Badge> : null}
                    </div>
                    <p className="text-[11px] text-[var(--muted-foreground)]">{formatRelative(item.appliedAt)}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
