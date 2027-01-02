"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Droplets,
  HeartPulse,
  MessageSquareText,
  Plus,
  Ruler,
  Scale,
  Stethoscope,
  Trash2,
  TrendingDown,
  TrendingUp,
  Video,
} from "lucide-react";
import {
  BloodPressureTrendChart,
  HealthTrendLineChart,
} from "@/components/programs/health-track-charts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  HEALTH_METRIC_META,
  calculateBmi,
  calculateWhRatio,
  classifyBloodGlucose,
  classifyBmi,
  classifyHba1c,
  classifyHealthBp,
  classifyWhRatio,
  summarizeHealthLogs,
  type GlucoseContextValue,
  type HealthTone,
  type SerializedHealthLog,
} from "@/lib/programs/health-tracking";
import { toast } from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

type LiveSessionOption = {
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

function defaultDateTimeInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(iso));
}

function fullDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

const INPUT_CLASS =
  "h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

export function PatientHealthTracker({
  mode,
  programId,
  enrollmentId,
  initialLogs,
  liveSessions,
  patientName,
  canEdit = true,
  isBn = false,
}: {
  mode: "patient" | "doctor";
  programId: string;
  enrollmentId: string;
  initialLogs: SerializedHealthLog[];
  liveSessions: LiveSessionOption[];
  patientName?: string;
  canEdit?: boolean;
  isBn?: boolean;
}) {
  const [logs, setLogs] = useState<SerializedHealthLog[]>(initialLogs);
  const [showForm, setShowForm] = useState(initialLogs.length === 0 && canEdit);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showAllCharts, setShowAllCharts] = useState(false);

  // Doctor inline note editor
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [doctorNoteDraft, setDoctorNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Form fields
  const [recordedAt, setRecordedAt] = useState(defaultDateTimeInput);
  const [liveSessionId, setLiveSessionId] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [hipCm, setHipCm] = useState("");
  const [bodyFatPercent, setBodyFatPercent] = useState("");
  const [systolicMmHg, setSystolicMmHg] = useState("");
  const [diastolicMmHg, setDiastolicMmHg] = useState("");
  const [bloodGlucoseMgDl, setBloodGlucoseMgDl] = useState("");
  const [glucoseContext, setGlucoseContext] = useState<GlucoseContextValue>("FASTING");
  const [hba1cPercent, setHba1cPercent] = useState("");
  const [pulseBpm, setPulseBpm] = useState("");
  const [oxygenSaturation, setOxygenSaturation] = useState("");
  const [sleepHours, setSleepHours] = useState("");
  const [waterLiters, setWaterLiters] = useState("");
  const [patientNote, setPatientNote] = useState("");
  const [doctorNote, setDoctorNote] = useState("");

  const apiBase =
    mode === "doctor"
      ? `/api/admin/healthcare/programs/${encodeURIComponent(programId)}/enrollments/${encodeURIComponent(enrollmentId)}/health-logs`
      : `/api/dashboard/healthcare/programs/enrollments/${encodeURIComponent(enrollmentId)}/health-logs`;

  const previewBmi = useMemo(
    () => calculateBmi(Number(weightKg) || null, Number(heightCm) || null),
    [heightCm, weightKg],
  );
  const previewWhRatio = useMemo(
    () => calculateWhRatio(Number(waistCm) || null, Number(hipCm) || null),
    [waistCm, hipCm],
  );
  const previewBmiClass = classifyBmi(previewBmi);
  const previewWhClass = classifyWhRatio(previewWhRatio);
  const previewBpClass = classifyHealthBp(
    systolicMmHg ? Number(systolicMmHg) : null,
    diastolicMmHg ? Number(diastolicMmHg) : null,
  );
  const previewGlucoseClass = classifyBloodGlucose(
    bloodGlucoseMgDl ? Number(bloodGlucoseMgDl) : null,
    glucoseContext,
  );

  const summary = useMemo(() => summarizeHealthLogs(logs), [logs]);
  const orderedLogs = useMemo(
    () => [...logs].sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()),
    [logs],
  );

  function resetForm() {
    setWeightKg("");
    setWaistCm("");
    setHipCm("");
    setBodyFatPercent("");
    setSystolicMmHg("");
    setDiastolicMmHg("");
    setBloodGlucoseMgDl("");
    setHba1cPercent("");
    setPulseBpm("");
    setOxygenSaturation("");
    setSleepHours("");
    setWaterLiters("");
    setPatientNote("");
    setDoctorNote("");
    setRecordedAt(defaultDateTimeInput());
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordedAt: new Date(recordedAt).toISOString(),
          liveSessionId: liveSessionId || null,
          heightCm,
          weightKg,
          waistCm,
          hipCm,
          bodyFatPercent,
          systolicMmHg,
          diastolicMmHg,
          bloodGlucoseMgDl,
          glucoseContext,
          hba1cPercent,
          pulseBpm,
          oxygenSaturation,
          sleepHours,
          waterLiters,
          patientNote,
          ...(mode === "doctor" ? { doctorNote } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        log?: SerializedHealthLog;
      };
      if (!res.ok || !data.ok || !data.log) {
        toast.error(data.error || "Could not save health reading.");
        return;
      }
      setLogs((prev) => [data.log!, ...prev]);
      resetForm();
      setShowForm(false);
      toast.success(data.message || "Health check saved!");
    } catch {
      toast.error("Network error while saving health reading.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDoctorNote(logId: string) {
    setSavingNote(true);
    try {
      const res = await fetch(apiBase, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId, doctorNote: doctorNoteDraft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        log?: SerializedHealthLog;
      };
      if (!res.ok || !data.ok || !data.log) {
        toast.error(data.error || "Could not save doctor guidance.");
        return;
      }
      setLogs((prev) => prev.map((item) => (item.id === logId ? data.log! : item)));
      setEditingNoteId(null);
      setDoctorNoteDraft("");
      toast.success(data.message || "Doctor advice saved!");
    } catch {
      toast.error("Network error while saving doctor advice.");
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDelete(logId: string) {
    setDeletingId(logId);
    try {
      const res = await fetch(`${apiBase}?logId=${encodeURIComponent(logId)}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Could not delete entry.");
        return;
      }
      setLogs((prev) => prev.filter((item) => item.id !== logId));
      toast.success(data.message || "Entry deleted.");
    } catch {
      toast.error("Network error while deleting entry.");
    } finally {
      setDeletingId(null);
    }
  }

  const bmiClass = classifyBmi(summary.bmi.latest);
  const whClass = classifyWhRatio(summary.whRatio.latest);
  const bpClass = classifyHealthBp(summary.systolicMmHg.latest, summary.diastolicMmHg.latest);
  const glucoseClass = classifyBloodGlucose(summary.bloodGlucoseMgDl.latest);
  const hba1cClass = classifyHba1c(summary.hba1cPercent.latest);

  const bpPoints = orderedLogs
    .filter((l) => l.systolicMmHg !== null && l.diastolicMmHg !== null)
    .map((l) => ({
      label: shortDate(l.recordedAt),
      sublabel: l.liveSessionTitle ?? undefined,
      systolic: l.systolicMmHg!,
      diastolic: l.diastolicMmHg!,
    }));

  const makePoints = (key: keyof SerializedHealthLog) =>
    orderedLogs
      .filter((l) => typeof l[key] === "number")
      .map((l) => ({
        label: shortDate(l.recordedAt),
        sublabel: l.liveSessionTitle ?? undefined,
        value: l[key] as number,
      }));

  const extraMetrics = HEALTH_METRIC_META.filter((m) =>
    ["hba1cPercent", "pulseBpm", "oxygenSaturation", "bodyFatPercent", "sleepHours", "waterLiters"].includes(m.key),
  );

  return (
    <section className="space-y-5" id="health-tracker">
      {/* Header Bar */}
      <Card className="overflow-hidden border-emerald-200/80 shadow-2xs dark:border-emerald-900/70">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/70 via-card to-teal-50/40 pb-4 dark:from-emerald-950/30 dark:via-card dark:to-background">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <HeartPulse className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base sm:text-lg">
                  {mode === "doctor"
                    ? `${patientName ?? "Patient"} — Health Track & Reports`
                    : isBn
                      ? "আমার স্বাস্থ্য ট্র্যাকার ও উন্নতি"
                      : "My Health Tracker & Improvement"}
                </CardTitle>
                <Badge variant="outline">{logs.length} readings</Badge>
              </div>
              <CardDescription className="text-xs">
                {mode === "doctor"
                  ? "Review BMI, WH Ratio, BP, Blood Sugar & lifestyle trends per class. Add maintenance advice directly on any report."
                  : isBn
                    ? "প্রতিটি ক্লাসে BMI, কোমর-নিতম্ব অনুপাত (WH Ratio), রক্তচাপ, ব্লাড সুগারসহ সব রিপোর্ট রেকর্ড করুন এবং ডাক্তারের পরামর্শ দেখুন।"
                    : "Track BMI, WH Ratio, Blood Pressure, Blood Sugar & more per live class and see your improvement over time."}
              </CardDescription>
            </div>
          </div>

          {canEdit ? (
            <button
              className="ui-button ui-button-primary inline-flex h-10 cursor-pointer items-center gap-1.5 px-4 text-xs"
              onClick={() => setShowForm((v) => !v)}
              type="button"
            >
              <Plus className="size-4" />
              {showForm
                ? isBn
                  ? "ফর্ম বন্ধ করুন"
                  : "Hide Form"
                : mode === "doctor"
                  ? "Add Clinical Reading"
                  : isBn
                    ? "নতুন স্বাস্থ্য রিপোর্ট দিন"
                    : "Log Health Check"}
            </button>
          ) : null}
        </CardHeader>

        {/* Log Form */}
        {canEdit && showForm ? (
          <CardContent className="border-t border-border bg-emerald-50/20 p-5 dark:bg-emerald-950/10">
            <form className="space-y-4" onSubmit={handleSave}>
              {/* Top live auto-calculated preview */}
              <div className="grid gap-2.5 rounded-2xl border border-emerald-200/80 bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-4 dark:border-emerald-900/60">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Auto BMI</p>
                    <p className="text-base font-extrabold tabular-nums text-foreground">
                      {previewBmi !== null ? previewBmi.toFixed(1) : "—"}
                    </p>
                  </div>
                  <Badge className="text-[10px]" variant={toneBadgeVariant(previewBmiClass.tone)}>
                    {previewBmi !== null ? previewBmiClass.label.split(" ")[0] : "H+W"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Auto WH Ratio</p>
                    <p className="text-base font-extrabold tabular-nums text-foreground">
                      {previewWhRatio !== null ? previewWhRatio.toFixed(2) : "—"}
                    </p>
                  </div>
                  <Badge className="text-[10px]" variant={toneBadgeVariant(previewWhClass.tone)}>
                    {previewWhRatio !== null ? previewWhClass.label.split(" ")[0] : "W/H"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">BP Status</p>
                    <p className="text-base font-extrabold tabular-nums text-foreground">
                      {systolicMmHg && diastolicMmHg ? `${systolicMmHg}/${diastolicMmHg}` : "—"}
                    </p>
                  </div>
                  <Badge className="text-[10px]" variant={toneBadgeVariant(previewBpClass.tone)}>
                    {systolicMmHg && diastolicMmHg ? previewBpClass.label.split(" ")[0] : "mmHg"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Blood Sugar</p>
                    <p className="text-base font-extrabold tabular-nums text-foreground">
                      {bloodGlucoseMgDl ? `${bloodGlucoseMgDl}` : "—"}
                    </p>
                  </div>
                  <Badge className="text-[10px]" variant={toneBadgeVariant(previewGlucoseClass.tone)}>
                    {bloodGlucoseMgDl ? previewGlucoseClass.label.split(" ")[0] : glucoseContext}
                  </Badge>
                </div>
              </div>

              {/* Meta Row: Date & Live Class */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>{isBn ? "তারিখ ও সময়" : "Date & Time"}</span>
                  <input
                    className={INPUT_CLASS}
                    onChange={(e) => setRecordedAt(e.target.value)}
                    required
                    type="datetime-local"
                    value={recordedAt}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Video className="size-3.5 text-emerald-700" />
                    {isBn ? "কোন ক্লাসের সাথে যুক্ত করবেন? (ঐচ্ছিক)" : "Link to Live Class / Session (optional)"}
                  </span>
                  <select
                    className={INPUT_CLASS}
                    onChange={(e) => setLiveSessionId(e.target.value)}
                    value={liveSessionId}
                  >
                    <option value="">General Check-in (no specific class)</option>
                    {liveSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({shortDate(s.scheduledAt)})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Body Composition (BMI & WH Ratio) */}
              <div className="space-y-2.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  <Scale className="size-3.5" />
                  Body Measurements (BMI &amp; WH Ratio)
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Height (cm)</span>
                    <input className={INPUT_CLASS} max={260} min={50} onChange={(e) => setHeightCm(e.target.value)} placeholder="e.g. 168" step="0.1" type="number" value={heightCm} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Weight (kg)</span>
                    <input className={INPUT_CLASS} max={400} min={10} onChange={(e) => setWeightKg(e.target.value)} placeholder="e.g. 72.5" step="0.1" type="number" value={weightKg} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Waist (cm)</span>
                    <input className={INPUT_CLASS} max={250} min={30} onChange={(e) => setWaistCm(e.target.value)} placeholder="e.g. 88" step="0.1" type="number" value={waistCm} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Hip (cm)</span>
                    <input className={INPUT_CLASS} max={250} min={40} onChange={(e) => setHipCm(e.target.value)} placeholder="e.g. 98" step="0.1" type="number" value={hipCm} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Body Fat (%)</span>
                    <input className={INPUT_CLASS} max={75} min={2} onChange={(e) => setBodyFatPercent(e.target.value)} placeholder="e.g. 24" step="0.1" type="number" value={bodyFatPercent} />
                  </label>
                </div>
              </div>

              {/* Blood Pressure & Blood Sugar */}
              <div className="space-y-2.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  <Droplets className="size-3.5" />
                  Blood Pressure, Blood Sugar &amp; Vitals
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Systolic BP (top mmHg)</span>
                    <input className={INPUT_CLASS} max={300} min={50} onChange={(e) => setSystolicMmHg(e.target.value)} placeholder="e.g. 120" type="number" value={systolicMmHg} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Diastolic BP (bottom mmHg)</span>
                    <input className={INPUT_CLASS} max={200} min={30} onChange={(e) => setDiastolicMmHg(e.target.value)} placeholder="e.g. 80" type="number" value={diastolicMmHg} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Blood Sugar (mg/dL)</span>
                    <input className={INPUT_CLASS} max={1000} min={20} onChange={(e) => setBloodGlucoseMgDl(e.target.value)} placeholder="e.g. 95" step="0.1" type="number" value={bloodGlucoseMgDl} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Test Timing</span>
                    <select className={INPUT_CLASS} onChange={(e) => setGlucoseContext(e.target.value as GlucoseContextValue)} value={glucoseContext}>
                      <option value="FASTING">Fasting</option>
                      <option value="POST_MEAL">After Meal (2h)</option>
                      <option value="RANDOM">Random</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>HbA1c (%)</span>
                    <input className={INPUT_CLASS} max={20} min={3} onChange={(e) => setHba1cPercent(e.target.value)} placeholder="e.g. 5.8" step="0.1" type="number" value={hba1cPercent} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Pulse (bpm)</span>
                    <input className={INPUT_CLASS} max={240} min={30} onChange={(e) => setPulseBpm(e.target.value)} placeholder="e.g. 72" type="number" value={pulseBpm} />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>SpO₂ (%)</span>
                    <input className={INPUT_CLASS} max={100} min={50} onChange={(e) => setOxygenSaturation(e.target.value)} placeholder="e.g. 98" type="number" value={oxygenSaturation} />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-xs font-semibold text-foreground">
                      <span>Sleep (hrs)</span>
                      <input className={INPUT_CLASS} max={24} min={0} onChange={(e) => setSleepHours(e.target.value)} placeholder="7.5" step="0.5" type="number" value={sleepHours} />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-foreground">
                      <span>Water (L)</span>
                      <input className={INPUT_CLASS} max={20} min={0} onChange={(e) => setWaterLiters(e.target.value)} placeholder="2.5" step="0.1" type="number" value={waterLiters} />
                    </label>
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div className={cn("grid gap-3", mode === "doctor" ? "sm:grid-cols-2" : "")}>
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>{mode === "doctor" ? "Patient Symptoms / Notes" : isBn ? "আপনার নোট / কীভাবে বোধ করছেন" : "How are you feeling? (optional note)"}</span>
                  <textarea
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                    onChange={(e) => setPatientNote(e.target.value)}
                    placeholder="Energy level, diet changes, symptoms or questions for the doctor…"
                    rows={2}
                    value={patientNote}
                  />
                </label>
                {mode === "doctor" ? (
                  <label className="space-y-1 text-xs font-semibold text-foreground">
                    <span>Doctor Maintenance Advice (visible to patient)</span>
                    <textarea
                      className="w-full rounded-xl border border-emerald-300 bg-background px-3 py-2 text-sm"
                      onChange={(e) => setDoctorNote(e.target.value)}
                      placeholder="Explain how to maintain or improve BMI, WH ratio, BP, and sugar…"
                      rows={2}
                      value={doctorNote}
                    />
                  </label>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  className="ui-button ui-button-secondary h-9 cursor-pointer px-4 text-xs"
                  onClick={() => setShowForm(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="ui-button ui-button-primary h-9 cursor-pointer px-5 text-xs"
                  disabled={saving}
                  type="submit"
                >
                  {saving ? "Saving…" : "Save Health Check"}
                </button>
              </div>
            </form>
          </CardContent>
        ) : null}
      </Card>

      {/* Core Metric Summary KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: "BMI",
            latest: summary.bmi.latest !== null ? summary.bmi.latest.toFixed(1) : "—",
            avg: summary.bmi.average !== null ? `Avg ${summary.bmi.average.toFixed(1)}` : "No data",
            delta: summary.bmi.delta,
            status: summary.bmi.status,
            badge: bmiClass,
            icon: Scale,
          },
          {
            label: "WH Ratio",
            latest: summary.whRatio.latest !== null ? summary.whRatio.latest.toFixed(2) : "—",
            avg: summary.whRatio.average !== null ? `Avg ${summary.whRatio.average.toFixed(2)}` : "No data",
            delta: summary.whRatio.delta,
            status: summary.whRatio.status,
            badge: whClass,
            icon: Ruler,
          },
          {
            label: "Blood Pressure",
            latest:
              summary.systolicMmHg.latest !== null && summary.diastolicMmHg.latest !== null
                ? `${Math.round(summary.systolicMmHg.latest)}/${Math.round(summary.diastolicMmHg.latest)}`
                : "—",
            avg:
              summary.systolicMmHg.average !== null && summary.diastolicMmHg.average !== null
                ? `Avg ${Math.round(summary.systolicMmHg.average)}/${Math.round(summary.diastolicMmHg.average)}`
                : "No data",
            delta: summary.systolicMmHg.delta,
            status: summary.systolicMmHg.status,
            badge: bpClass,
            icon: HeartPulse,
          },
          {
            label: "Blood Sugar",
            latest: summary.bloodGlucoseMgDl.latest !== null ? `${summary.bloodGlucoseMgDl.latest.toFixed(0)} mg/dL` : "—",
            avg: summary.bloodGlucoseMgDl.average !== null ? `Avg ${summary.bloodGlucoseMgDl.average.toFixed(0)}` : "No data",
            delta: summary.bloodGlucoseMgDl.delta,
            status: summary.bloodGlucoseMgDl.status,
            badge: glucoseClass,
            icon: Droplets,
          },
          {
            label: "Weight",
            latest: summary.weightKg.latest !== null ? `${summary.weightKg.latest.toFixed(1)} kg` : "—",
            avg: summary.weightKg.average !== null ? `Avg ${summary.weightKg.average.toFixed(1)} kg` : "No data",
            delta: summary.weightKg.delta,
            status: summary.weightKg.status,
            badge: hba1cClass.label !== "Not logged"
              ? { label: `HbA1c ${summary.hba1cPercent.latest}%`, tone: hba1cClass.tone }
              : { label: `${summary.weightKg.count} logs`, tone: "neutral" as HealthTone },
            icon: Activity,
          },
        ].map((card) => {
          const IconComp = card.icon;
          return (
            <Card className="border-border/90 shadow-2xs" key={card.label}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">{card.label}</span>
                  <IconComp className="size-4 text-emerald-700" />
                </div>
                <p className="text-xl font-extrabold tracking-tight tabular-nums text-foreground">
                  {card.latest}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <span className="text-muted-foreground tabular-nums">{card.avg}</span>
                  {card.delta !== null ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 font-bold tabular-nums",
                        card.status === "IMPROVING"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : card.status === "WORSENING"
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground",
                      )}
                    >
                      {card.delta < 0 ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />}
                      {card.delta > 0 ? `+${card.delta}` : card.delta}
                    </span>
                  ) : null}
                </div>
                <Badge className="max-w-full truncate text-[10px]" variant={toneBadgeVariant(card.badge.tone)}>
                  {card.badge.label}
                </Badge>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Interactive Trend Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <HealthTrendLineChart
          average={summary.bmi.average}
          badgeText={bmiClass.label}
          badgeVariant={toneBadgeVariant(bmiClass.tone)}
          color="#0f766e"
          decimals={1}
          healthyMax={24.9}
          healthyMin={18.5}
          points={makePoints("bmi")}
          subtitle="Healthy band: 18.5 – 24.9"
          title="BMI Improvement Trend"
          unit=""
        />
        <HealthTrendLineChart
          average={summary.whRatio.average}
          badgeText={whClass.label}
          badgeVariant={toneBadgeVariant(whClass.tone)}
          color="#0284c7"
          decimals={2}
          healthyMax={0.85}
          healthyMin={0.65}
          points={makePoints("whRatio")}
          subtitle="Waist ÷ Hip · Healthy target ≤ 0.85"
          title="WH Ratio (Waist-to-Hip)"
          unit=""
        />
        <BloodPressureTrendChart
          avgDiastolic={summary.diastolicMmHg.average}
          avgSystolic={summary.systolicMmHg.average}
          points={bpPoints}
        />
        <HealthTrendLineChart
          average={summary.bloodGlucoseMgDl.average}
          badgeText={glucoseClass.label}
          badgeVariant={toneBadgeVariant(glucoseClass.tone)}
          color="#d97706"
          decimals={0}
          healthyMax={125}
          healthyMin={70}
          points={makePoints("bloodGlucoseMgDl")}
          subtitle="Fasting target 70–99 mg/dL"
          title="Blood Sugar Trend"
          unit="mg/dL"
        />
      </div>

      {/* Weight + More Metrics Toggle */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Additional Health Tracks (Weight, HbA1c, Pulse, SpO₂, Body Fat, Sleep &amp; Water)
        </p>
        <button
          className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline"
          onClick={() => setShowAllCharts((v) => !v)}
          type="button"
        >
          {showAllCharts ? "Show fewer charts" : "Show all charts"}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <HealthTrendLineChart
          average={summary.weightKg.average}
          color="#059669"
          decimals={1}
          points={makePoints("weightKg")}
          subtitle="Longitudinal body weight"
          title="Weight"
          unit="kg"
        />
        {(showAllCharts ? extraMetrics : extraMetrics.filter((m) => summary[m.key].count > 0).slice(0, 2)).map((meta) => (
          <HealthTrendLineChart
            average={summary[meta.key].average}
            color={meta.color}
            decimals={meta.decimals}
            key={meta.key}
            points={makePoints(meta.key)}
            subtitle={`Target: ${meta.healthyHint}`}
            title={isBn ? meta.labelBn : meta.label}
            unit={meta.unit}
          />
        ))}
      </div>

      {/* Detailed Logs History Table */}
      <Card className="overflow-hidden border-border shadow-2xs">
        <CardHeader className="border-b border-border bg-muted/20 pb-3">
          <CardTitle className="text-base">
            {isBn ? "সব স্বাস্থ্য রিপোর্ট ও ডাক্তারের পরামর্শ" : "Health Log History & Doctor Advice"}
          </CardTitle>
          <CardDescription className="text-xs">
            {mode === "doctor"
              ? "Click Add / Edit Advice on any entry to share maintenance guidance directly on the patient's dashboard."
              : "Every reading you log is reviewed by your doctor during live classes."}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {logs.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              No health readings logged yet. Click <strong>Log Health Check</strong> above to record your first BMI, WH Ratio, BP, and Blood Sugar report.
            </div>
          ) : (
            <Table className="rounded-none border-0">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Date &amp; Class</TableHead>
                  <TableHead>BMI / Weight</TableHead>
                  <TableHead>WH Ratio</TableHead>
                  <TableHead>BP</TableHead>
                  <TableHead>Sugar / HbA1c</TableHead>
                  <TableHead>Notes &amp; Doctor Advice</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      <p className="text-xs font-bold text-foreground">{fullDateTime(row.recordedAt)}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <Badge className="text-[9.5px]" variant={row.source === "CLINICAL" ? "info" : "secondary"}>
                          {row.source === "CLINICAL" ? "Clinical" : "Self-Log"}
                        </Badge>
                        {row.liveSessionTitle ? (
                          <Badge className="text-[9.5px]" variant="outline">
                            {row.liveSessionTitle}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      <p className="font-semibold tabular-nums text-foreground">
                        {row.bmi !== null ? `BMI ${row.bmi.toFixed(1)}` : "—"}
                      </p>
                      <p className="text-muted-foreground tabular-nums">
                        {row.weightKg !== null ? `${row.weightKg.toFixed(1)} kg` : ""}
                        {row.heightCm !== null ? ` · ${row.heightCm} cm` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      <p className="font-semibold tabular-nums text-foreground">
                        {row.whRatio !== null ? row.whRatio.toFixed(2) : "—"}
                      </p>
                      <p className="text-muted-foreground tabular-nums">
                        {row.waistCm !== null && row.hipCm !== null ? `${row.waistCm}/${row.hipCm} cm` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">
                      {row.systolicMmHg !== null && row.diastolicMmHg !== null ? (
                        <strong className="text-foreground">
                          {row.systolicMmHg}/{row.diastolicMmHg}
                        </strong>
                      ) : (
                        "—"
                      )}
                      {row.pulseBpm !== null ? (
                        <p className="text-muted-foreground">{row.pulseBpm} bpm</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">
                      <p className="font-semibold text-foreground">
                        {row.bloodGlucoseMgDl !== null ? `${row.bloodGlucoseMgDl} mg/dL` : "—"}
                      </p>
                      <p className="text-muted-foreground">
                        {row.glucoseContext ? row.glucoseContext.replace("_", " ") : ""}
                        {row.hba1cPercent !== null ? ` · HbA1c ${row.hba1cPercent}%` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="min-w-[220px] max-w-[340px] space-y-1.5 text-xs">
                      {row.patientNote ? (
                        <p className="text-muted-foreground">
                          <MessageSquareText className="mr-1 inline size-3" />
                          {row.patientNote}
                        </p>
                      ) : null}
                      {row.doctorNote ? (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                          <p className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                            <Stethoscope className="size-3" />
                            Doctor Advice
                          </p>
                          <p>{row.doctorNote}</p>
                        </div>
                      ) : null}

                      {mode === "doctor" && canEdit && editingNoteId === row.id ? (
                        <div className="space-y-1.5 pt-1">
                          <textarea
                            className="w-full rounded-lg border border-emerald-400 bg-background p-2 text-xs"
                            onChange={(e) => setDoctorNoteDraft(e.target.value)}
                            placeholder="Write advice on how to maintain or improve these values…"
                            rows={2}
                            value={doctorNoteDraft}
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              className="ui-button ui-button-primary h-7 cursor-pointer px-3 text-[11px]"
                              disabled={savingNote}
                              onClick={() => void handleSaveDoctorNote(row.id)}
                              type="button"
                            >
                              {savingNote ? "Saving…" : "Save Advice"}
                            </button>
                            <button
                              className="ui-button ui-button-secondary h-7 cursor-pointer px-2.5 text-[11px]"
                              onClick={() => setEditingNoteId(null)}
                              type="button"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {mode === "doctor" && canEdit ? (
                          <button
                            className="ui-button ui-button-secondary h-8 cursor-pointer px-2.5 text-[11px]"
                            onClick={() => {
                              setEditingNoteId(row.id);
                              setDoctorNoteDraft(row.doctorNote ?? "");
                            }}
                            type="button"
                          >
                            {row.doctorNote ? "Edit Advice" : "Add Advice"}
                          </button>
                        ) : null}
                        {canEdit && (mode === "doctor" || row.source === "MEMBER_SELF") ? (
                          <button
                            aria-label="Delete health log"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border text-rose-600 hover:bg-rose-50"
                            disabled={deletingId === row.id}
                            onClick={() => void handleDelete(row.id)}
                            type="button"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
