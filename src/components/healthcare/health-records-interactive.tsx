"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Droplets,
  HeartPulse,
  Info,
  Scale,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type VitalTrendPoint = {
  id: string;
  dateLabel: string;
  shortDate: string;
  source: "MEMBER_SELF" | "CLINICAL";
  weightKg: number | null;
  bmi: number | null;
  systolic: number | null;
  diastolic: number | null;
  glucose: number | null;
};

type FocusTab = "all" | "body" | "bp" | "glucose";

type PreviewSnapshot = {
  heightCm: number | null;
  weightKg: number | null;
  systolic: number | null;
  diastolic: number | null;
  glucose: number | null;
};

function parsePositive(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function classifyBmi(bmi: number): { label: string; variant: "success" | "warning" | "destructive" | "info" } {
  if (bmi < 18.5) return { label: "Underweight", variant: "info" };
  if (bmi < 25) return { label: "Healthy range", variant: "success" };
  if (bmi < 30) return { label: "Overweight", variant: "warning" };
  return { label: "Obese range", variant: "destructive" };
}

function classifyBp(
  systolic: number,
  diastolic: number,
): { label: string; variant: "success" | "warning" | "destructive" } {
  if (systolic < 120 && diastolic < 80) return { label: "Normal", variant: "success" };
  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return { label: "Elevated", variant: "warning" };
  }
  if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
    return { label: "High · Stage 1", variant: "warning" };
  }
  return { label: "High · Stage 2", variant: "destructive" };
}

const FOCUS_TABS: Array<{ id: FocusTab; label: string; icon: typeof Activity }> = [
  { id: "all", label: "All", icon: Activity },
  { id: "body", label: "Weight & BMI", icon: Scale },
  { id: "bp", label: "BP", icon: HeartPulse },
  { id: "glucose", label: "Glucose", icon: Droplets },
];

export function VitalsFormEnhancer({
  latestHeightCm,
  children,
}: {
  latestHeightCm: number | null;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [focus, setFocus] = useState<FocusTab>("all");
  const [showGuide, setShowGuide] = useState(false);
  const [preview, setPreview] = useState<PreviewSnapshot>({
    heightCm: null,
    weightKg: null,
    systolic: null,
    diastolic: null,
    glucose: null,
  });

  const applyFocus = (next: FocusTab) => {
    setFocus(next);
    const root = containerRef.current;
    if (!root) return;
    const groups = root.querySelectorAll<HTMLElement>("[data-vital-group]");
    groups.forEach((group) => {
      const kind = group.dataset.vitalGroup;
      if (next === "all" || kind === next) {
        group.classList.remove("hidden");
      } else {
        group.classList.add("hidden");
      }
    });
  };

  const handleInput = () => {
    const root = containerRef.current;
    if (!root) return;
    const read = (name: string) =>
      parsePositive(root.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value);

    setPreview({
      heightCm: read("heightCm"),
      weightKg: read("weightKg"),
      systolic: read("systolicMmHg"),
      diastolic: read("diastolicMmHg"),
      glucose: read("bloodGlucoseMgDl"),
    });
  };

  const effectiveHeight = preview.heightCm ?? latestHeightCm;
  const computedBmi =
    preview.weightKg !== null && effectiveHeight !== null && effectiveHeight >= 20
      ? Math.round((preview.weightKg / ((effectiveHeight / 100) * (effectiveHeight / 100))) * 10) / 10
      : null;
  const bmiMeta = computedBmi !== null ? classifyBmi(computedBmi) : null;

  const hasOnlyOneBp =
    (preview.systolic !== null && preview.diastolic === null) ||
    (preview.systolic === null && preview.diastolic !== null);
  const bpOrderInvalid =
    preview.systolic !== null && preview.diastolic !== null && preview.diastolic >= preview.systolic;
  const bpMeta =
    preview.systolic !== null && preview.diastolic !== null && !bpOrderInvalid
      ? classifyBp(preview.systolic, preview.diastolic)
      : null;

  const hasAnyPreview =
    computedBmi !== null || hasOnlyOneBp || bpOrderInvalid || bpMeta !== null || preview.glucose !== null;

  return (
    <div className="space-y-4" onInput={handleInput} ref={containerRef}>
      {/* Focus Pills + Reference Guide Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          aria-label="Filter measurement inputs"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-secondary/45 p-1"
          role="tablist"
        >
          {FOCUS_TABS.map((tab) => {
            const TabIcon = tab.icon;
            const active = focus === tab.id;
            return (
              <button
                aria-selected={active}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={tab.id}
                onClick={() => applyFocus(tab.id)}
                role="tab"
                type="button"
              >
                <TabIcon className={cn("size-3.5", active ? "text-teal-600 dark:text-teal-400" : "")} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground"
          onClick={() => setShowGuide((prev) => !prev)}
          type="button"
        >
          <BookOpen className="size-3.5 text-teal-600 dark:text-teal-400" />
          <span>Healthy reference guide</span>
          {showGuide ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>

      {/* Collapsible Reference Guide */}
      {showGuide ? (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-teal-200/80 bg-teal-50/55 p-4 text-xs dark:border-teal-800/60 dark:bg-teal-950/30 sm:grid-cols-3">
          <div className="space-y-1">
            <strong className="flex items-center gap-1.5 font-semibold text-teal-950 dark:text-teal-100">
              <Scale className="size-3.5 text-teal-600 dark:text-teal-400" />
              BMI (kg/m²)
            </strong>
            <p className="leading-relaxed text-teal-900/85 dark:text-teal-200/85">
              Healthy: <strong>18.5 – 24.9</strong> · Overweight: 25 – 29.9 · Obese: 30+
            </p>
          </div>
          <div className="space-y-1">
            <strong className="flex items-center gap-1.5 font-semibold text-teal-950 dark:text-teal-100">
              <HeartPulse className="size-3.5 text-teal-600 dark:text-teal-400" />
              Blood pressure (mmHg)
            </strong>
            <p className="leading-relaxed text-teal-900/85 dark:text-teal-200/85">
              Normal: <strong>&lt;120 / &lt;80</strong> · Elevated: 120–129 / &lt;80 · High: 130+ / 80+
            </p>
          </div>
          <div className="space-y-1">
            <strong className="flex items-center gap-1.5 font-semibold text-teal-950 dark:text-teal-100">
              <Droplets className="size-3.5 text-teal-600 dark:text-teal-400" />
              Blood glucose (mg/dL)
            </strong>
            <p className="leading-relaxed text-teal-900/85 dark:text-teal-200/85">
              Fasting normal: <strong>70 – 99</strong> · 2 hrs after meal: <strong>&lt;140</strong>
            </p>
          </div>
        </div>
      ) : null}

      {/* Form slot */}
      {children}

      {/* Live Health Preview Strip */}
      {hasAnyPreview ? (
        <div
          aria-live="polite"
          className="rounded-xl border border-border bg-secondary/40 p-3.5 sm:p-4"
        >
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Info className="size-3.5 text-teal-600 dark:text-teal-400" />
            <span>Live health preview</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {computedBmi !== null && bmiMeta ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <span className="text-muted-foreground">BMI:</span>
                <strong className="font-bold tabular-nums text-foreground">
                  {computedBmi.toFixed(1)}
                </strong>
                <Badge variant={bmiMeta.variant}>{bmiMeta.label}</Badge>
                {preview.heightCm === null && latestHeightCm !== null ? (
                  <span className="text-[10px] text-muted-foreground">
                    (using saved {latestHeightCm} cm)
                  </span>
                ) : null}
              </div>
            ) : null}

            {bpMeta && preview.systolic !== null && preview.diastolic !== null ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <span className="text-muted-foreground">BP:</span>
                <strong className="font-bold tabular-nums text-foreground">
                  {preview.systolic}/{preview.diastolic} mmHg
                </strong>
                <Badge variant={bpMeta.variant}>{bpMeta.label}</Badge>
              </div>
            ) : null}

            {hasOnlyOneBp ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>Enter both systolic (top) and diastolic (bottom) blood pressure values.</span>
              </div>
            ) : null}

            {bpOrderInvalid ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-900 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-200">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>Systolic (top) BP must be higher than diastolic (bottom) BP.</span>
              </div>
            ) : null}

            {preview.glucose !== null ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <span className="text-muted-foreground">Glucose:</span>
                <strong className="font-bold tabular-nums text-foreground">
                  {preview.glucose} mg/dL
                </strong>
                <span className="text-[11px] text-muted-foreground">
                  Fasting normal 70–99 · Post-meal &lt;140 mg/dL
                </span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type ChartMetric = "weight" | "bmi" | "bp" | "glucose";

const CHART_META: Record<
  ChartMetric,
  {
    label: string;
    unit: string;
    color: string;
    guideMin?: number;
    guideMax?: number;
    guideLabel: string;
  }
> = {
  weight: { label: "Weight", unit: "kg", color: "#0f766e", guideLabel: "Track steady changes over time" },
  bmi: {
    label: "BMI",
    unit: "",
    color: "#0284c7",
    guideMin: 18.5,
    guideMax: 24.9,
    guideLabel: "Healthy band: 18.5 – 24.9",
  },
  bp: {
    label: "Blood pressure",
    unit: "mmHg",
    color: "#d97706",
    guideMax: 120,
    guideLabel: "Normal systolic target: <120 mmHg",
  },
  glucose: {
    label: "Blood glucose",
    unit: "mg/dL",
    color: "#7c3aed",
    guideMin: 70,
    guideMax: 99,
    guideLabel: "Fasting reference: 70 – 99 mg/dL",
  },
};

export function HealthTrendChart({ points }: { points: VitalTrendPoint[] }) {
  const [metric, setMetric] = useState<ChartMetric>("weight");

  const meta = CHART_META[metric];

  const series = useMemo(() => {
    const chronological = [...points];
    const items: Array<{ label: string; shortDate: string; value: number; secondary?: number; source: string }> = [];

    for (const pt of chronological) {
      if (metric === "weight" && pt.weightKg !== null) {
        items.push({ label: pt.dateLabel, shortDate: pt.shortDate, value: pt.weightKg, source: pt.source });
      } else if (metric === "bmi" && pt.bmi !== null) {
        items.push({ label: pt.dateLabel, shortDate: pt.shortDate, value: pt.bmi, source: pt.source });
      } else if (metric === "bp" && pt.systolic !== null && pt.diastolic !== null) {
        items.push({
          label: pt.dateLabel,
          shortDate: pt.shortDate,
          value: pt.systolic,
          secondary: pt.diastolic,
          source: pt.source,
        });
      } else if (metric === "glucose" && pt.glucose !== null) {
        items.push({ label: pt.dateLabel, shortDate: pt.shortDate, value: pt.glucose, source: pt.source });
      }
    }
    return items.slice(-14);
  }, [points, metric]);

  const width = 640;
  const height = 200;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allValues = series.flatMap((s) => (s.secondary !== undefined ? [s.value, s.secondary] : [s.value]));
  if (meta.guideMax !== undefined && series.length >= 2) allValues.push(meta.guideMax);
  if (meta.guideMin !== undefined && series.length >= 2) allValues.push(meta.guideMin);

  const rawMin = allValues.length ? Math.min(...allValues) : 0;
  const rawMax = allValues.length ? Math.max(...allValues) : 100;
  const span = Math.max(1, rawMax - rawMin);
  const yMin = Math.floor(rawMin - span * 0.12);
  const yMax = Math.ceil(rawMax + span * 0.12);

  const getX = (idx: number) =>
    series.length <= 1 ? padL + plotW / 2 : padL + (idx / (series.length - 1)) * plotW;
  const getY = (val: number) => padT + ((yMax - val) / Math.max(1, yMax - yMin)) * plotH;

  const primaryPath = series
    .map((pt, i) => `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(pt.value).toFixed(1)}`)
    .join(" ");
  const areaPath =
    series.length >= 2
      ? `${primaryPath} L${getX(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${getX(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : "";
  const secondaryPath =
    metric === "bp"
      ? series
          .map((pt, i) => `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(pt.secondary ?? 0).toFixed(1)}`)
          .join(" ")
      : "";

  const latest = series[series.length - 1] ?? null;
  const previous = series.length >= 2 ? series[series.length - 2] : null;
  const delta = latest && previous ? Math.round((latest.value - previous.value) * 10) / 10 : null;
  const minVal = series.length ? Math.min(...series.map((s) => s.value)) : null;
  const maxVal = series.length ? Math.max(...series.map((s) => s.value)) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          aria-label="Trend chart metric"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1"
          role="tablist"
        >
          {(Object.keys(CHART_META) as ChartMetric[]).map((key) => {
            const active = metric === key;
            return (
              <button
                aria-selected={active}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={key}
                onClick={() => setMetric(key)}
                role="tab"
                type="button"
              >
                {CHART_META[key].label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-medium text-muted-foreground">{meta.guideLabel}</span>
      </div>

      {series.length >= 2 ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-border bg-secondary/30 px-3 py-2">
              <span className="block text-[11px] text-muted-foreground">Latest</span>
              <strong className="text-sm font-bold tabular-nums text-foreground">
                {metric === "bp" && latest?.secondary !== undefined
                  ? `${latest.value}/${latest.secondary}`
                  : `${latest?.value.toFixed(metric === "bmi" ? 1 : 1)} ${meta.unit}`.trim()}
              </strong>
            </div>
            <div className="rounded-xl border border-border bg-secondary/30 px-3 py-2">
              <span className="block text-[11px] text-muted-foreground">Range</span>
              <strong className="text-sm font-semibold tabular-nums text-foreground">
                {minVal}–{maxVal} {meta.unit}
              </strong>
            </div>
            <div className="rounded-xl border border-border bg-secondary/30 px-3 py-2">
              <span className="block text-[11px] text-muted-foreground">Last change</span>
              <strong className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-foreground">
                {delta !== null && delta > 0 ? (
                  <TrendingUp className="size-3.5 text-amber-600" />
                ) : delta !== null && delta < 0 ? (
                  <TrendingDown className="size-3.5 text-emerald-600" />
                ) : null}
                <span>
                  {delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta} ${meta.unit}`.trim()}
                </span>
              </strong>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card p-3">
            <svg
              aria-label={`${meta.label} trend chart`}
              className="h-auto w-full"
              role="img"
              viewBox={`0 0 ${width} ${height}`}
            >
              {/* Horizontal gridlines */}
              {[0, 0.5, 1].map((ratio) => {
                const y = padT + ratio * plotH;
                const val = Math.round(yMax - ratio * (yMax - yMin));
                return (
                  <g key={ratio}>
                    <line
                      stroke="currentColor"
                      strokeDasharray="3 4"
                      strokeOpacity="0.12"
                      x1={padL}
                      x2={width - padR}
                      y1={y}
                      y2={y}
                    />
                    <text
                      fill="currentColor"
                      fillOpacity="0.55"
                      fontSize="10"
                      textAnchor="end"
                      x={padL - 8}
                      y={y + 3}
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Reference guide line */}
              {meta.guideMax !== undefined ? (
                <line
                  stroke="#10b981"
                  strokeDasharray="5 5"
                  strokeOpacity="0.65"
                  strokeWidth="1.25"
                  x1={padL}
                  x2={width - padR}
                  y1={getY(meta.guideMax)}
                  y2={getY(meta.guideMax)}
                />
              ) : null}

              {/* Area under primary line */}
              <path d={areaPath} fill={meta.color} fillOpacity="0.09" />

              {/* Primary line */}
              <path
                d={primaryPath}
                fill="none"
                stroke={meta.color}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
              />

              {/* Secondary line for diastolic BP */}
              {metric === "bp" ? (
                <path
                  d={secondaryPath}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
              ) : null}

              {/* Points + X labels */}
              {series.map((pt, idx) => {
                const x = getX(idx);
                const y = getY(pt.value);
                const showLabel =
                  idx === 0 || idx === series.length - 1 || idx % Math.ceil(series.length / 4) === 0;
                return (
                  <g key={`${pt.label}-${idx}`}>
                    <circle cx={x} cy={y} fill="#ffffff" r="4.5" stroke={meta.color} strokeWidth="2.2">
                      <title>{`${pt.label}: ${metric === "bp" ? `${pt.value}/${pt.secondary} mmHg` : `${pt.value} ${meta.unit}`}`}</title>
                    </circle>
                    {metric === "bp" && pt.secondary !== undefined ? (
                      <circle cx={x} cy={getY(pt.secondary)} fill="#ffffff" r="3.5" stroke="#0ea5e9" strokeWidth="2" />
                    ) : null}
                    {showLabel ? (
                      <text
                        fill="currentColor"
                        fillOpacity="0.58"
                        fontSize="10"
                        textAnchor="middle"
                        x={x}
                        y={height - 10}
                      >
                        {pt.shortDate}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>

            {metric === "bp" ? (
              <div className="mt-2 flex flex-wrap items-center gap-4 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-full bg-amber-600" />
                  Systolic (top)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-2.5 rounded-full bg-sky-500" />
                  Diastolic (bottom)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-4 bg-emerald-500" />
                  120 mmHg reference
                </span>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-6 py-8 text-center">
          <Activity className="size-8 text-muted-foreground/60" />
          <p className="mt-2 text-sm font-medium text-foreground">
            Log at least 2 {meta.label.toLowerCase()} readings to see your visual trend chart
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            Currently recorded: {series.length} {meta.label.toLowerCase()} reading{series.length === 1 ? "" : "s"}.
            Add another measurement in &ldquo;Update my health&rdquo; above to track changes over time.
          </p>
        </div>
      )}
    </div>
  );
}

export function ProgressHistoryFilter({
  items,
}: {
  items: Array<{
    id: string;
    source: "MEMBER_SELF" | "CLINICAL";
    desktopRow: React.ReactNode;
    mobileCard: React.ReactNode;
  }>;
}) {
  const [filter, setFilter] = useState<"ALL" | "MEMBER_SELF" | "CLINICAL">("ALL");
  const selfCount = items.filter((item) => item.source === "MEMBER_SELF").length;
  const clinicalCount = items.filter((item) => item.source === "CLINICAL").length;
  const visible = filter === "ALL" ? items : items.filter((item) => item.source === filter);

  return (
    <div className="space-y-3">
      <div
        aria-label="Filter progress history by source"
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1"
        role="tablist"
      >
        {[
          { id: "ALL" as const, label: `All (${items.length})` },
          { id: "MEMBER_SELF" as const, label: `Self reported (${selfCount})` },
          { id: "CLINICAL" as const, label: `Clinical team (${clinicalCount})` },
        ].map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              aria-selected={active}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                active
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/25 px-4 py-8 text-center text-xs text-muted-foreground">
          No health measurements recorded in this view yet.
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date &amp; time</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Weight / BMI</th>
                  <th className="px-4 py-3">Blood pressure</th>
                  <th className="px-4 py-3">Blood glucose</th>
                  <th className="px-4 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {visible.map((item) => item.desktopRow)}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">{visible.map((item) => item.mobileCard)}</div>
        </>
      )}
    </div>
  );
}
