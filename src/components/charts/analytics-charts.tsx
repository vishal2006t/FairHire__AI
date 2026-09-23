"use client";

import { useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

const axisProps = {
  stroke: "var(--muted-foreground)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.2)",
  padding: "10px 14px",
  fontSize: 12,
  color: "var(--foreground)",
} as const;

const subscribeNoop = () => () => {};

function useMounted() {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

function ChartSkeleton({ height }: { height: number }) {
  return (
    <div
      style={{ height }}
      className="flex w-full items-center justify-center rounded-xl bg-[var(--surface-muted)]/50 text-xs text-[var(--muted-foreground)] animate-pulse"
    >
      <span className="opacity-70">Rendering chart…</span>
    </div>
  );
}

export function ScoreTrendChart({
  data,
}: {
  data: { label: string; fairhire: number; ats: number }[];
}) {
  const isMounted = useMounted();
  if (!isMounted) return <ChartSkeleton height={240} />;

  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="fairhireFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.5} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="atsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis domain={[0, 100]} {...axisProps} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area
          type="monotone"
          dataKey="fairhire"
          name="FairHire"
          stroke="var(--chart-1)"
          fill="url(#fairhireFill)"
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="ats"
          name="ATS"
          stroke="var(--chart-2)"
          fill="url(#atsFill)"
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SkillRadarChart({
  data,
}: {
  data: { subject: string; score: number }[];
}) {
  const isMounted = useMounted();
  if (!isMounted) return <ChartSkeleton height={260} />;

  return (
    <ResponsiveContainer width="100%" height={260}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="var(--border)" />
        <PolarAngleAxis
          dataKey="subject"
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <Radar
          dataKey="score"
          stroke="var(--chart-1)"
          fill="var(--chart-1)"
          fillOpacity={0.35}
        />
        <Tooltip contentStyle={tooltipStyle} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export function CategoryBarChart({
  data,
  dataKey,
  nameKey,
  fill = "var(--chart-1)",
  height = 260,
}: {
  data: Record<string, string | number>[];
  dataKey: string;
  nameKey: string;
  fill?: string;
  height?: number;
}) {
  const isMounted = useMounted();
  if (!isMounted) return <ChartSkeleton height={height} />;

  const formatLabel = (value: unknown): string => {
    if (typeof value !== "string") return String(value ?? "");
    return value.length > 15 ? `${value.slice(0, 13)}…` : value;
  };

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
        <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey={nameKey}
          {...axisProps}
          interval={0}
          angle={-22}
          textAnchor="end"
          height={56}
          tickFormatter={formatLabel}
        />
        <YAxis allowDecimals={false} {...axisProps} />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "var(--surface-muted)", opacity: 0.5 }}
          formatter={(value: unknown) => [String(value ?? 0), "Value"]}
          labelFormatter={(label: unknown) => String(label ?? "")}
        />
        <Bar dataKey={dataKey} radius={[6, 6, 0, 0]} fill={fill} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DistributionPieChart({
  data,
}: {
  data: { name: string; value: number }[];
}) {
  const isMounted = useMounted();
  if (!isMounted) return <ChartSkeleton height={250} />;

  return (
    <ResponsiveContainer width="100%" height={250}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={54}
          outerRadius={86}
          paddingAngle={3}
          stroke="none"
        >
          {data.map((entry, index) => (
            <Cell
              key={`pie-cell-${entry.name}-${index}`}
              fill={CHART_COLORS[index % CHART_COLORS.length]}
            />
          ))}
        </Pie>
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)" }} />
        <Tooltip contentStyle={tooltipStyle} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TrendLineChart({
  data,
  color = "var(--chart-3)",
  height = 230,
}: {
  data: { date: string; value: number }[];
  color?: string;
  height?: number;
}) {
  const isMounted = useMounted();
  if (!isMounted) return <ChartSkeleton height={height} />;

  const fillId = `trendFill-${color.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.45} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="date" {...axisProps} />
        <YAxis allowDecimals={false} {...axisProps} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          fill={`url(#${fillId})`}
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export interface MultiSeriesBarChartProps {
  data: Record<string, unknown>[];
  xAxisKey: string;
  series: { dataKey: string; name: string; color: string }[];
  height?: number;
}

export function MultiSeriesBarChart({
  data,
  xAxisKey,
  series,
  height = 290,
}: MultiSeriesBarChartProps) {
  const isMounted = useMounted();
  if (!isMounted) return <ChartSkeleton height={height} />;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 12, right: 12, left: -18, bottom: 6 }}>
        <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" vertical={false} />
        <XAxis dataKey={xAxisKey} {...axisProps} />
        <YAxis allowDecimals={false} {...axisProps} />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "var(--surface-muted)", opacity: 0.5 }}
        />
        <Legend
          wrapperStyle={{ fontSize: 11, color: "var(--muted-foreground)", paddingTop: 8 }}
        />
        {series.map((item) => (
          <Bar
            key={item.dataKey}
            dataKey={item.dataKey}
            name={item.name}
            fill={item.color}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
