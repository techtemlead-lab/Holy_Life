import { db } from "@/lib/db";

export type WellnessMetricPoint = {
  recordedAt: Date;
  value: number;
};

export type WellnessBloodPressurePoint = {
  recordedAt: Date;
  systolic: number;
  diastolic: number;
};

export type WellnessTrackingSeries = {
  weight: WellnessMetricPoint[];
  bmi: WellnessMetricPoint[];
  bloodGlucose: WellnessMetricPoint[];
  bloodPressure: WellnessBloodPressurePoint[];
};

function decimalNumber(value: { toString(): string } | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export async function loadWellnessTrackingSeries(
  userId: string,
  range?: { from?: Date | null; to?: Date | null },
): Promise<WellnessTrackingSeries> {
  const patient = await db.patientProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!patient) return { weight: [], bmi: [], bloodGlucose: [], bloodPressure: [] };

  const vitals = await db.patientVital.findMany({
    where: {
      patientId: patient.id,
      recordedAt: {
        ...(range?.from ? { gte: range.from } : {}),
        ...(range?.to ? { lte: range.to } : {}),
      },
      OR: [
        { weightKg: { not: null } },
        { bmi: { not: null } },
        { bloodGlucoseMgDl: { not: null } },
        { systolicMmHg: { not: null } },
        { diastolicMmHg: { not: null } },
      ],
    },
    orderBy: { recordedAt: "desc" },
    take: 240,
    select: {
      recordedAt: true,
      weightKg: true,
      bmi: true,
      systolicMmHg: true,
      diastolicMmHg: true,
      bloodGlucoseMgDl: true,
    },
  });

  const ordered = [...vitals].reverse();
  const weight: WellnessMetricPoint[] = [];
  const bmi: WellnessMetricPoint[] = [];
  const bloodGlucose: WellnessMetricPoint[] = [];
  const bloodPressure: WellnessBloodPressurePoint[] = [];

  for (const vital of ordered) {
    const weightValue = decimalNumber(vital.weightKg);
    if (weightValue !== null) weight.push({ recordedAt: vital.recordedAt, value: weightValue });

    const bmiValue = decimalNumber(vital.bmi);
    if (bmiValue !== null) bmi.push({ recordedAt: vital.recordedAt, value: bmiValue });

    const glucoseValue = decimalNumber(vital.bloodGlucoseMgDl);
    if (glucoseValue !== null) bloodGlucose.push({ recordedAt: vital.recordedAt, value: glucoseValue });

    if (vital.systolicMmHg !== null && vital.diastolicMmHg !== null) {
      bloodPressure.push({
        recordedAt: vital.recordedAt,
        systolic: vital.systolicMmHg,
        diastolic: vital.diastolicMmHg,
      });
    }
  }

  return { weight, bmi, bloodGlucose, bloodPressure };
}

export function metricDelta(points: WellnessMetricPoint[]): number | null {
  if (points.length < 2) return null;
  const first = points[0]?.value;
  const last = points.at(-1)?.value;
  if (first === undefined || last === undefined) return null;
  return Math.round((last - first) * 100) / 100;
}
