"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Clock,
  Database,
  Eye,
  History,
  Loader2,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CategoryBarChart,
  DistributionPieChart,
  MultiSeriesBarChart,
  ScoreTrendChart,
  SkillRadarChart,
  TrendLineChart,
} from "@/components/charts/analytics-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api-client";
import { cn, formatDate, formatRelative } from "@/lib/utils";

export interface ChartHistoryItem {
  id: string;
  _id?: string;
  userId: string;
  role: string;
  title: string;
  description: string | null;
  chartType: string;
  dashboard: "CANDIDATE" | "HR" | "SUPER_ADMIN" | "GENERAL";
  dateRange: string;
  filters: Record<string, unknown> | null;
  chartConfig: Record<string, unknown> | null;
  dataSnapshot: any;
  createdAt: string;
}

function groupHistoryByTime(items: ChartHistoryItem[]) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const sevenDaysAgo = todayStart - 6 * 24 * 60 * 60 * 1000;

  const groups: {
    today: ChartHistoryItem[];
    yesterday: ChartHistoryItem[];
    previous7Days: ChartHistoryItem[];
    older: ChartHistoryItem[];
  } = {
    today: [],
    yesterday: [],
    previous7Days: [],
    older: [],
  };

  for (const item of items) {
    const itemTime = new Date(item.createdAt).getTime();
    if (itemTime >= todayStart) {
      groups.today.push(item);
    } else if (itemTime >= yesterdayStart) {
      groups.yesterday.push(item);
    } else if (itemTime >= sevenDaysAgo) {
      groups.previous7Days.push(item);
    } else {
      groups.older.push(item);
    }
  }

  return groups;
}

type BadgeTone = "default" | "primary" | "success" | "warning" | "danger" | "accent";

export function ChartHistoryDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<ChartHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<ChartHistoryItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ items: ChartHistoryItem[]; total: number }>(
        "/api/analytics/history?limit=50",
      );
      if (res?.items) {
        setItems(res.items);
      }
    } catch (err) {
      console.error("Failed to load chart history", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleOpen = () => {
      setIsOpen(true);
      fetchHistory();
    };

    const handleUpdate = () => {
      fetchHistory();
    };

    window.addEventListener("fairhire:open-chart-history", handleOpen);
    window.addEventListener("fairhire:chart-history-updated", handleUpdate);

    return () => {
      window.removeEventListener("fairhire:open-chart-history", handleOpen);
      window.removeEventListener("fairhire:chart-history-updated", handleUpdate);
    };
  }, []);

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items;
    const query = search.toLowerCase();
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.chartType.toLowerCase().includes(query) ||
        item.dashboard.toLowerCase().includes(query),
    );
  }, [items, search]);

  const grouped = useMemo(() => groupHistoryByTime(filteredItems), [filteredItems]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingId) return;

    setDeletingId(id);
    try {
      await apiClient.del(`/api/analytics/history/${id}`);
      setItems((prev) => prev.filter((item) => (item.id || item._id) !== id));
      if ((selectedItem?.id || selectedItem?._id) === id) {
        setSelectedItem(null);
      }
      toast.success("Saved chart view deleted");
    } catch {
      toast.error("Failed to delete history item");
    } finally {
      setDeletingId(null);
    }
  };

  const dashboardTone = (dashboard: string): BadgeTone => {
    switch (dashboard) {
      case "CANDIDATE":
        return "primary";
      case "HR":
        return "success";
      case "SUPER_ADMIN":
        return "accent";
      default:
        return "default";
    }
  };

  const renderSnapshotChart = (item: ChartHistoryItem) => {
    if (!item.dataSnapshot) {
      return (
        <div className="py-8 text-center text-xs text-[var(--muted-foreground)]">
          No snapshot data recorded for this view.
        </div>
      );
    }

    try {
      if (item.chartType === "TrendLineChart" && Array.isArray(item.dataSnapshot)) {
        return <TrendLineChart data={item.dataSnapshot} height={250} />;
      }
      if (item.chartType === "ScoreTrendChart" && Array.isArray(item.dataSnapshot)) {
        return <ScoreTrendChart data={item.dataSnapshot} />;
      }
      if (item.chartType === "SkillRadarChart" && Array.isArray(item.dataSnapshot)) {
        return <SkillRadarChart data={item.dataSnapshot} />;
      }
      if (item.chartType === "DistributionPieChart" && Array.isArray(item.dataSnapshot)) {
        return <DistributionPieChart data={item.dataSnapshot} />;
      }
      if (item.chartType === "MultiSeriesBarChart" && Array.isArray(item.dataSnapshot)) {
        const series = (item.chartConfig?.series as any) || [
          { dataKey: "candidates", name: "Candidates", color: "var(--chart-1)" },
          { dataKey: "resumes", name: "Resumes", color: "var(--chart-2)" },
          { dataKey: "jobs", name: "Jobs", color: "var(--chart-3)" },
          { dataKey: "interviews", name: "Interviews", color: "var(--chart-4)" },
          { dataKey: "hr", name: "HR", color: "var(--chart-5)" },
        ];
        return (
          <MultiSeriesBarChart
            data={item.dataSnapshot}
            xAxisKey={(item.chartConfig?.xAxisKey as string) || "month"}
            series={series}
            height={260}
          />
        );
      }
      if (item.chartType === "CategoryBarChart" && Array.isArray(item.dataSnapshot)) {
        const dataKey = (item.chartConfig?.dataKey as string) || "score" || "value" || "count";
        const nameKey = (item.chartConfig?.nameKey as string) || "category" || "skill" || "department";
        return (
          <CategoryBarChart
            data={item.dataSnapshot}
            dataKey={dataKey}
            nameKey={nameKey}
            height={260}
          />
        );
      }
    } catch {
      // Fallback
    }

    return (
      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs font-mono">
        <pre>{JSON.stringify(item.dataSnapshot, null, 2)}</pre>
      </div>
    );
  };

  return (
    <>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          fetchHistory();
        }}
        aria-label="Open Chart History"
        title="Chart View History"
        className="relative rounded-xl border border-[var(--border)] p-2 text-[var(--muted-foreground)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
      >
        <History className="h-4 w-4" />
        {items.length > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary)] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--primary)]"></span>
          </span>
        ) : null}
      </button>

      {/* Slide-over Drawer Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          >
            {/* Drawer Container */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-0 bottom-0 flex w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-[color-mix(in_oklab,var(--primary)_15%,transparent)] text-[var(--primary)]">
                    <History className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--foreground)]">Chart History</h2>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      Saved analytical views and snapshots
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="border-b border-[var(--border)] px-4 py-3">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search saved views..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] py-1.5 pl-8 pr-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute right-2.5 top-2 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Drawer Body - Segmented Items */}
              <div className="flex-1 overflow-y-auto px-4 py-3 scroll-thin space-y-5">
                {loading && items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center text-xs text-[var(--muted-foreground)]">
                    <Loader2 className="mb-2 h-5 w-5 animate-spin text-[var(--primary)]" />
                    <span>Loading saved history...</span>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface-muted)] text-[var(--muted-foreground)]">
                      <Database className="h-6 w-6 opacity-60" />
                    </div>
                    <p className="text-sm font-medium text-[var(--foreground)]">No saved chart views</p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] max-w-xs">
                      Click the bookmark icon on any dashboard chart to save its configuration and snapshot.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Today */}
                    {grouped.today.length > 0 && (
                      <HistoryGroupSection
                        title="Today"
                        items={grouped.today}
                        onSelect={setSelectedItem}
                        onDelete={handleDelete}
                        deletingId={deletingId}
                        dashboardTone={dashboardTone}
                      />
                    )}

                    {/* Yesterday */}
                    {grouped.yesterday.length > 0 && (
                      <HistoryGroupSection
                        title="Yesterday"
                        items={grouped.yesterday}
                        onSelect={setSelectedItem}
                        onDelete={handleDelete}
                        deletingId={deletingId}
                        dashboardTone={dashboardTone}
                      />
                    )}

                    {/* Previous 7 Days */}
                    {grouped.previous7Days.length > 0 && (
                      <HistoryGroupSection
                        title="Previous 7 Days"
                        items={grouped.previous7Days}
                        onSelect={setSelectedItem}
                        onDelete={handleDelete}
                        deletingId={deletingId}
                        dashboardTone={dashboardTone}
                      />
                    )}

                    {/* Older */}
                    {grouped.older.length > 0 && (
                      <HistoryGroupSection
                        title="Older"
                        items={grouped.older}
                        onSelect={setSelectedItem}
                        onDelete={handleDelete}
                        deletingId={deletingId}
                        dashboardTone={dashboardTone}
                      />
                    )}
                  </>
                )}
              </div>

              {/* Drawer Footer */}
              <div className="border-t border-[var(--border)] px-4 py-3 text-center text-[11px] text-[var(--muted-foreground)]">
                Showing {filteredItems.length} saved {filteredItems.length === 1 ? "view" : "views"}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Snapshot Inspector Modal */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
            onClick={() => setSelectedItem(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl scroll-thin"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={dashboardTone(selectedItem.dashboard)}>
                      {selectedItem.dashboard}
                    </Badge>
                    <Badge tone="default" className="text-[10px]">
                      {selectedItem.chartType}
                    </Badge>
                    <span className="flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                      <Calendar className="h-3 w-3" /> {selectedItem.dateRange.toUpperCase()}
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-[var(--foreground)]">
                    {selectedItem.title}
                  </h3>
                  {selectedItem.description ? (
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {selectedItem.description}
                    </p>
                  ) : null}
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                    <Clock className="h-3 w-3" /> Saved {formatRelative(selectedItem.createdAt)} · {formatDate(selectedItem.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Chart Replay */}
              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Snapshot Visualization
                  </span>
                  <span className="text-[10px] text-[var(--muted-foreground)]">
                    Frozen at save time
                  </span>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/30 p-4">
                  {renderSnapshotChart(selectedItem)}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--border)] pt-4">
                <Button variant="outline" size="sm" onClick={() => setSelectedItem(null)}>
                  Close
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function HistoryGroupSection({
  title,
  items,
  onSelect,
  onDelete,
  deletingId,
  dashboardTone,
}: {
  title: string;
  items: ChartHistoryItem[];
  onSelect: (item: ChartHistoryItem) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  deletingId: string | null;
  dashboardTone: (d: string) => BadgeTone;
}) {
  return (
    <div className="space-y-2">
      <h3 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
        {title}
      </h3>
      <div className="space-y-1.5">
        {items.map((item) => {
          const itemId = item.id || item._id!;
          const isDeleting = deletingId === itemId;
          return (
            <div
              key={itemId}
              onClick={() => onSelect(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && onSelect(item)}
              className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-muted)]/60 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Badge tone={dashboardTone(item.dashboard)} className="text-[9px] py-0 px-1.5">
                    {item.dashboard}
                  </Badge>
                  <span className="text-[10px] text-[var(--muted-foreground)]">
                    {item.dateRange.toUpperCase()}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                  {item.title}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
                  <span>{item.chartType}</span>
                  <span>·</span>
                  <span>{formatRelative(item.createdAt)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  title="View snapshot"
                  onClick={() => onSelect(item)}
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete view"
                  disabled={isDeleting}
                  onClick={(e) => onDelete(itemId, e)}
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]"
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
