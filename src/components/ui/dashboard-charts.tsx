"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { computeNiceChartTicks, formatCompactNumber } from "@/lib/clinical/vitals-classification";
import { cn } from "@/lib/utils";

export type FlowChartStep = {
  id: string;
  label: string;
  value: number | string;
  helper?: string;
  tone?: "emerald" | "sky" | "amber" | "violet" | "slate";
  icon?: IconName;
  href?: string;
  percent?: number;
};

const FLOW_TONE_CLASSES: Record<NonNullable<FlowChartStep["tone"]>, { card: string; icon: string; bar: string }> = {
  emerald: {
    card: "border-emerald-200/80 bg-emerald-50/45 hover:border-emerald-400 dark:border-emerald-900/50 dark:bg-emerald-950/20",
    icon: "border-emerald-200 bg-emerald-100/80 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    bar: "bg-emerald-600 dark:bg-emerald-400",
  },
  sky: {
    card: "border-sky-200/80 bg-sky-50/45 hover:border-sky-400 dark:border-sky-900/50 dark:bg-sky-950/20",
    icon: "border-sky-200 bg-sky-100/80 text-sky-700 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300",
    bar: "bg-sky-600 dark:bg-sky-400",
  },
  amber: {
    card: "border-amber-200/80 bg-amber-50/45 hover:border-amber-400 dark:border-amber-900/50 dark:bg-amber-950/20",
    icon: "border-amber-200 bg-amber-100/80 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
    bar: "bg-amber-500 dark:bg-amber-400",
  },
  violet: {
    card: "border-violet-200/80 bg-violet-50/45 hover:border-violet-400 dark:border-violet-900/50 dark:bg-violet-950/20",
    icon: "border-violet-200 bg-violet-100/80 text-violet-700 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-300",
    bar: "bg-violet-600 dark:bg-violet-400",
  },
  slate: {
    card: "border-border bg-secondary/40 hover:border-zinc-400 dark:hover:border-zinc-600",
    icon: "border-border bg-card text-foreground",
    bar: "bg-zinc-700 dark:bg-zinc-300",
  },
};

export function DashboardFlowChart({
  title,
  description,
  badge,
  steps,
}: {
  title: string;
  description?: string;
  badge?: string;
  steps: FlowChartStep[];
}) {
  return (
    <Card className="border-border bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
            {badge ? <Badge variant="secondary">{badge}</Badge> : null}
          </div>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </div>

      <div
        className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:flex xl:items-stretch xl:gap-2"
        role="list"
      >
        {steps.map((step, index) => {
          const tone = FLOW_TONE_CLASSES[step.tone ?? "slate"];
          const inner = (
            <div
              className={cn(
                "flex h-full flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition-all duration-150",
                tone.card,
                step.href ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-xs" : "",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-background/80 text-[10px] font-bold text-foreground shadow-2xs">
                    {index + 1}
                  </span>
                  {step.label}
                </span>
                {step.icon ? (
                  <span className={cn("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border", tone.icon)}>
                    <Icon name={step.icon} size={14} />
                  </span>
                ) : null}
              </div>

              <div className="space-y-1">
                <strong className="block text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {step.value}
                </strong>
                {step.helper ? (
                  <span className="block truncate text-[11px] text-muted-foreground">{step.helper}</span>
                ) : null}
              </div>

              {typeof step.percent === "number" ? (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/70">
                  <div
                    className={cn("h-full rounded-full transition-all duration-300", tone.bar)}
                    style={{ width: `${Math.max(4, Math.min(100, step.percent))}%` }}
                  />
                </div>
              ) : null}
            </div>
          );

          return (
            <div className="flex items-stretch xl:min-w-0 xl:flex-1" key={step.id} role="listitem">
              {step.href ? (
                <Link className="block w-full focus:outline-none" href={step.href}>
                  {inner}
                </Link>
              ) : (
                <div className="w-full">{inner}</div>
              )}
              {index < steps.length - 1 ? (
                <div
                  aria-hidden="true"
                  className="hidden shrink-0 items-center justify-center px-1 text-muted-foreground/70 xl:flex"
                >
                  <svg fill="none" height="18" viewBox="0 0 20 18" width="20">
                    <path
                      d="M3 9H16M16 9L11.5 4.5M16 9L11.5 13.5"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.75"
                    />
                  </svg>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export type BarChartSeries = {
  key: string;
  label: string;
  fillHex: string;
};

export type BarChartDatum = {
  label: string;
  sublabel?: string;
  values: Record<string, number>;
};

export function DashboardBarChart({
  title,
  description,
  badge,
  series,
  data,
  valueSuffix = "",
  emptyText = "No chart data available yet.",
}: {
  title: string;
  description?: string;
  badge?: string;
  series: BarChartSeries[];
  data: BarChartDatum[];
  valueSuffix?: string;
  emptyText?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const allValues = data.flatMap((item) => series.map((s) => Math.max(0, item.values[s.key] ?? 0)));
  const maxRaw = Math.max(1, ...allValues);
  const yTop = maxRaw <= 4 ? 4 : Math.ceil(maxRaw / 4) * 4;
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((yTop * i) / 4));

  const svgWidth = 640;
  const svgHeight = 230;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 38;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const groupCount = Math.max(1, data.length);
  const groupW = plotW / groupCount;
  const barGap = 4;
  const maxBarW = series.length > 1 ? 20 : 32;
  const barW = Math.min(maxBarW, Math.max(8, (groupW * 0.66 - barGap * (series.length - 1)) / Math.max(1, series.length)));

  const activeDatum = hoveredIndex !== null ? data[hoveredIndex] ?? null : null;

  return (
    <Card className="flex h-full flex-col justify-between border-border bg-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
            {badge ? <Badge variant="secondary">{badge}</Badge> : null}
          </div>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {series.map((s) => (
            <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground" key={s.key}>
              <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: s.fillHex }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            aria-label={title}
            className="h-56 w-full overflow-visible"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          >
            {ticks.map((tick) => {
              const y = padTop + plotH - (tick / yTop) * plotH;
              return (
                <g key={tick}>
                  <line
                    stroke="currentColor"
                    strokeDasharray="3 4"
                    strokeOpacity={tick === 0 ? 0.22 : 0.12}
                    x1={padLeft}
                    x2={svgWidth - padRight}
                    y1={y}
                    y2={y}
                  />
                  <text
                    className="fill-muted-foreground text-[10px] font-medium"
                    dominantBaseline="middle"
                    textAnchor="end"
                    x={padLeft - 8}
                    y={y}
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {data.map((item, idx) => {
              const cx = padLeft + idx * groupW + groupW / 2;
              const totalBarsW = series.length * barW + (series.length - 1) * barGap;
              const startX = cx - totalBarsW / 2;
              const isHovered = hoveredIndex === idx;

              return (
                <g
                  className="cursor-pointer"
                  key={`${item.label}-${idx}`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <rect
                    fill="currentColor"
                    fillOpacity={isHovered ? 0.05 : 0}
                    height={plotH}
                    rx="6"
                    width={Math.max(24, groupW - 6)}
                    x={cx - Math.max(24, groupW - 6) / 2}
                    y={padTop}
                  />
                  {series.map((s, sIdx) => {
                    const val = Math.max(0, item.values[s.key] ?? 0);
                    const rawH = (val / yTop) * plotH;
                    const barH = val > 0 ? Math.max(4, rawH) : 2;
                    const x = startX + sIdx * (barW + barGap);
                    const y = padTop + plotH - barH;
                    return (
                      <rect
                        fill={s.fillHex}
                        fillOpacity={val > 0 ? (isHovered ? 1 : 0.88) : 0.18}
                        height={barH}
                        key={s.key}
                        rx="4"
                        width={barW}
                        x={x}
                        y={y}
                      />
                    );
                  })}
                  <text
                    className="fill-foreground text-[11px] font-medium"
                    textAnchor="middle"
                    x={cx}
                    y={padTop + plotH + 16}
                  >
                    {item.label}
                  </text>
                  {item.sublabel ? (
                    <text
                      className="fill-muted-foreground text-[10px]"
                      textAnchor="middle"
                      x={cx}
                      y={padTop + plotH + 29}
                    >
                      {item.sublabel}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>

          <div className="mt-1 flex min-h-6 flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
            {activeDatum ? (
              <div className="flex flex-wrap items-center gap-3 font-medium text-foreground">
                <span>
                  {activeDatum.label}
                  {activeDatum.sublabel ? ` (${activeDatum.sublabel})` : ""}:
                </span>
                {series.map((s) => (
                  <span className="inline-flex items-center gap-1" key={s.key}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.fillHex }} />
                    {s.label}: <strong className="tabular-nums">{activeDatum.values[s.key] ?? 0}{valueSuffix}</strong>
                  </span>
                ))}
              </div>
            ) : (
              <span>Hover any column to inspect exact values.</span>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

export type AreaChartPoint = {
  label: string;
  value: number;
  helper?: string;
};

export function DashboardAreaChart({
  title,
  description,
  badge,
  data,
  strokeHex = "#0f766e",
  unit = "",
  emptyText = "Not enough measurements yet.",
}: {
  title: string;
  description?: string;
  badge?: string;
  data: AreaChartPoint[];
  strokeHex?: string;
  unit?: string;
  emptyText?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gradId = `area-grad-${title.toLowerCase().replace(/[^a-z0-9]/g, "") || "chart"}`;

  const svgWidth = 560;
  const svgHeight = 200;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const vals = data.map((d) => d.value);
  const minVal = vals.length ? Math.min(...vals) : 0;
  const maxVal = vals.length ? Math.max(...vals) : 10;
  const { yMin, yMax, ticks } = computeNiceChartTicks(minVal, maxVal);
  const ySpan = Math.max(1, yMax - yMin);

  const coords = data.map((pt, idx) => {
    const x = data.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (data.length - 1)) * plotW;
    const y = padTop + plotH - ((pt.value - yMin) / ySpan) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords.map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  const areaPath = coords.length
    ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
    : "";

  const activePoint = hoveredIndex !== null ? coords[hoveredIndex] : coords[coords.length - 1] ?? null;

  return (
    <Card className="flex h-full flex-col justify-between border-border bg-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
            {badge ? <Badge variant="secondary">{badge}</Badge> : null}
          </div>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {activePoint ? (
          <Badge variant="outline">
            {activePoint.label}: <strong className="ml-1 tabular-nums">{activePoint.value.toLocaleString("en-BD")}{unit}</strong>
          </Badge>
        ) : null}
      </div>

      {coords.length < 2 ? (
        <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <svg aria-label={title} className="h-48 w-full overflow-visible" role="img" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={strokeHex} stopOpacity="0.26" />
              <stop offset="100%" stopColor={strokeHex} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {ticks.map((val) => {
            const ratio = (val - yMin) / ySpan;
            const y = padTop + plotH - ratio * plotH;
            return (
              <g key={val}>
                <line stroke="currentColor" strokeDasharray="3 4" strokeOpacity={0.14} x1={padLeft} x2={svgWidth - padRight} y1={y} y2={y} />
                <text className="fill-muted-foreground text-[10px]" dominantBaseline="middle" textAnchor="end" x={padLeft - 8} y={y}>
                  {formatCompactNumber(val)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={linePath} fill="none" stroke={strokeHex} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />

          {coords.map((pt, idx) => (
            <g
              className="cursor-pointer"
              key={`${pt.label}-${idx}`}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <circle cx={pt.x} cy={pt.y} fill="transparent" r={14} />
              <circle
                cx={pt.x}
                cy={pt.y}
                fill="#ffffff"
                r={hoveredIndex === idx ? 5.5 : 4}
                stroke={strokeHex}
                strokeWidth="2.5"
              />
              <text className="fill-muted-foreground text-[10px]" textAnchor="middle" x={pt.x} y={padTop + plotH + 18}>
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      )}
    </Card>
  );
}

export type DonutSegment = {
  label: string;
  value: number;
  colorHex: string;
  helper?: string;
};

export function DashboardDonutChart({
  title,
  description,
  centerLabel,
  centerValue,
  segments,
}: {
  title: string;
  description?: string;
  centerLabel: string;
  centerValue: string;
  segments: DonutSegment[];
}) {
  const total = segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0);
  const radius = 52;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce<Array<DonutSegment & { length: number; dashOffset: number; share: number }>>(
    (acc, seg) => {
      const prevLength = acc.reduce((sum, item) => sum + item.length, 0);
      const val = Math.max(0, seg.value);
      const share = total > 0 ? val / total : 0;
      const length = share * circumference;
      acc.push({
        ...seg,
        length,
        dashOffset: -prevLength,
        share,
      });
      return acc;
    },
    [],
  );

  return (
    <Card className="flex h-full flex-col justify-between border-border bg-card p-4 sm:p-5">
      <div className="mb-3 space-y-0.5">
        <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="relative h-36 w-36 shrink-0">
          <svg aria-label={title} className="h-full w-full -rotate-90" role="img" viewBox="0 0 140 140">
            <circle
              cx="70"
              cy="70"
              fill="none"
              r={radius}
              stroke="currentColor"
              strokeOpacity={0.1}
              strokeWidth={strokeWidth}
            />
            {total > 0
              ? arcs.map((arc) =>
                  arc.length > 0 ? (
                    <circle
                      cx="70"
                      cy="70"
                      fill="none"
                      key={arc.label}
                      r={radius}
                      stroke={arc.colorHex}
                      strokeDasharray={`${arc.length} ${circumference}`}
                      strokeDashoffset={arc.dashOffset}
                      strokeLinecap="butt"
                      strokeWidth={strokeWidth}
                    />
                  ) : null,
                )
              : null}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <strong className="text-lg font-bold leading-tight tracking-tight text-foreground tabular-nums">
              {centerValue}
            </strong>
            <span className="max-w-20 truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {centerLabel}
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {arcs.map((seg) => (
            <div className="flex items-center justify-between gap-2 text-xs" key={seg.label}>
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.colorHex }} />
                <div className="min-w-0">
                  <span className="block truncate font-medium text-foreground">{seg.label}</span>
                  {seg.helper ? (
                    <span className="block truncate text-[11px] text-muted-foreground">{seg.helper}</span>
                  ) : null}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <strong className="block font-semibold text-foreground tabular-nums">{seg.value.toLocaleString("en-BD")}</strong>
                <span className="block text-[10px] text-muted-foreground tabular-nums">
                  {total > 0 ? `${Math.round(seg.share * 100)}%` : "0%"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
