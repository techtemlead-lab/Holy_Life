export type BloodPressureTone = "neutral" | "health" | "warning" | "danger";

export type BloodPressureClassification = {
  label: string;
  tone: BloodPressureTone;
};

/**
 * Classifies systolic/diastolic blood pressure into human-friendly status labels.
 * Treats <= 120/80 mmHg as Normal so healthy baseline readings are never mislabeled Stage 1.
 */
export function classifyBloodPressure(
  systolic: number | null,
  diastolic: number | null,
): BloodPressureClassification {
  if (
    systolic === null ||
    diastolic === null ||
    !Number.isFinite(systolic) ||
    !Number.isFinite(diastolic)
  ) {
    return { label: "mmHg (top / bottom)", tone: "neutral" };
  }
  if (systolic <= 120 && diastolic <= 80) {
    return { label: "Normal range (≤120/80 mmHg)", tone: "health" };
  }
  if (systolic <= 129 && diastolic <= 84) {
    return { label: "Elevated (121–129 / 81–84 mmHg)", tone: "warning" };
  }
  if (systolic <= 139 || diastolic <= 89) {
    return { label: "High · Stage 1 (mmHg)", tone: "warning" };
  }
  return { label: "High · Stage 2 (mmHg)", tone: "danger" };
}

const RAW_CUID_REGEX = /^c[a-z0-9]{20,}$/i;

/**
 * Converts leaked database CUID references (especially Learning enrollment IDs)
 * into clean, human-readable reference codes while preserving HL-* / HLP-* codes.
 */
export function formatPaymentReferenceCode(domain: string, referenceCode: string): string {
  const trimmed = (referenceCode ?? "").trim();
  if (!trimmed) return "HL-REF";
  if (!RAW_CUID_REGEX.test(trimmed)) return trimmed;

  const suffix = trimmed.slice(-6).toUpperCase();
  const normalizedDomain = (domain ?? "").trim().toUpperCase();
  if (normalizedDomain === "LEARNING") return `HL-CRS-${suffix}`;
  if (normalizedDomain === "HEALTHCARE") return `HL-HC-${suffix}`;
  if (normalizedDomain === "COMMERCE") return `HL-ORD-${suffix}`;
  return `HL-REF-${suffix}`;
}

/**
 * Formats large numeric values cleanly for chart axes and legends.
 */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const num = value / 1_000_000;
    return `${Number.isInteger(num) ? num : num.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const num = value / 1_000;
    return `${Number.isInteger(num) ? num : num.toFixed(num < 10 ? 1 : 0)}k`;
  }
  return Math.round(value).toLocaleString("en-BD");
}

function niceStep(range: number, targetSteps = 2): number {
  const rough = range / Math.max(1, targetSteps);
  const exponent = Math.floor(Math.log10(Math.max(1, rough)));
  const magnitude = 10 ** exponent;
  const fraction = rough / magnitude;
  if (fraction <= 1) return 1 * magnitude;
  if (fraction <= 2) return 2 * magnitude;
  if (fraction <= 2.5) return 2.5 * magnitude;
  if (fraction <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

/**
 * Produces clean, human-readable rounded Y-axis bounds and tick values for dashboard charts.
 */
export function computeNiceChartTicks(
  minVal: number,
  maxVal: number,
): { yMin: number; yMax: number; ticks: number[] } {
  const safeMin = Number.isFinite(minVal) ? Math.min(0, minVal) : 0;
  const safeMax = Number.isFinite(maxVal) && maxVal > safeMin ? maxVal : safeMin + 10;
  const range = Math.max(1, safeMax - safeMin);
  const step = niceStep(range, 2);
  const yMin = Math.floor(safeMin / step) * step;
  const yMax = Math.ceil(safeMax / step) * step;

  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + step * 0.001; v += step) {
    ticks.push(Math.round(v));
  }
  if (ticks.length < 2) {
    return { yMin: 0, yMax: step * 2, ticks: [0, step, step * 2] };
  }
  return { yMin, yMax, ticks };
}

const AUDIT_TARGET_LABELS: Record<string, string> = {
  PageVisit: "Page view",
  PrescriptionPdf: "Prescription PDF",
  OwnPrescriptionPdf: "Prescription PDF",
  PrescriptionPrint: "Prescription print",
  OwnPrescriptionPrint: "Prescription print",
  OwnPrescription: "Prescription viewed",
  OwnPrescriptions: "Prescription list",
  Prescription: "Prescription",
  PatientClinicalRecord: "Patient chart",
  DoctorFees: "Visiting fee updated",
  DoctorProfile: "Doctor profile",
  Appointment: "Appointment",
  CommerceOrder: "Order",
  PaymentAccount: "Payment account",
  PaymentTransaction: "Payment transaction",
  Course: "Course",
  CourseEnrollment: "Course enrollment",
  WebsitePage: "Website page",
  BlogPost: "Blog article",
  Role: "Access role",
  User: "User account",
  PlatformSettings: "Platform settings",
};

/**
 * Maps internal PascalCase audit target identifiers to human-readable activity labels.
 */
export function humanizeAuditTarget(targetType: string | null | undefined): string {
  const raw = (targetType ?? "").trim();
  if (!raw) return "Activity";
  if (AUDIT_TARGET_LABELS[raw]) return AUDIT_TARGET_LABELS[raw];
  return raw
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const HONORIFICS = new Set(["dr", "dr.", "prof", "prof.", "mr", "mr.", "mrs", "mrs.", "ms", "ms."]);

/**
 * Computes 1–2 letter initials from a user's name while ignoring common honorific prefixes
 * (e.g. "Dr. Sadia Rahman" -> "SR", "Dr. Kawsar Ahmed" -> "KA", "Demo Member" -> "DM").
 */
export function getPersonInitials(name: string | null | undefined, fallback = "HL"): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = parts.filter((part) => !HONORIFICS.has(part.toLowerCase()));
  const chosen = meaningful.length > 0 ? meaningful : parts;
  if (chosen.length === 0) return fallback;
  return chosen
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || fallback;
}

/**
 * Drops bogus zero-only medicine strengths like "00mg" or "0 mg" so clinical lists stay clean.
 */
export function formatCleanStrength(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (/^0+(?:\.0+)?\s*(?:mg|g|ml|mcg|iu)?$/i.test(trimmed)) return "";
  return trimmed;
}

/**
 * Formats slug-like course module titles (e.g. "week-1" -> "Week 1", "module_2" -> "Module 2").
 */
export function humanizeModuleTitle(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "Module";
  if (/^[a-z0-9]+(?:[-_][a-z0-9]+)+$/i.test(trimmed)) {
    return trimmed
      .split(/[-_]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(" ");
  }
  return trimmed;
}
