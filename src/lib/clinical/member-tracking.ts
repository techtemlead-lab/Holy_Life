import { db } from "@/lib/db";
import type { MemberHealthUpdateInput } from "@/lib/clinical/member-tracking-validation";

export class MemberHealthTrackingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MemberHealthTrackingError";
  }
}

export function calculateMemberBmi(heightCm: number | null, weightKg: number | null): number | null {
  if (heightCm === null || weightKg === null || heightCm <= 0 || weightKg <= 0) return null;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 100) / 100;
}

export async function recordOwnHealthMeasurement(userId: string, input: MemberHealthUpdateInput) {
  const patient = await db.patientProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!patient) {
    throw new MemberHealthTrackingError("Complete your health profile before adding measurements.");
  }

  const needsHeight = input.heightCm === null && input.weightKg !== null;
  const needsWeight = input.weightKg === null && input.heightCm !== null;

  const [latestHeight, latestWeight] = await Promise.all([
    needsHeight
      ? db.patientVital.findFirst({
          where: { patientId: patient.id, heightCm: { not: null } },
          orderBy: { recordedAt: "desc" },
          select: { heightCm: true },
        })
      : null,
    needsWeight
      ? db.patientVital.findFirst({
          where: { patientId: patient.id, weightKg: { not: null } },
          orderBy: { recordedAt: "desc" },
          select: { weightKg: true },
        })
      : null,
  ]);

  const heightForBmi = input.heightCm ?? (latestHeight?.heightCm ? Number(latestHeight.heightCm) : null);
  const weightForBmi = input.weightKg ?? (latestWeight?.weightKg ? Number(latestWeight.weightKg) : null);
  const bmi = input.heightCm !== null || input.weightKg !== null
    ? calculateMemberBmi(heightForBmi, weightForBmi)
    : null;

  return db.patientVital.create({
    data: {
      patientId: patient.id,
      recordedById: userId,
      source: "MEMBER_SELF",
      appointmentId: null,
      heightCm: input.heightCm,
      weightKg: input.weightKg,
      bmi,
      systolicMmHg: input.systolicMmHg,
      diastolicMmHg: input.diastolicMmHg,
      bloodGlucoseMgDl: input.bloodGlucoseMgDl,
      notes: input.notes,
    },
  });
}
