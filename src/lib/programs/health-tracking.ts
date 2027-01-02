import { classifyBloodPressure } from "@/lib/clinical/vitals-classification";

export type HealthTone = "neutral" | "health" | "warning" | "danger";

export type GlucoseContextValue = "FASTING" | "POST_MEAL" | "RANDOM";

export type HealthMetricKey =
  | "bmi"
  | "whRatio"
  | "weightKg"
  | "systolicMmHg"
  | "diastolicMmHg"
  | "bloodGlucoseMgDl"
  | "hba1cPercent"
  | "pulseBpm"
  | "oxygenSaturation"
  | "bodyFatPercent"
  | "sleepHours"
  | "waterLiters";

export type SerializedHealthLog = {
  id: string;
  programId: string;
  enrollmentId: string;
  userId: string;
  userName?: string;
  userContact?: string | null;
  liveSessionId: string | null;
  liveSessionTitle: string | null;
  recordedByName: string | null;
  source: "CLINICAL" | "MEMBER_SELF";
  recordedAt: string;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  waistCm: number | null;
  hipCm: number | null;
  whRatio: number | null;
  bodyFatPercent: number | null;
  systolicMmHg: number | null;
  diastolicMmHg: number | null;
  pulseBpm: number | null;
  oxygenSaturation: number | null;
  bloodGlucoseMgDl: number | null;
  glucoseContext: GlucoseContextValue | null;
  hba1cPercent: number | null;
  sleepHours: number | null;
  waterLiters: number | null;
  patientNote: string | null;
  doctorNote: string | null;
};

export type ParsedHealthLogPayload = {
  recordedAt: Date;
  liveSessionId: string | null;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  waistCm: number | null;
  hipCm: number | null;
  whRatio: number | null;
  bodyFatPercent: number | null;
  systolicMmHg: number | null;
  diastolicMmHg: number | null;
  pulseBpm: number | null;
  oxygenSaturation: number | null;
  bloodGlucoseMgDl: number | null;
  glucoseContext: GlucoseContextValue | null;
  hba1cPercent: number | null;
  sleepHours: number | null;
  waterLiters: number | null;
  patientNote: string | null;
  doctorNote: string | null;
};

export type MetricSummary = {
  key: HealthMetricKey;
  count: number;
  average: number | null;
  latest: number | null;
  baseline: number | null;
  delta: number | null;
  status: "IMPROVING" | "WORSENING" | "STABLE" | "NONE";
};

export type HealthCohortBucket = {
  bucketKey: string;
  label: string;
  count: number;
  patientCount: number;
  averages: Record<HealthMetricKey, number | null>;
};

export type ProgramPatientHealthRow = {
  enrollmentId: string;
  userId: string;
  name: string;
  contact: string;
  status: string;
  logCount: number;
  lastRecordedAt: string | null;
  latestBmi: number | null;
  avgBmi: number | null;
  deltaBmi: number | null;
  latestWhRatio: number | null;
  avgWhRatio: number | null;
  latestWeightKg: number | null;
  deltaWeightKg: number | null;
  latestSystolic: number | null;
  latestDiastolic: number | null;
  avgSystolic: number | null;
  avgDiastolic: number | null;
  latestGlucose: number | null;
  avgGlucose: number | null;
  deltaGlucose: number | null;
  latestHba1c: number | null;
  avgHba1c: number | null;
  overallTrend: "IMPROVING" | "WATCH" | "STABLE" | "NO_DATA";
  latestLogId: string | null;
  latestDoctorNote: string | null;
};

export function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(String(value).trim());
  return Number.isFinite(num) ? num : null;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function calculateBmi(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const meters = heightCm / 100;
  if (meters <= 0.3 || meters > 2.6) return null;
  return roundTo(weightKg / (meters * meters), 2);
}

export function calculateWhRatio(waistCm: number | null, hipCm: number | null): number | null {
  if (!waistCm || !hipCm || waistCm <= 0 || hipCm <= 0) return null;
  if (waistCm < 30 || waistCm > 250 || hipCm < 40 || hipCm > 250) return null;
  return roundTo(waistCm / hipCm, 3);
}

export function classifyBmi(bmi: number | null): { label: string; tone: HealthTone } {
  if (bmi === null || !Number.isFinite(bmi)) return { label: "Not logged", tone: "neutral" };
  if (bmi < 18.5) return { label: "Underweight", tone: "warning" };
  if (bmi < 25) return { label: "Healthy (18.5–24.9)", tone: "health" };
  if (bmi < 30) return { label: "Overweight (25–29.9)", tone: "warning" };
  return { label: "Obese (≥30)", tone: "danger" };
}

export function classifyWhRatio(whRatio: number | null): { label: string; tone: HealthTone } {
  if (whRatio === null || !Number.isFinite(whRatio)) return { label: "Not logged", tone: "neutral" };
  if (whRatio <= 0.85) return { label: "Healthy ratio", tone: "health" };
  if (whRatio <= 0.92) return { label: "Moderate risk", tone: "warning" };
  return { label: "High metabolic risk", tone: "danger" };
}

export function classifyBloodGlucose(
  mgDl: number | null,
  context?: GlucoseContextValue | null,
): { label: string; tone: HealthTone } {
  if (mgDl === null || !Number.isFinite(mgDl)) return { label: "Not logged", tone: "neutral" };
  if (mgDl < 70) return { label: "Low (<70 mg/dL)", tone: "danger" };
  if (context === "FASTING") {
    if (mgDl < 100) return { label: "Normal fasting", tone: "health" };
    if (mgDl <= 125) return { label: "Prediabetes range", tone: "warning" };
    return { label: "High fasting (≥126)", tone: "danger" };
  }
  if (context === "POST_MEAL") {
    if (mgDl < 140) return { label: "Normal post-meal", tone: "health" };
    if (mgDl <= 199) return { label: "Elevated post-meal", tone: "warning" };
    return { label: "High post-meal (≥200)", tone: "danger" };
  }
  if (mgDl < 140) return { label: "Normal range", tone: "health" };
  if (mgDl <= 199) return { label: "Elevated", tone: "warning" };
  return { label: "High (≥200)", tone: "danger" };
}

export function classifyHba1c(percent: number | null): { label: string; tone: HealthTone } {
  if (percent === null || !Number.isFinite(percent)) return { label: "Not logged", tone: "neutral" };
  if (percent < 5.7) return { label: "Normal (<5.7%)", tone: "health" };
  if (percent <= 6.4) return { label: "Prediabetes (5.7–6.4%)", tone: "warning" };
  return { label: "Diabetic range (≥6.5%)", tone: "danger" };
}

export function classifyHealthBp(systolic: number | null, diastolic: number | null) {
  return classifyBloodPressure(systolic, diastolic);
}

const METRIC_PREFERENCES: Record<HealthMetricKey, "LOWER_BETTER" | "HIGHER_BETTER" | "TARGET_BMI" | "NEUTRAL"> = {
  bmi: "TARGET_BMI",
  whRatio: "LOWER_BETTER",
  weightKg: "LOWER_BETTER",
  systolicMmHg: "LOWER_BETTER",
  diastolicMmHg: "LOWER_BETTER",
  bloodGlucoseMgDl: "LOWER_BETTER",
  hba1cPercent: "LOWER_BETTER",
  pulseBpm: "NEUTRAL",
  oxygenSaturation: "HIGHER_BETTER",
  bodyFatPercent: "LOWER_BETTER",
  sleepHours: "HIGHER_BETTER",
  waterLiters: "HIGHER_BETTER",
};

const ALL_METRICS: HealthMetricKey[] = [
  "bmi",
  "whRatio",
  "weightKg",
  "systolicMmHg",
  "diastolicMmHg",
  "bloodGlucoseMgDl",
  "hba1cPercent",
  "pulseBpm",
  "oxygenSaturation",
  "bodyFatPercent",
  "sleepHours",
  "waterLiters",
];

function checkRange(
  raw: unknown,
  label: string,
  min: number,
  max: number,
  integer = false,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const num = toNumberOrNull(raw);
  if (num === null) return { ok: true, value: null };
  if (num < min || num > max) {
    return { ok: false, error: `${label} must be between ${min} and ${max}.` };
  }
  return { ok: true, value: integer ? Math.round(num) : roundTo(num, 3) };
}

export function parseHealthLogPayload(
  body: Record<string, unknown>,
  options?: { allowDoctorNote?: boolean },
): { ok: true; data: ParsedHealthLogPayload } | { ok: false; error: string } {
  const recordedRaw = typeof body.recordedAt === "string" ? body.recordedAt.trim() : "";
  const recordedAt = recordedRaw ? new Date(recordedRaw) : new Date();
  if (Number.isNaN(recordedAt.getTime())) {
    return { ok: false, error: "Please enter a valid date and time." };
  }

  const height = checkRange(body.heightCm, "Height (cm)", 50, 260);
  if (!height.ok) return height;
  const weight = checkRange(body.weightKg, "Weight (kg)", 10, 400);
  if (!weight.ok) return weight;
  const bmiRaw = checkRange(body.bmi, "BMI", 8, 90);
  if (!bmiRaw.ok) return bmiRaw;
  const waist = checkRange(body.waistCm, "Waist (cm)", 30, 250);
  if (!waist.ok) return waist;
  const hip = checkRange(body.hipCm, "Hip (cm)", 40, 250);
  if (!hip.ok) return hip;
  const whRaw = checkRange(body.whRatio, "WH Ratio", 0.3, 2.0);
  if (!whRaw.ok) return whRaw;
  const bodyFat = checkRange(body.bodyFatPercent, "Body fat (%)", 2, 75);
  if (!bodyFat.ok) return bodyFat;
  const systolic = checkRange(body.systolicMmHg, "Systolic BP", 50, 300, true);
  if (!systolic.ok) return systolic;
  const diastolic = checkRange(body.diastolicMmHg, "Diastolic BP", 30, 200, true);
  if (!diastolic.ok) return diastolic;
  const pulse = checkRange(body.pulseBpm, "Pulse (bpm)", 30, 240, true);
  if (!pulse.ok) return pulse;
  const spo2 = checkRange(body.oxygenSaturation, "SpO₂ (%)", 50, 100, true);
  if (!spo2.ok) return spo2;
  const glucose = checkRange(body.bloodGlucoseMgDl, "Blood sugar (mg/dL)", 20, 1000);
  if (!glucose.ok) return glucose;
  const hba1c = checkRange(body.hba1cPercent, "HbA1c (%)", 3, 20);
  if (!hba1c.ok) return hba1c;
  const sleep = checkRange(body.sleepHours, "Sleep (hours)", 0, 24);
  if (!sleep.ok) return sleep;
  const water = checkRange(body.waterLiters, "Water (liters)", 0, 20);
  if (!water.ok) return water;

  if ((systolic.value !== null && diastolic.value === null) || (systolic.value === null && diastolic.value !== null)) {
    return { ok: false, error: "Enter both systolic and diastolic blood pressure values." };
  }
  if (systolic.value !== null && diastolic.value !== null && systolic.value <= diastolic.value) {
    return { ok: false, error: "Systolic BP must be higher than diastolic BP." };
  }

  const bmi = calculateBmi(weight.value, height.value) ?? (bmiRaw.value !== null ? roundTo(bmiRaw.value, 2) : null);
  const whRatio =
    calculateWhRatio(waist.value, hip.value) ?? (whRaw.value !== null ? roundTo(whRaw.value, 3) : null);

  const hasAnyMetric = [
    height.value,
    weight.value,
    bmi,
    waist.value,
    hip.value,
    whRatio,
    bodyFat.value,
    systolic.value,
    diastolic.value,
    pulse.value,
    spo2.value,
    glucose.value,
    hba1c.value,
    sleep.value,
    water.value,
  ].some((v) => v !== null);

  if (!hasAnyMetric) {
    return { ok: false, error: "Please enter at least one health measurement before saving." };
  }

  const ctxRaw = typeof body.glucoseContext === "string" ? body.glucoseContext.trim().toUpperCase() : "";
  const glucoseContext: GlucoseContextValue | null =
    ctxRaw === "FASTING" || ctxRaw === "POST_MEAL" || ctxRaw === "RANDOM" ? ctxRaw : null;

  const liveSessionId =
    typeof body.liveSessionId === "string" && body.liveSessionId.trim().length > 0
      ? body.liveSessionId.trim()
      : null;

  const patientNote =
    typeof body.patientNote === "string" ? body.patientNote.trim().slice(0, 1000) || null : null;
  const doctorNote =
    options?.allowDoctorNote && typeof body.doctorNote === "string"
      ? body.doctorNote.trim().slice(0, 1500) || null
      : null;

  return {
    ok: true,
    data: {
      recordedAt,
      liveSessionId,
      heightCm: height.value !== null ? roundTo(height.value, 2) : null,
      weightKg: weight.value !== null ? roundTo(weight.value, 2) : null,
      bmi,
      waistCm: waist.value !== null ? roundTo(waist.value, 2) : null,
      hipCm: hip.value !== null ? roundTo(hip.value, 2) : null,
      whRatio,
      bodyFatPercent: bodyFat.value !== null ? roundTo(bodyFat.value, 2) : null,
      systolicMmHg: systolic.value,
      diastolicMmHg: diastolic.value,
      pulseBpm: pulse.value,
      oxygenSaturation: spo2.value,
      bloodGlucoseMgDl: glucose.value !== null ? roundTo(glucose.value, 2) : null,
      glucoseContext: glucose.value !== null ? glucoseContext ?? "RANDOM" : null,
      hba1cPercent: hba1c.value !== null ? roundTo(hba1c.value, 2) : null,
      sleepHours: sleep.value !== null ? roundTo(sleep.value, 2) : null,
      waterLiters: water.value !== null ? roundTo(water.value, 2) : null,
      patientNote,
      doctorNote,
    },
  };
}

function avgOf(values: number[]): number | null {
  if (!values.length) return null;
  return roundTo(values.reduce((sum, v) => sum + v, 0) / values.length, 2);
}

function evaluateStatus(
  key: HealthMetricKey,
  baseline: number | null,
  latest: number | null,
): "IMPROVING" | "WORSENING" | "STABLE" | "NONE" {
  if (baseline === null || latest === null) return "NONE";
  const diff = latest - baseline;
  const threshold = key === "whRatio" ? 0.01 : key === "hba1cPercent" ? 0.1 : 0.2;
  if (Math.abs(diff) < threshold) return "STABLE";
  const pref = METRIC_PREFERENCES[key];
  if (pref === "LOWER_BETTER") return diff < 0 ? "IMPROVING" : "WORSENING";
  if (pref === "HIGHER_BETTER") return diff > 0 ? "IMPROVING" : "WORSENING";
  if (pref === "TARGET_BMI") {
    const target = 22;
    return Math.abs(latest - target) < Math.abs(baseline - target) ? "IMPROVING" : "WORSENING";
  }
  return "STABLE";
}

export function summarizeHealthLogs(logs: SerializedHealthLog[]): Record<HealthMetricKey, MetricSummary> {
  const ordered = [...logs].sort(
    (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
  );
  const result = {} as Record<HealthMetricKey, MetricSummary>;

  for (const key of ALL_METRICS) {
    const values = ordered
      .map((item) => item[key])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const count = values.length;
    const baseline = count > 0 ? values[0]! : null;
    const latest = count > 0 ? values.at(-1)! : null;
    const precision = key === "whRatio" ? 3 : key === "systolicMmHg" || key === "diastolicMmHg" || key === "pulseBpm" || key === "oxygenSaturation" ? 1 : 2;
    const average = values.length ? roundTo(values.reduce((s, v) => s + v, 0) / values.length, precision) : null;
    const delta = baseline !== null && latest !== null && count >= 2 ? roundTo(latest - baseline, precision) : null;

    result[key] = {
      key,
      count,
      average,
      latest,
      baseline,
      delta,
      status: count >= 2 ? evaluateStatus(key, baseline, latest) : "NONE",
    };
  }

  return result;
}

export function buildCohortBuckets(
  logs: SerializedHealthLog[],
  mode: "date" | "class",
): HealthCohortBucket[] {
  const ordered = [...logs].sort(
    (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
  );
  const map = new Map<
    string,
    { label: string; rows: SerializedHealthLog[]; users: Set<string>; orderTime: number }
  >();

  for (const row of ordered) {
    const d = new Date(row.recordedAt);
    const key =
      mode === "class"
        ? row.liveSessionId ?? "general"
        : d.toISOString().slice(0, 10);
    const label =
      mode === "class"
        ? row.liveSessionTitle ?? "General / Self-Log"
        : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(d);

    let bucket = map.get(key);
    if (!bucket) {
      bucket = { label, rows: [], users: new Set(), orderTime: d.getTime() };
      map.set(key, bucket);
    }
    bucket.rows.push(row);
    bucket.users.add(row.userId);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[1].orderTime - b[1].orderTime)
    .map(([bucketKey, bucket]) => {
      const averages = {} as Record<HealthMetricKey, number | null>;
      for (const key of ALL_METRICS) {
        const vals = bucket.rows
          .map((r) => r[key])
          .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
        const precision = key === "whRatio" ? 3 : key === "systolicMmHg" || key === "diastolicMmHg" || key === "pulseBpm" || key === "oxygenSaturation" ? 1 : 2;
        averages[key] = vals.length ? roundTo(vals.reduce((s, v) => s + v, 0) / vals.length, precision) : null;
      }
      return {
        bucketKey,
        label: bucket.label,
        count: bucket.rows.length,
        patientCount: bucket.users.size,
        averages,
      };
    });
}

export function buildProgramPatientHealthRows(
  enrollments: Array<{
    id: string;
    userId: string;
    status: string;
    user: { name: string; email: string | null; phone: string | null };
  }>,
  logs: SerializedHealthLog[],
): ProgramPatientHealthRow[] {
  const byEnrollment = new Map<string, SerializedHealthLog[]>();
  for (const log of logs) {
    const existing = byEnrollment.get(log.enrollmentId) ?? [];
    existing.push(log);
    byEnrollment.set(log.enrollmentId, existing);
  }

  return enrollments.map((enrollment) => {
    const rows = (byEnrollment.get(enrollment.id) ?? []).sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
    );
    const summary = summarizeHealthLogs(rows);
    const latest = rows.at(-1) ?? null;

    const statuses = [
      summary.bmi.status,
      summary.whRatio.status,
      summary.weightKg.status,
      summary.systolicMmHg.status,
      summary.bloodGlucoseMgDl.status,
    ];
    const improvingCount = statuses.filter((s) => s === "IMPROVING").length;
    const worseningCount = statuses.filter((s) => s === "WORSENING").length;
    let overallTrend: ProgramPatientHealthRow["overallTrend"] = "NO_DATA";
    if (rows.length > 0) {
      if (worseningCount > improvingCount) overallTrend = "WATCH";
      else if (improvingCount > 0) overallTrend = "IMPROVING";
      else overallTrend = "STABLE";
    }

    return {
      enrollmentId: enrollment.id,
      userId: enrollment.userId,
      name: enrollment.user.name,
      contact: enrollment.user.email ?? enrollment.user.phone ?? "—",
      status: enrollment.status,
      logCount: rows.length,
      lastRecordedAt: latest?.recordedAt ?? null,
      latestBmi: summary.bmi.latest,
      avgBmi: summary.bmi.average,
      deltaBmi: summary.bmi.delta,
      latestWhRatio: summary.whRatio.latest,
      avgWhRatio: summary.whRatio.average,
      latestWeightKg: summary.weightKg.latest,
      deltaWeightKg: summary.weightKg.delta,
      latestSystolic: summary.systolicMmHg.latest,
      latestDiastolic: summary.diastolicMmHg.latest,
      avgSystolic: summary.systolicMmHg.average,
      avgDiastolic: summary.diastolicMmHg.average,
      latestGlucose: summary.bloodGlucoseMgDl.latest,
      avgGlucose: summary.bloodGlucoseMgDl.average,
      deltaGlucose: summary.bloodGlucoseMgDl.delta,
      latestHba1c: summary.hba1cPercent.latest,
      avgHba1c: summary.hba1cPercent.average,
      overallTrend,
      latestLogId: latest?.id ?? null,
      latestDoctorNote: [...rows].reverse().find((r) => r.doctorNote)?.doctorNote ?? null,
    };
  });
}

export function averageNumericArray(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  return avgOf(valid);
}

export const HEALTH_METRIC_META: Array<{
  key: HealthMetricKey;
  label: string;
  labelBn: string;
  unit: string;
  color: string;
  decimals: number;
  healthyHint: string;
}> = [
  { key: "bmi", label: "BMI", labelBn: "BMI", unit: "kg/m²", color: "#0f766e", decimals: 1, healthyHint: "18.5–24.9" },
  { key: "whRatio", label: "WH Ratio", labelBn: "কোমর-নিতম্ব অনুপাত", unit: "", color: "#0284c7", decimals: 2, healthyHint: "≤0.85" },
  { key: "weightKg", label: "Weight", labelBn: "ওজন", unit: "kg", color: "#059669", decimals: 1, healthyHint: "Goal trend" },
  { key: "bloodGlucoseMgDl", label: "Blood Sugar", labelBn: "ব্লাড সুগার", unit: "mg/dL", color: "#d97706", decimals: 0, healthyHint: "70–99 fasting" },
  { key: "hba1cPercent", label: "HbA1c", labelBn: "HbA1c", unit: "%", color: "#9333ea", decimals: 1, healthyHint: "<5.7%" },
  { key: "pulseBpm", label: "Pulse", labelBn: "পালস", unit: "bpm", color: "#e11d48", decimals: 0, healthyHint: "60–100 bpm" },
  { key: "oxygenSaturation", label: "SpO₂", labelBn: "অক্সিজেন (SpO₂)", unit: "%", color: "#0891b2", decimals: 0, healthyHint: "95–100%" },
  { key: "bodyFatPercent", label: "Body Fat", labelBn: "বডি ফ্যাট", unit: "%", color: "#ea580c", decimals: 1, healthyHint: "Age-adjusted" },
  { key: "sleepHours", label: "Sleep", labelBn: "ঘুম", unit: "hrs", color: "#4f46e5", decimals: 1, healthyHint: "7–9 hrs" },
  { key: "waterLiters", label: "Water", labelBn: "পানি পান", unit: "L", color: "#0ea5e9", decimals: 1, healthyHint: "2.0–3.5 L" },
];
