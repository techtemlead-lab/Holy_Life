"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type HealthSeriesPoint = {
  label: string;
  sublabel?: string;
  value: number;
  helper?: string;
};

export type BpSeriesPoint = {
  label: string;
  sublabel?: string;
  systolic: number;
  diastolic: number;
};

function computeBounds(values: number[], includeValues: number[] = []): { min: number; max: number } {
  const all = [...values, ...includeValues].filter((v) => Number.isFinite(v));
  if (!all.length) return { min: 0, max: 10 };
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min === max) {
    min = Math.max(0, min - 2);
    max = max + 2;
  } else {
    const pad = (max - min) * 0.16;
    min = Math.max(0, min - pad);
    max = max + pad;
  }
  return { min, max };
}

function formatTick(v: number, decimals: number): string {
  if (!Number.isFinite(v)) return "0";
  return decimals === 0 ? String(Math.round(v)) : v.toFixed(decimals);
}

export function HealthTrendLineChart({
  title,
  unit,
  points,
  color = "#0f766e",
  average,
  healthyMin,
  healthyMax,
  decimals = 1,
  badgeText,
  badgeVariant = "outline",
  emptyText = "Log your first reading to see your chart.",
  subtitle,
}: {
  title: string;
  unit: string;
  points: HealthSeriesPoint[];
  color?: string;
  average?: number | null;
  healthyMin?: number;
  healthyMax?: number;
  decimals?: number;
  badgeText?: string;
  badgeVariant?: "success" | "warning" | "info" | "secondary" | "outline" | "destructive";
  emptyText?: string;
  subtitle?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const gradientId = `hl-grad-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  const W = 560;
  const H = 200;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vals = points.map((p) => p.value);
  const refs = [
    ...(average !== null && average !== undefined ? [average] : []),
  ];
  const { min, max } = computeBounds(vals, refs);
  const span = Math.max(0.001, max - min);
  const toY = (v: number) => padT + plotH - ((v - min) / span) * plotH;
  const toX = (i: number) =>
    points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;

  const coords = points.map((p, i) => ({ ...p, x: toX(i), y: toY(p.value) }));
  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords.at(-1)!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const ticks = [0, 0.5, 1].map((r) => min + span * r);
  const active = hovered !== null ? coords[hovered] : coords.at(-1) ?? null;

  const bandTop =
    healthyMax !== undefined ? Math.max(padT, Math.min(padT + plotH, toY(healthyMax))) : null;
  const bandBottom =
    healthyMin !== undefined ? Math.max(padT, Math.min(padT + plotH, toY(healthyMin))) : null;

  const showEvery = Math.max(1, Math.ceil(coords.length / 6));

  return (
    <Card className="flex h-full flex-col overflow-hidden border-border/90 shadow-2xs">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-2">
        <div className="min-w-0 space-y-0.5">
          <CardTitle className="text-sm font-bold text-foreground">{title}</CardTitle>
          {subtitle ? <CardDescription className="text-[11px]">{subtitle}</CardDescription> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {badgeText ? (
            <Badge className="text-[10px]" variant={badgeVariant}>
              {badgeText}
            </Badge>
          ) : null}
          {active ? (
            <span className="rounded-lg bg-muted px-2 py-0.5 text-xs font-bold tabular-nums text-foreground">
              {formatTick(active.value, decimals)}
              {unit ? ` ${unit}` : ""}
            </span>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-2 pt-0">
        {coords.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-4 text-center text-xs text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          <>
            <svg
              aria-label={`${title} trend chart`}
              className="h-44 w-full overflow-visible"
              role="img"
              viewBox={`0 0 ${W} ${H}`}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={color} stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {bandTop !== null && bandBottom !== null && bandBottom > bandTop ? (
                <rect
                  fill="#10b981"
                  fillOpacity="0.08"
                  height={bandBottom - bandTop}
                  rx="4"
                  width={plotW}
                  x={padL}
                  y={bandTop}
                />
              ) : null}

              {ticks.map((t, idx) => {
                const y = toY(t);
                return (
                  <g key={idx}>
                    <line
                      stroke="currentColor"
                      strokeDasharray="3 4"
                      strokeOpacity="0.14"
                      x1={padL}
                      x2={W - padR}
                      y1={y}
                      y2={y}
                    />
                    <text
                      className="fill-muted-foreground text-[10px]"
                      dominantBaseline="middle"
                      textAnchor="end"
                      x={padL - 8}
                      y={y}
                    >
                      {formatTick(t, decimals)}
                    </text>
                  </g>
                );
              })}

              {average !== null && average !== undefined ? (
                <g>
                  <line
                    stroke={color}
                    strokeDasharray="5 4"
                    strokeOpacity="0.55"
                    strokeWidth="1.4"
                    x1={padL}
                    x2={W - padR}
                    y1={toY(average)}
                    y2={toY(average)}
                  />
                </g>
              ) : null}

              {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
              {coords.length >= 2 ? (
                <path
                  d={linePath}
                  fill="none"
                  stroke={color}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.6"
                />
              ) : null}

              {coords.map((pt, i) => (
                <g
                  className="cursor-pointer"
                  key={`${pt.label}-${i}`}
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <circle cx={pt.x} cy={pt.y} fill="transparent" r={15} />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    fill="#ffffff"
                    r={hovered === i || i === coords.length - 1 ? 5 : 3.6}
                    stroke={color}
                    strokeWidth="2.4"
                  />
                  {i % showEvery === 0 || i === coords.length - 1 ? (
                    <text
                      className="fill-muted-foreground text-[10px]"
                      textAnchor="middle"
                      x={pt.x}
                      y={padT + plotH + 18}
                    >
                      {pt.label.length > 12 ? `${pt.label.slice(0, 11)}…` : pt.label}
                    </text>
                  ) : null}
                </g>
              ))}
            </svg>

            <div className="flex min-h-6 flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
              <span className="truncate">
                {active ? (
                  <>
                    <strong className="text-foreground">{active.label}</strong>
                    {active.sublabel ? ` · ${active.sublabel}` : ""}
                    {active.helper ? ` · ${active.helper}` : ""}
                  </>
                ) : null}
              </span>
              {average !== null && average !== undefined ? (
                <span className="shrink-0 font-semibold text-foreground tabular-nums">
                  Avg: {formatTick(average, decimals)}
                  {unit ? ` ${unit}` : ""}
                </span>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function BloodPressureTrendChart({
  title = "Blood Pressure",
  subtitle = "Systolic / Diastolic (mmHg)",
  points,
  avgSystolic,
  avgDiastolic,
  emptyText = "Log blood pressure readings to view systolic & diastolic trends.",
}: {
  title?: string;
  subtitle?: string;
  points: BpSeriesPoint[];
  avgSystolic?: number | null;
  avgDiastolic?: number | null;
  emptyText?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const W = 560;
  const H = 200;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allVals = points.flatMap((p) => [p.systolic, p.diastolic]);
  const { min, max } = computeBounds(allVals, [80, 120]);
  const span = Math.max(1, max - min);
  const toY = (v: number) => padT + plotH - ((v - min) / span) * plotH;
  const toX = (i: number) =>
    points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;

  const sysPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.systolic).toFixed(1)}`)
    .join(" ");
  const diaPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(p.diastolic).toFixed(1)}`)
    .join(" ");
  const ticks = [0, 0.5, 1].map((r) => Math.round(min + span * r));
  const active = hovered !== null ? points[hovered] : points.at(-1) ?? null;
  const showEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <Card className="flex h-full flex-col overflow-hidden border-border/90 shadow-2xs">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-2">
        <div className="space-y-0.5">
          <CardTitle className="text-sm font-bold text-foreground">{title}</CardTitle>
          <CardDescription className="text-[11px]">{subtitle}</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
            <i className="inline-block size-2 rounded-full bg-rose-600" />
            Sys
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
            <i className="inline-block size-2 rounded-full bg-sky-600" />
            Dia
          </span>
          {active ? (
            <span className="rounded-lg bg-muted px-2 py-0.5 text-xs font-bold tabular-nums text-foreground">
              {Math.round(active.systolic)}/{Math.round(active.diastolic)}
            </span>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-2 pt-0">
        {points.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-4 text-center text-xs text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          <>
            <svg aria-label={title} className="h-44 w-full overflow-visible" role="img" viewBox={`0 0 ${W} ${H}`}>
              {ticks.map((t, idx) => (
                <g key={idx}>
                  <line
                    stroke="currentColor"
                    strokeDasharray="3 4"
                    strokeOpacity="0.14"
                    x1={padL}
                    x2={W - padR}
                    y1={toY(t)}
                    y2={toY(t)}
                  />
                  <text className="fill-muted-foreground text-[10px]" dominantBaseline="middle" textAnchor="end" x={padL - 8} y={toY(t)}>
                    {t}
                  </text>
                </g>
              ))}

              <line
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                x1={padL}
                x2={W - padR}
                y1={toY(120)}
                y2={toY(120)}
              />
              <line
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeOpacity="0.35"
                strokeWidth="1.2"
                x1={padL}
                x2={W - padR}
                y1={toY(80)}
                y2={toY(80)}
              />

              {points.length >= 2 ? (
                <>
                  <path d={diaPath} fill="none" stroke="#0284c7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" />
                  <path d={sysPath} fill="none" stroke="#e11d48" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.6" />
                </>
              ) : null}

              {points.map((p, i) => {
                const x = toX(i);
                return (
                  <g
                    className="cursor-pointer"
                    key={`${p.label}-${i}`}
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <rect fill="transparent" height={plotH} width={Math.max(16, plotW / Math.max(1, points.length))} x={x - Math.max(8, plotW / Math.max(2, points.length * 2))} y={padT} />
                    <circle cx={x} cy={toY(p.systolic)} fill="#ffffff" r={hovered === i ? 5 : 3.6} stroke="#e11d48" strokeWidth="2.2" />
                    <circle cx={x} cy={toY(p.diastolic)} fill="#ffffff" r={hovered === i ? 5 : 3.6} stroke="#0284c7" strokeWidth="2.2" />
                    {i % showEvery === 0 || i === points.length - 1 ? (
                      <text className="fill-muted-foreground text-[10px]" textAnchor="middle" x={x} y={padT + plotH + 18}>
                        {p.label.length > 12 ? `${p.label.slice(0, 11)}…` : p.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>

            <div className="flex min-h-6 flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
              <span className="truncate">
                {active ? (
                  <>
                    <strong className="text-foreground">{active.label}</strong>
                    {active.sublabel ? ` · ${active.sublabel}` : ""}
                  </>
                ) : null}
              </span>
              {avgSystolic != null && avgDiastolic != null ? (
                <span className="shrink-0 font-semibold text-foreground tabular-nums">
                  Avg: {Math.round(avgSystolic)}/{Math.round(avgDiastolic)} mmHg
                </span>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function HealthAverageBarChart({
  title,
  subtitle,
  items,
  unit = "",
  decimals = 1,
  color = "#0f766e",
  emptyText = "No class or date averages yet.",
}: {
  title: string;
  subtitle?: string;
  items: Array<{ label: string; value: number; meta?: string }>;
  unit?: string;
  decimals?: number;
  color?: string;
  emptyText?: string;
}) {
  const maxVal = items.length ? Math.max(...items.map((i) => i.value), 1) : 1;

  return (
    <Card className="border-border/90 shadow-2xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-bold text-foreground">{title}</CardTitle>
        {subtitle ? <CardDescription className="text-[11px]">{subtitle}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-xs text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const pct = Math.max(8, Math.min(100, (item.value / maxVal) * 100));
              return (
                <div className="space-y-1" key={`${item.label}-${idx}`}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-foreground">{item.label}</span>
                    <span className="shrink-0 font-bold tabular-nums text-foreground">
                      {formatTick(item.value, decimals)}
                      {unit ? ` ${unit}` : ""}
                      {item.meta ? (
                        <span className="ml-1.5 font-normal text-muted-foreground">({item.meta})</span>
                      ) : null}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full transition-all duration-300")}
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
