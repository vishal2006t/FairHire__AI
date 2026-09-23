import type { NextRequest } from "next/server";
import { z } from "zod";
import { chartHistoryRepository } from "@/db/repositories/chart-history.repository";
import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";

export const dynamic = "force-dynamic";

const saveChartSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  chartType: z.string().min(1).max(50),
  dashboard: z.enum(["CANDIDATE", "HR", "SUPER_ADMIN", "GENERAL"]).default("GENERAL"),
  dateRange: z.string().max(20).default("14d"),
  filters: z.record(z.string(), z.unknown()).optional(),
  chartConfig: z.record(z.string(), z.unknown()).optional(),
  dataSnapshot: z.union([z.array(z.record(z.string(), z.unknown())), z.record(z.string(), z.unknown())]).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search") ?? undefined;
    const dashboardParam = searchParams.get("dashboard")?.toUpperCase();
    const dashboard = ["CANDIDATE", "HR", "SUPER_ADMIN", "GENERAL"].includes(dashboardParam ?? "")
      ? (dashboardParam as "CANDIDATE" | "HR" | "SUPER_ADMIN" | "GENERAL")
      : undefined;
    const chartType = searchParams.get("chartType") ?? undefined;
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!, 10) : 1;
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 30;

    const result = await chartHistoryRepository.listByUser(session.sub, {
      search,
      dashboard,
      chartType,
      page,
      limit,
    });

    return success(result, "Chart history loaded");
  } catch (error) {
    return handleApiError(error, "analytics.history.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const json = await request.json();
    const body = saveChartSchema.parse(json);

    const created = await chartHistoryRepository.create({
      userId: session.sub,
      role: session.role,
      title: body.title,
      description: body.description ?? null,
      chartType: body.chartType,
      dashboard: body.dashboard,
      dateRange: body.dateRange,
      filters: body.filters ?? null,
      chartConfig: body.chartConfig ?? null,
      dataSnapshot: body.dataSnapshot ?? null,
    });

    return success(created, "Chart view saved to history", 201);
  } catch (error) {
    return handleApiError(error, "analytics.history.save");
  }
}
