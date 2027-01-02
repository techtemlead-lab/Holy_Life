"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Calendar,
  Droplets,
  ExternalLink,
  HeartPulse,
  Ruler,
  Scale,
  Search,
  Sparkles,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  Users,
  Video,
} from "lucide-react";
import {
  BloodPressureTrendChart,
  HealthAverageBarChart,
  HealthTrendLineChart,
} from "@/components/programs/health-track-charts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  HEALTH_METRIC_META,
  buildCohortBuckets,
  buildProgramPatientHealthRows,
  classifyBloodGlucose,
  classifyBmi,
  classifyHealthBp,
  classifyWhRatio,
  summarizeHealthLogs,
  type HealthTone,
  type SerializedHealthLog,
} from "@/lib/programs/health-tracking";
import { toast } from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

type EnrollmentSummary = {
  id: string;
  userId: string;
  status: string;
  user: { name: string; email: string | null; phone: string | null };
};

type LiveSessionSummary = {
  id: string;
  title: string;
  scheduledAt: string;
};

function toneBadgeVariant(tone: HealthTone): "success" | "warning" | "destructive" | "secondary" {
  if (tone === "health") return "success";
  if (tone === "warning") return "warning";
  if (tone === "danger") return "destructive";
  return "secondary";
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "P"
  );
}

export function ProgramHealthAnalyticsStudio({
  programId,
  programName,
  initialLogs,
  enrollments,
  liveSessions,
  canManage,
}: {
  programId: string;
  programName: string;
  initialLogs: SerializedHealthLog[];
  enrollments: EnrollmentSummary[];
  liveSessions: LiveSessionSummary[];
  canManage: boolean;
}) {
  const [logs, setLogs] = useState<SerializedHealthLog[]>(initialLogs);
  const [groupMode, setGroupMode] = useState<"date" | "class">("date");
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [adviceTarget, setAdviceTarget] = useState<{
    enrollmentId: string;
    logId: string;
    patientName: string;
    currentNote: string;
  } | null>(null);
  const [adviceDraft, setAdviceDraft] = useState("");
  const [savingAdvice, setSavingAdvice] = useState(false);

  const filteredLogs = useMemo(() => {
    if (selectedClassId === "ALL") return logs;
    if (selectedClassId === "GENERAL") return logs.filter((l) => !l.liveSessionId);
    return logs.filter((l) => l.liveSessionId === selectedClassId);
  }, [logs, selectedClassId]);

  const summary = useMemo(() => summarizeHealthLogs(filteredLogs), [filteredLogs]);
  const buckets = useMemo(() => buildCohortBuckets(filteredLogs, groupMode), [filteredLogs, groupMode]);
  const patientRows = useMemo(() => {
    const rows = buildProgramPatientHealthRows(enrollments, filteredLogs);
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.contact.toLowerCase().includes(q),
    );
  }, [enrollments, filteredLogs, search]);

  const activePatientsWithLogs = useMemo(
    () => new Set(filteredLogs.map((l) => l.userId)).size,
    [filteredLogs],
  );

  const bmiClass = classifyBmi(summary.bmi.average);
  const whClass = classifyWhRatio(summary.whRatio.average);
  const bpClass = classifyHealthBp(summary.systolicMmHg.average, summary.diastolicMmHg.average);
  const glucoseClass = classifyBloodGlucose(summary.bloodGlucoseMgDl.average);

  const bucketMetricPoints = (key: keyof (typeof buckets)[number]["averages"]) =>
    buckets
      .filter((b) => b.averages[key] !== null)
      .map((b) => ({
        label: b.label,
        sublabel: `${b.patientCount} patient${b.patientCount === 1 ? "" : "s"}`,
        value: b.averages[key] as number,
      }));

  const bpBucketPoints = buckets
    .filter((b) => b.averages.systolicMmHg !== null && b.averages.diastolicMmHg !== null)
    .map((b) => ({
      label: b.label,
      sublabel: `${b.patientCount} patient${b.patientCount === 1 ? "" : "s"}`,
      systolic: b.averages.systolicMmHg!,
      diastolic: b.averages.diastolicMmHg!,
    }));

  async function submitAdvice() {
    if (!adviceTarget) return;
    setSavingAdvice(true);
    try {
      const res = await fetch(
        `/api/admin/healthcare/programs/${encodeURIComponent(programId)}/enrollments/${encodeURIComponent(adviceTarget.enrollmentId)}/health-logs`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ logId: adviceTarget.logId, doctorNote: adviceDraft }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        log?: SerializedHealthLog;
      };
      if (!res.ok || !data.ok || !data.log) {
        toast.error(data.error || "Could not save doctor advice.");
        return;
      }
      setLogs((prev) => prev.map((item) => (item.id === data.log!.id ? data.log! : item)));
      setAdviceTarget(null);
      setAdviceDraft("");
      toast.success(data.message || "Advice sent to patient dashboard!");
    } catch {
      toast.error("Network error while saving advice.");
    } finally {
      setSavingAdvice(false);
    }
  }

  const primaryAverages = [
    {
      label: "Avg BMI",
      value: summary.bmi.average !== null ? summary.bmi.average.toFixed(1) : "—",
      unit: "kg/m²",
      hint: "Target 18.5–24.9",
      count: summary.bmi.count,
      badge: bmiClass,
      icon: Scale,
      accent: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      border: "border-l-emerald-600",
    },
    {
      label: "Avg WH Ratio",
      value: summary.whRatio.average !== null ? summary.whRatio.average.toFixed(2) : "—",
      unit: "waist / hip",
      hint: "Target ≤ 0.85",
      count: summary.whRatio.count,
      badge: whClass,
      icon: Ruler,
      accent: "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
      border: "border-l-sky-600",
    },
    {
      label: "Avg Blood Pressure",
      value:
        summary.systolicMmHg.average !== null && summary.diastolicMmHg.average !== null
          ? `${Math.round(summary.systolicMmHg.average)}/${Math.round(summary.diastolicMmHg.average)}`
          : "—",
      unit: "mmHg",
      hint: "Target ≤ 120/80",
      count: summary.systolicMmHg.count,
      badge: bpClass,
      icon: HeartPulse,
      accent: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300",
      border: "border-l-rose-500",
    },
    {
      label: "Avg Blood Sugar",
      value: summary.bloodGlucoseMgDl.average !== null ? `${summary.bloodGlucoseMgDl.average.toFixed(0)}` : "—",
      unit: "mg/dL",
      hint: "Fasting 70–99",
      count: summary.bloodGlucoseMgDl.count,
      badge: glucoseClass,
      icon: Droplets,
      accent: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      border: "border-l-amber-500",
    },
  ];

  const secondaryMetrics = HEALTH_METRIC_META.filter((m) =>
    ["weightKg", "hba1cPercent", "pulseBpm", "oxygenSaturation", "bodyFatPercent", "sleepHours", "waterLiters"].includes(m.key),
  );

  return (
    <div className="space-y-5">
      {/* Studio Toolbar */}
      <Card className="border-border shadow-2xs">
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 sm:items-center">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#0C2E28] text-white shadow-xs">
              <BarChart3 className="size-5" />
            </span>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-foreground">
                  Cohort Health Averages &amp; Patient Reports
                </h2>
                <Badge variant="outline">
                  {filteredLogs.length} reading{filteredLogs.length === 1 ? "" : "s"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{activePatientsWithLogs}</strong> of{" "}
                <strong className="text-foreground">{enrollments.length}</strong> enrolled patients tracking vitals in{" "}
                {programName}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by live class"
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground"
              onChange={(e) => setSelectedClassId(e.target.value)}
              value={selectedClassId}
            >
              <option value="ALL">All Classes &amp; Self-Logs</option>
              <option value="GENERAL">General Self-Logs Only</option>
              {liveSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  Class: {s.title}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1">
              <button
                className={cn(
                  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                  groupMode === "date"
                    ? "bg-[#0C2E28] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setGroupMode("date")}
                type="button"
              >
                <Calendar className="size-3.5" />
                By Date
              </button>
              <button
                className={cn(
                  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                  groupMode === "class"
                    ? "bg-[#0C2E28] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setGroupMode("class")}
                type="button"
              >
                <Video className="size-3.5" />
                By Class
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 Hero Core Vital Average Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {primaryAverages.map((item) => {
          const IconComp = item.icon;
          return (
            <Card
              className={cn("border-border/90 border-l-4 shadow-2xs", item.border)}
              key={item.label}
            >
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">{item.label}</p>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold tracking-tight tabular-nums text-foreground">
                        {item.value}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">{item.unit}</span>
                    </div>
                  </div>
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", item.accent)}>
                    <IconComp className="size-5" />
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px]">
                  <span className="text-muted-foreground">{item.hint}</span>
                  <Badge className="text-[10px]" variant={item.count > 0 ? toneBadgeVariant(item.badge.tone) : "secondary"}>
                    {item.count > 0 ? item.badge.label.split(" ")[0] : "0 logs"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Compact Secondary Track Averages Strip */}
      <Card className="border-border/90 shadow-2xs">
        <CardContent className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Additional Track Averages
            </p>
            <span className="text-[11px] text-muted-foreground">
              Updates automatically as patients log readings
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {secondaryMetrics.map((meta) => {
              const item = summary[meta.key];
              return (
                <div
                  className="flex flex-col justify-between rounded-xl border border-border/80 bg-muted/25 px-3 py-2.5"
                  key={meta.key}
                >
                  <span className="truncate text-[11px] font-semibold text-muted-foreground">
                    Avg {meta.label}
                  </span>
                  <div className="mt-1 flex items-baseline gap-1">
                    <strong className="text-lg font-extrabold tabular-nums text-foreground">
                      {item.average !== null ? item.average.toFixed(meta.decimals) : "—"}
                    </strong>
                    {meta.unit ? (
                      <span className="text-[10px] font-medium text-muted-foreground">{meta.unit}</span>
                    ) : null}
                  </div>
                  <span className="mt-0.5 text-[10px] text-muted-foreground">
                    {item.count} log{item.count === 1 ? "" : "s"}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Charts or Clean Onboarding State */}
      {filteredLogs.length === 0 ? (
        <Card className="overflow-hidden border-dashed border-emerald-300/80 bg-gradient-to-br from-emerald-50/50 via-card to-teal-50/30 shadow-2xs dark:border-emerald-900 dark:from-emerald-950/20 dark:via-card dark:to-background">
          <CardContent className="p-6 sm:p-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                <Sparkles className="size-7" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-foreground">
                Ready for Live Cohort Health Charts
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                As soon as enrolled patients record their first BMI, WH Ratio, Blood Pressure, or Blood Sugar check-in, average trend charts and per-class comparisons will appear automatically here.
              </p>
            </div>

            <div className="mx-auto mt-6 grid max-w-3xl gap-3 sm:grid-cols-3">
              {[
                {
                  step: "1",
                  title: "Patients Log Vitals",
                  desc: "BMI & WH Ratio auto-calculate in their dashboard with optional live class tag.",
                },
                {
                  step: "2",
                  title: "Live Average Charts",
                  desc: "Compare cohort averages by date or per live class to spot trends before calls.",
                },
                {
                  step: "3",
                  title: "Doctor Sends Advice",
                  desc: "Reply directly on any patient report with maintenance guidance & notifications.",
                },
              ].map((col) => (
                <div
                  className="rounded-2xl border border-border bg-card/90 p-4 text-left shadow-2xs"
                  key={col.step}
                >
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                    {col.step}
                  </span>
                  <h4 className="mt-2.5 text-xs font-bold text-foreground">{col.title}</h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{col.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <HealthTrendLineChart
              average={summary.bmi.average}
              badgeText={groupMode === "class" ? "Class Avg" : "Date Avg"}
              color="#0f766e"
              decimals={1}
              emptyText="Waiting for patient BMI logs to plot program average."
              healthyMax={24.9}
              healthyMin={18.5}
              points={bucketMetricPoints("bmi")}
              subtitle={`Average BMI ${groupMode === "class" ? "per live class" : "over time"}`}
              title="Cohort Average BMI"
              unit=""
            />
            <HealthTrendLineChart
              average={summary.whRatio.average}
              badgeText={groupMode === "class" ? "Class Avg" : "Date Avg"}
              color="#0284c7"
              decimals={2}
              emptyText="Waiting for patient WH Ratio logs to plot program average."
              healthyMax={0.85}
              healthyMin={0.65}
              points={bucketMetricPoints("whRatio")}
              subtitle={`Average Waist-to-Hip ratio ${groupMode === "class" ? "per live class" : "over time"}`}
              title="Cohort Average WH Ratio"
              unit=""
            />
            <BloodPressureTrendChart
              avgDiastolic={summary.diastolicMmHg.average}
              avgSystolic={summary.systolicMmHg.average}
              emptyText="Waiting for patient BP logs to plot cohort average."
              points={bpBucketPoints}
              subtitle={`Cohort avg Systolic / Diastolic ${groupMode === "class" ? "per class" : "over time"}`}
              title="Cohort Average Blood Pressure"
            />
            <HealthTrendLineChart
              average={summary.bloodGlucoseMgDl.average}
              badgeText={groupMode === "class" ? "Class Avg" : "Date Avg"}
              color="#d97706"
              decimals={0}
              emptyText="Waiting for patient blood sugar logs to plot program average."
              healthyMax={125}
              healthyMin={70}
              points={bucketMetricPoints("bloodGlucoseMgDl")}
              subtitle={`Average Blood Sugar ${groupMode === "class" ? "per live class" : "over time"}`}
              title="Cohort Average Blood Sugar"
              unit="mg/dL"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <HealthAverageBarChart
              color="#0f766e"
              decimals={1}
              items={buckets
                .filter((b) => b.averages.weightKg !== null)
                .slice(-6)
                .map((b) => ({
                  label: b.label,
                  value: b.averages.weightKg!,
                  meta: `${b.patientCount} pts`,
                }))}
              subtitle="Quick side-by-side comparison across classes/dates"
              title="Average Weight Comparison"
              unit="kg"
            />
            <HealthAverageBarChart
              color="#9333ea"
              decimals={1}
              items={buckets
                .filter((b) => b.averages.hba1cPercent !== null || b.averages.sleepHours !== null)
                .slice(-6)
                .map((b) => ({
                  label: b.label,
                  value: b.averages.hba1cPercent ?? b.averages.sleepHours ?? 0,
                  meta: b.averages.hba1cPercent !== null ? "HbA1c %" : "Sleep hrs",
                }))}
              subtitle="HbA1c % (or Avg Sleep hrs when HbA1c not logged)"
              title="Average Metabolic / Lifestyle Score"
              unit=""
            />
          </div>
        </>
      )}

      {/* Quick Inline Doctor Advice Box */}
      {adviceTarget ? (
        <Card className="border-emerald-400 bg-emerald-50/50 shadow-md dark:border-emerald-700 dark:bg-emerald-950/30">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Stethoscope className="size-4 text-emerald-700" />
              Send Maintenance Advice to {adviceTarget.patientName}
            </CardTitle>
            <CardDescription className="text-xs">
              This note will appear immediately on the patient&apos;s program dashboard under their latest health report.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea
              className="w-full rounded-xl border border-emerald-300 bg-background p-3 text-sm"
              onChange={(e) => setAdviceDraft(e.target.value)}
              placeholder="Write clear steps to maintain or improve BMI, WH ratio, BP, and Blood Sugar…"
              rows={3}
              value={adviceDraft}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                className="ui-button ui-button-secondary h-9 cursor-pointer px-4 text-xs"
                onClick={() => setAdviceTarget(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="ui-button ui-button-primary h-9 cursor-pointer px-5 text-xs"
                disabled={savingAdvice}
                onClick={() => void submitAdvice()}
                type="button"
              >
                {savingAdvice ? "Sending…" : "Save & Notify Patient"}
              </button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Every Patient's Report Table */}
      <Card className="overflow-hidden border-border shadow-2xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-emerald-700" />
              Every Patient&apos;s Health Report
            </CardTitle>
            <CardDescription className="text-xs">
              Review latest &amp; average values for every enrolled patient and jump straight into their charts.
            </CardDescription>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              className="h-9 w-full rounded-xl border border-input bg-background pl-8 pr-3 text-xs"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient name or phone…"
              type="search"
              value={search}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {patientRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Users className="size-6" />
              </span>
              <p className="mt-3 text-sm font-semibold text-foreground">
                {enrollments.length === 0 ? "No patients enrolled yet" : "No patients match your search"}
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {enrollments.length === 0
                  ? "Enroll members from the Subscribers tab to track their health metrics and share doctor advice."
                  : "Try clearing the search box or switching the class filter."}
              </p>
            </div>
          ) : (
            <Table className="rounded-none border-0">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Patient</TableHead>
                  <TableHead>BMI (Latest / Avg)</TableHead>
                  <TableHead>WH Ratio</TableHead>
                  <TableHead>BP (Latest / Avg)</TableHead>
                  <TableHead>Sugar (Latest / Avg)</TableHead>
                  <TableHead>Weight Δ</TableHead>
                  <TableHead>Trend</TableHead>
                  <TableHead className="text-right">Report</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patientRows.map((p) => (
                  <TableRow key={p.enrollmentId}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                          {getInitials(p.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-foreground">{p.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {p.logCount} log{p.logCount === 1 ? "" : "s"}
                            {p.lastRecordedAt ? ` · ${new Date(p.lastRecordedAt).toLocaleDateString()}` : ""}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      <span className="font-bold text-foreground">{p.latestBmi !== null ? p.latestBmi.toFixed(1) : "—"}</span>
                      <span className="text-muted-foreground">{p.avgBmi !== null ? ` / ${p.avgBmi.toFixed(1)}` : ""}</span>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      <span className="font-bold text-foreground">{p.latestWhRatio !== null ? p.latestWhRatio.toFixed(2) : "—"}</span>
                      <span className="text-muted-foreground">{p.avgWhRatio !== null ? ` / ${p.avgWhRatio.toFixed(2)}` : ""}</span>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      <span className="font-bold text-foreground">
                        {p.latestSystolic !== null && p.latestDiastolic !== null
                          ? `${Math.round(p.latestSystolic)}/${Math.round(p.latestDiastolic)}`
                          : "—"}
                      </span>
                      {p.avgSystolic !== null && p.avgDiastolic !== null ? (
                        <p className="text-[10.5px] text-muted-foreground">
                          Avg {Math.round(p.avgSystolic)}/{Math.round(p.avgDiastolic)}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      <span className="font-bold text-foreground">
                        {p.latestGlucose !== null ? `${p.latestGlucose.toFixed(0)} mg/dL` : "—"}
                      </span>
                      {p.avgGlucose !== null ? (
                        <p className="text-[10.5px] text-muted-foreground">Avg {p.avgGlucose.toFixed(0)}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {p.deltaWeightKg !== null ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-0.5 font-bold",
                            p.deltaWeightKg < 0 ? "text-emerald-700" : p.deltaWeightKg > 0 ? "text-rose-600" : "text-muted-foreground",
                          )}
                        >
                          {p.deltaWeightKg < 0 ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />}
                          {p.deltaWeightKg > 0 ? `+${p.deltaWeightKg}` : p.deltaWeightKg} kg
                        </span>
                      ) : p.latestWeightKg !== null ? (
                        <span>{p.latestWeightKg.toFixed(1)} kg</span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.overallTrend === "IMPROVING"
                            ? "success"
                            : p.overallTrend === "WATCH"
                              ? "warning"
                              : p.overallTrend === "STABLE"
                                ? "info"
                                : "secondary"
                        }
                      >
                        {p.overallTrend === "NO_DATA" ? (
                          <>
                            <Activity className="mr-1 size-3" />
                            No logs
                          </>
                        ) : (
                          p.overallTrend
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canManage && p.latestLogId ? (
                          <button
                            className="ui-button ui-button-secondary h-8 cursor-pointer px-2.5 text-[11px]"
                            onClick={() => {
                              setAdviceTarget({
                                enrollmentId: p.enrollmentId,
                                logId: p.latestLogId!,
                                patientName: p.name,
                                currentNote: p.latestDoctorNote ?? "",
                              });
                              setAdviceDraft(p.latestDoctorNote ?? "");
                            }}
                            type="button"
                          >
                            Advice
                          </button>
                        ) : null}
                        <Link
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#0C2E28] px-3 text-[11px] font-bold text-white hover:bg-[#09241F]"
                          href={`/admin/healthcare/programs/${programId}/participants/${p.enrollmentId}#health-tracker`}
                        >
                          Open
                          <ExternalLink className="size-3" />
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
