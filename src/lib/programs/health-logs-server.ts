import { db } from "@/lib/db";
import type {
  GlucoseContextValue,
  ParsedHealthLogPayload,
  SerializedHealthLog,
} from "@/lib/programs/health-tracking";

function dec(value: { toString(): string } | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export const HEALTH_LOG_INCLUDE = {
  user: { select: { name: true, email: true, phone: true } },
  liveSession: { select: { id: true, title: true } },
  recordedBy: { select: { name: true } },
} as const;

export function serializeHealthLog(row: {
  id: string;
  programId: string;
  enrollmentId: string;
  userId: string;
  liveSessionId: string | null;
  source: "CLINICAL" | "MEMBER_SELF";
  recordedAt: Date;
  heightCm: { toString(): string } | null;
  weightKg: { toString(): string } | null;
  bmi: { toString(): string } | null;
  waistCm: { toString(): string } | null;
  hipCm: { toString(): string } | null;
  whRatio: { toString(): string } | null;
  bodyFatPercent: { toString(): string } | null;
  systolicMmHg: number | null;
  diastolicMmHg: number | null;
  pulseBpm: number | null;
  oxygenSaturation: number | null;
  bloodGlucoseMgDl: { toString(): string } | null;
  glucoseContext: GlucoseContextValue | null;
  hba1cPercent: { toString(): string } | null;
  sleepHours: { toString(): string } | null;
  waterLiters: { toString(): string } | null;
  patientNote: string | null;
  doctorNote: string | null;
  user?: { name: string; email: string | null; phone: string | null } | null;
  liveSession?: { id: string; title: string } | null;
  recordedBy?: { name: string } | null;
}): SerializedHealthLog {
  return {
    id: row.id,
    programId: row.programId,
    enrollmentId: row.enrollmentId,
    userId: row.userId,
    userName: row.user?.name,
    userContact: row.user?.email ?? row.user?.phone ?? null,
    liveSessionId: row.liveSessionId,
    liveSessionTitle: row.liveSession?.title ?? null,
    recordedByName: row.recordedBy?.name ?? null,
    source: row.source,
    recordedAt: row.recordedAt.toISOString(),
    heightCm: dec(row.heightCm),
    weightKg: dec(row.weightKg),
    bmi: dec(row.bmi),
    waistCm: dec(row.waistCm),
    hipCm: dec(row.hipCm),
    whRatio: dec(row.whRatio),
    bodyFatPercent: dec(row.bodyFatPercent),
    systolicMmHg: row.systolicMmHg,
    diastolicMmHg: row.diastolicMmHg,
    pulseBpm: row.pulseBpm,
    oxygenSaturation: row.oxygenSaturation,
    bloodGlucoseMgDl: dec(row.bloodGlucoseMgDl),
    glucoseContext: row.glucoseContext,
    hba1cPercent: dec(row.hba1cPercent),
    sleepHours: dec(row.sleepHours),
    waterLiters: dec(row.waterLiters),
    patientNote: row.patientNote,
    doctorNote: row.doctorNote,
  };
}

/**
 * Mirrors core clinical vitals into PatientVital so existing clinical records
 * and transformation reports stay synchronized with program health tracking.
 */
export async function syncHealthLogToPatientVital(input: {
  userId: string;
  recordedById: string;
  source: "CLINICAL" | "MEMBER_SELF";
  data: ParsedHealthLogPayload;
}): Promise<void> {
  const { data } = input;
  const hasVital = [
    data.heightCm,
    data.weightKg,
    data.bmi,
    data.pulseBpm,
    data.systolicMmHg,
    data.diastolicMmHg,
    data.oxygenSaturation,
    data.bloodGlucoseMgDl,
  ].some((v) => v !== null);
  if (!hasVital) return;

  try {
    const patient = await db.patientProfile.findUnique({
      where: { userId: input.userId },
      select: { id: true },
    });
    if (!patient) return;

    await db.patientVital.create({
      data: {
        patientId: patient.id,
        recordedById: input.recordedById,
        source: input.source,
        recordedAt: data.recordedAt,
        heightCm: data.heightCm,
        weightKg: data.weightKg,
        bmi: data.bmi,
        pulseBpm: data.pulseBpm,
        systolicMmHg: data.systolicMmHg,
        diastolicMmHg: data.diastolicMmHg,
        oxygenSaturation: data.oxygenSaturation,
        bloodGlucoseMgDl: data.bloodGlucoseMgDl,
        notes: [
          data.whRatio !== null ? `WHR: ${data.whRatio}` : null,
          data.hba1cPercent !== null ? `HbA1c: ${data.hba1cPercent}%` : null,
          data.patientNote,
          data.doctorNote ? `Doctor: ${data.doctorNote}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || null,
      },
    });
  } catch (error) {
    console.warn("Mirroring program health log to PatientVital failed:", error);
  }
}

export async function loadEnrollmentHealthLogs(enrollmentId: string): Promise<SerializedHealthLog[]> {
  const rows = await db.wellnessHealthLog.findMany({
    where: { enrollmentId },
    include: HEALTH_LOG_INCLUDE,
    orderBy: { recordedAt: "desc" },
    take: 250,
  });
  return rows.map(serializeHealthLog);
}

export async function loadProgramHealthLogs(programId: string): Promise<SerializedHealthLog[]> {
  const rows = await db.wellnessHealthLog.findMany({
    where: { programId },
    include: HEALTH_LOG_INCLUDE,
    orderBy: { recordedAt: "desc" },
    take: 1000,
  });
  return rows.map(serializeHealthLog);
}
