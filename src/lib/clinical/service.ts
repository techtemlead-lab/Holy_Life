import { Prisma } from "@/generated/prisma/client";
import { hasPermission, type AuthenticatedUser } from "@/lib/auth/session";
import { dateInputToUtc } from "@/lib/appointments/time";
import { clinicalAppointmentAccessWhere, clinicalPatientAccessWhere, prescriptionAccessWhere } from "@/lib/clinical/access";
import { generatePrescriptionCode } from "@/lib/clinical/code";
import { normalizePrescriptionTemplate } from "@/lib/clinical/prescription-templates";
import { CLINICAL_VISIT_STATUSES } from "@/lib/clinical/visits";
import type { ClinicalProfileInput, EncounterInput, PrescriptionInput, VitalInput } from "@/lib/clinical/validation";
import { db } from "@/lib/db";

export class ClinicalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClinicalError";
  }
}

function calculateBmi(heightCm: number | null, weightKg: number | null): number | null {
  if (heightCm === null || weightKg === null || heightCm <= 0 || weightKg <= 0) return null;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 100) / 100;
}


async function withSerializableRetry<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await db.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < 3) continue;
      throw error;
    }
  }
  throw new ClinicalError("Clinical record update could not be completed safely.");
}

export async function updatePatientClinicalProfile(
  user: AuthenticatedUser,
  patientId: string,
  input: ClinicalProfileInput,
) {
  const patient = await db.patientProfile.findFirst({
    where: { AND: [{ id: patientId }, clinicalPatientAccessWhere(user, "healthcare.patients.clinical-record.edit")] },
    select: { id: true },
  });
  if (!patient) throw new ClinicalError("Patient clinical record is not available in your data scope.");
  return db.patientClinicalProfile.upsert({
    where: { patientId },
    update: { ...input, updatedById: user.id },
    create: { patientId, ...input, updatedById: user.id },
  });
}

export async function saveClinicalEncounter(
  user: AuthenticatedUser,
  appointmentId: string,
  input: EncounterInput,
) {
  const appointment = await db.appointment.findFirst({
    where: {
      AND: [
        { id: appointmentId },
        clinicalAppointmentAccessWhere(user, "healthcare.patients.clinical-record.edit"),
      ],
    },
    select: { id: true, patientId: true, doctorId: true, status: true },
  });
  if (!appointment) throw new ClinicalError("Appointment is not available in your clinical data scope.");
  if (!CLINICAL_VISIT_STATUSES.includes(appointment.status as (typeof CLINICAL_VISIT_STATUSES)[number])) {
    throw new ClinicalError("Clinical encounter notes can be recorded only after patient check-in.");
  }
  return db.clinicalEncounter.upsert({
    where: { appointmentId },
    update: {
      symptoms: input.symptoms,
      diagnosis: input.diagnosis,
      clinicalNotes: input.clinicalNotes,
      advice: input.advice,
      followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
      updatedById: user.id,
    },
    create: {
      appointmentId,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      symptoms: input.symptoms,
      diagnosis: input.diagnosis,
      clinicalNotes: input.clinicalNotes,
      advice: input.advice,
      followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
      createdById: user.id,
      updatedById: user.id,
    },
  });
}

export async function recordPatientVital(user: AuthenticatedUser, patientId: string, input: VitalInput) {
  const patient = await db.patientProfile.findFirst({
    where: { AND: [{ id: patientId }, clinicalPatientAccessWhere(user, "healthcare.patients.clinical-record.edit")] },
    select: { id: true },
  });
  if (!patient) throw new ClinicalError("Patient clinical record is not available in your data scope.");

  if (input.appointmentId) {
    const appointment = await db.appointment.findFirst({
      where: {
        AND: [
          { id: input.appointmentId, patientId },
          clinicalAppointmentAccessWhere(user, "healthcare.patients.clinical-record.edit"),
        ],
      },
      select: { id: true, status: true },
    });
    if (!appointment) throw new ClinicalError("Selected appointment does not belong to this accessible patient.");
    if (!CLINICAL_VISIT_STATUSES.includes(appointment.status as (typeof CLINICAL_VISIT_STATUSES)[number])) {
      throw new ClinicalError(
        "Vitals can be linked only after patient check-in. Use an unlinked measurement for a general observation.",
      );
    }
  }

  let bmi: number | null = null;
  if (input.heightCm !== null || input.weightKg !== null) {
    const [latestHeight, latestWeight] = await Promise.all([
      input.heightCm === null
        ? db.patientVital.findFirst({ where: { patientId, heightCm: { not: null } }, orderBy: { recordedAt: "desc" }, select: { heightCm: true } })
        : null,
      input.weightKg === null
        ? db.patientVital.findFirst({ where: { patientId, weightKg: { not: null } }, orderBy: { recordedAt: "desc" }, select: { weightKg: true } })
        : null,
    ]);
    const heightCm = input.heightCm ?? (latestHeight?.heightCm ? Number(latestHeight.heightCm) : null);
    const weightKg = input.weightKg ?? (latestWeight?.weightKg ? Number(latestWeight.weightKg) : null);
    bmi = calculateBmi(heightCm, weightKg);
  }

  return db.patientVital.create({
    data: {
      patientId,
      appointmentId: input.appointmentId,
      recordedById: user.id,
      source: "CLINICAL",
      heightCm: input.heightCm,
      weightKg: input.weightKg,
      bmi,
      temperatureC: input.temperatureC,
      pulseBpm: input.pulseBpm,
      systolicMmHg: input.systolicMmHg,
      diastolicMmHg: input.diastolicMmHg,
      respiratoryRate: input.respiratoryRate,
      oxygenSaturation: input.oxygenSaturation,
      bloodGlucoseMgDl: input.bloodGlucoseMgDl,
      notes: input.notes,
    },
  });
}

async function createPrescriptionWithCode(tx: Prisma.TransactionClient, data: Prisma.PrescriptionCreateInput) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await tx.prescription.create({ data, include: { items: { orderBy: { sortOrder: "asc" } } } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && attempt < 3) {
        const target = String(error.meta?.target ?? "");
        if (target.includes("code")) {
          data = { ...data, code: generatePrescriptionCode() };
          continue;
        }
      }
      throw error;
    }
  }
  throw new ClinicalError("Could not allocate a unique prescription code.");
}

export async function createPrescriptionDraft(
  user: AuthenticatedUser,
  input: PrescriptionInput,
  options?: { autoCheckIn?: boolean },
) {
  return withSerializableRetry(async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: {
        AND: [
          { id: input.appointmentId },
          clinicalAppointmentAccessWhere(user, "healthcare.prescriptions.prescription.create"),
        ],
      },
      include: { clinicalEncounter: true },
    });
    if (!appointment) throw new ClinicalError("Appointment is not available for prescription creation.");
    if (!CLINICAL_VISIT_STATUSES.includes(appointment.status as (typeof CLINICAL_VISIT_STATUSES)[number])) {
      const canAutoCheckInConfirmed =
        Boolean(options?.autoCheckIn) &&
        appointment.status === "CONFIRMED" &&
        hasPermission(user, "healthcare.appointments.appointment.edit");
      const canAutoCheckInPending =
        Boolean(options?.autoCheckIn) &&
        appointment.status === "PENDING" &&
        hasPermission(user, "healthcare.appointments.appointment.confirm") &&
        hasPermission(user, "healthcare.appointments.appointment.edit");

      if (!canAutoCheckInConfirmed && !canAutoCheckInPending) {
        throw new ClinicalError("A prescription can be created only after patient check-in.");
      }

      await tx.appointment.update({
        where: { id: appointment.id },
        data: {
          status: "CHECKED_IN",
          checkedInAt: appointment.checkedInAt ?? new Date(),
          updatedById: user.id,
        },
      });
    }
    const existing = await tx.prescription.findFirst({
      where: { appointmentId: appointment.id },
      orderBy: { version: "desc" },
      select: { id: true, status: true },
    });
    if (existing) throw new ClinicalError("This appointment already has a prescription. Open it and create a revision if needed.");

    if (input.symptoms || input.diagnosis || input.clinicalNotes || input.advice || input.followUpDate) {
      await tx.clinicalEncounter.upsert({
        where: { appointmentId: appointment.id },
        update: {
          symptoms: input.symptoms,
          diagnosis: input.diagnosis,
          clinicalNotes: input.clinicalNotes,
          advice: input.advice,
          followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
          updatedById: user.id,
        },
        create: {
          appointmentId: appointment.id,
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          symptoms: input.symptoms,
          diagnosis: input.diagnosis,
          clinicalNotes: input.clinicalNotes,
          advice: input.advice,
          followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
          createdById: user.id,
          updatedById: user.id,
        },
      });
    }

    const resolvedTemplate = normalizePrescriptionTemplate(input.templateKey);
    if (input.templateKey) {
      await tx.doctorProfile.update({
        where: { id: appointment.doctorId },
        data: { prescriptionTemplate: resolvedTemplate },
      });
    }

    return createPrescriptionWithCode(tx, {
      code: generatePrescriptionCode(),
      appointment: { connect: { id: appointment.id } },
      patient: { connect: { id: appointment.patientId } },
      doctor: { connect: { id: appointment.doctorId } },
      diagnosis: input.diagnosis,
      notes: input.clinicalNotes,
      advice: input.advice,
      lifestyleAdvice: input.lifestyleAdvice,
      dietAdvice: input.dietAdvice,
      exerciseAdvice: input.exerciseAdvice,
      investigationAdvice: input.investigationAdvice,
      templateKey: resolvedTemplate,
      followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
      createdBy: { connect: { id: user.id } },
      items: {
        create: input.items.map((item, index) => ({ ...item, sortOrder: index })),
      },
    });
  });
}

export async function updatePrescriptionDraft(user: AuthenticatedUser, prescriptionId: string, input: PrescriptionInput) {
  return withSerializableRetry(async (tx) => {
    const prescription = await tx.prescription.findFirst({
      where: { AND: [{ id: prescriptionId }, prescriptionAccessWhere(user, "healthcare.prescriptions.prescription.edit")] },
      select: { id: true, appointmentId: true, patientId: true, doctorId: true, status: true },
    });
    if (!prescription) throw new ClinicalError("Prescription is not available in your data scope.");
    if (prescription.status !== "DRAFT") throw new ClinicalError("Signed or voided prescriptions are immutable. Create a revision instead.");
    if (input.appointmentId !== prescription.appointmentId) throw new ClinicalError("A prescription cannot be moved to another appointment.");

    await tx.clinicalEncounter.upsert({
      where: { appointmentId: prescription.appointmentId },
      update: {
        symptoms: input.symptoms,
        diagnosis: input.diagnosis,
        clinicalNotes: input.clinicalNotes,
        advice: input.advice,
        followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
        updatedById: user.id,
      },
      create: {
        appointmentId: prescription.appointmentId,
        patientId: prescription.patientId,
        doctorId: prescription.doctorId,
        symptoms: input.symptoms,
        diagnosis: input.diagnosis,
        clinicalNotes: input.clinicalNotes,
        advice: input.advice,
        followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
        createdById: user.id,
        updatedById: user.id,
      },
    });

    const resolvedTemplate = input.templateKey
      ? normalizePrescriptionTemplate(input.templateKey)
      : undefined;
    if (resolvedTemplate) {
      await tx.doctorProfile.update({
        where: { id: prescription.doctorId },
        data: { prescriptionTemplate: resolvedTemplate },
      });
    }

    await tx.prescriptionItem.deleteMany({ where: { prescriptionId } });
    return tx.prescription.update({
      where: { id: prescriptionId },
      data: {
        diagnosis: input.diagnosis,
        notes: input.clinicalNotes,
        advice: input.advice,
        lifestyleAdvice: input.lifestyleAdvice,
        dietAdvice: input.dietAdvice,
        exerciseAdvice: input.exerciseAdvice,
        investigationAdvice: input.investigationAdvice,
        ...(resolvedTemplate ? { templateKey: resolvedTemplate } : {}),
        followUpDate: input.followUpDate ? dateInputToUtc(input.followUpDate) : null,
        items: { create: input.items.map((item, index) => ({ ...item, sortOrder: index })) },
      },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });
  });
}

function canClinicallySign(user: AuthenticatedUser, doctorUserId: string | null): boolean {
  return user.isSuperAdmin || doctorUserId === user.id;
}

export async function signPrescription(user: AuthenticatedUser, prescriptionId: string) {
  return withSerializableRetry(async (tx) => {
    const prescription = await tx.prescription.findFirst({
      where: { AND: [{ id: prescriptionId }, prescriptionAccessWhere(user, "healthcare.prescriptions.prescription.sign")] },
      include: { doctor: { select: { userId: true } }, items: { select: { id: true } }, appointment: { select: { status: true } } },
    });
    if (!prescription) throw new ClinicalError("Prescription is not available in your data scope.");
    if (prescription.status !== "DRAFT") throw new ClinicalError("Only a draft prescription can be signed.");
    if (!canClinicallySign(user, prescription.doctor.userId)) throw new ClinicalError("Only the assigned doctor or primary Super Admin can sign this prescription.");
    if (prescription.items.length === 0) throw new ClinicalError("Add at least one medicine before signing.");
    if (prescription.appointment.status === "CANCELLED" || prescription.appointment.status === "NO_SHOW") {
      throw new ClinicalError("A prescription cannot be signed for a cancelled or no-show appointment.");
    }
    return tx.prescription.update({
      where: { id: prescription.id },
      data: { status: "SIGNED", signedById: user.id, signedAt: new Date() },
    });
  });
}

export async function createPrescriptionRevision(user: AuthenticatedUser, prescriptionId: string) {
  return withSerializableRetry(async (tx) => {
    const current = await tx.prescription.findFirst({
      where: { AND: [{ id: prescriptionId }, prescriptionAccessWhere(user, "healthcare.prescriptions.prescription.edit")] },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });
    if (!current) throw new ClinicalError("Prescription is not available in your data scope.");
    if (current.status !== "SIGNED" && current.status !== "VOIDED") throw new ClinicalError("Only a signed or voided prescription can start a revision.");
    const existingRevision = await tx.prescription.findUnique({ where: { supersedesId: current.id }, select: { id: true } });
    if (existingRevision) throw new ClinicalError("A revision already exists for this prescription.");
    const latest = await tx.prescription.aggregate({ where: { appointmentId: current.appointmentId }, _max: { version: true } });
    const version = (latest._max.version ?? current.version) + 1;

    return createPrescriptionWithCode(tx, {
      code: generatePrescriptionCode(),
      appointment: { connect: { id: current.appointmentId } },
      patient: { connect: { id: current.patientId } },
      doctor: { connect: { id: current.doctorId } },
      version,
      diagnosis: current.diagnosis,
      notes: current.notes,
      advice: current.advice,
      lifestyleAdvice: current.lifestyleAdvice,
      dietAdvice: current.dietAdvice,
      exerciseAdvice: current.exerciseAdvice,
      investigationAdvice: current.investigationAdvice,
      templateKey: current.templateKey,
      followUpDate: current.followUpDate,
      supersedes: { connect: { id: current.id } },
      createdBy: { connect: { id: user.id } },
      items: {
        create: current.items.map((item, index) => ({
          sortOrder: index,
          medicineName: item.medicineName,
          genericName: item.genericName,
          strength: item.strength,
          dose: item.dose,
          route: item.route,
          frequency: item.frequency,
          duration: item.duration,
          quantity: item.quantity,
          instructions: item.instructions,
        })),
      },
    });
  });
}

export async function repeatPrescriptionDraft(
  user: AuthenticatedUser,
  sourcePrescriptionId: string,
  appointmentId: string,
) {
  return withSerializableRetry(async (tx) => {
    const source = await tx.prescription.findFirst({
      where: {
        AND: [
          { id: sourcePrescriptionId },
          prescriptionAccessWhere(user, "healthcare.prescriptions.prescription.create"),
        ],
      },
      include: {
        appointment: { select: { appointmentDate: true } },
        items: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!source) throw new ClinicalError("Source prescription is not available in your data scope.");
    if (source.status !== "SIGNED") throw new ClinicalError("Only a signed prescription can be repeated.");

    const destination = await tx.appointment.findFirst({
      where: {
        AND: [
          { id: appointmentId, patientId: source.patientId, appointmentDate: { gte: source.appointment.appointmentDate } },
          clinicalAppointmentAccessWhere(user, "healthcare.prescriptions.prescription.create"),
          { status: { in: [...CLINICAL_VISIT_STATUSES] } },
        ],
      },
      include: {
        clinicalEncounter: true,
        prescriptions: { select: { id: true }, take: 1 },
      },
    });
    if (!destination) throw new ClinicalError("The selected repeat appointment is not available in your data scope.");
    if (destination.prescriptions.length > 0) {
      throw new ClinicalError("The selected appointment already has a prescription.");
    }

    return createPrescriptionWithCode(tx, {
      code: generatePrescriptionCode(),
      appointment: { connect: { id: destination.id } },
      patient: { connect: { id: source.patientId } },
      doctor: { connect: { id: destination.doctorId } },
      diagnosis: destination.clinicalEncounter?.diagnosis ?? source.diagnosis,
      notes: destination.clinicalEncounter?.clinicalNotes ?? source.notes,
      advice: destination.clinicalEncounter?.advice ?? source.advice,
      lifestyleAdvice: source.lifestyleAdvice,
      dietAdvice: source.dietAdvice,
      exerciseAdvice: source.exerciseAdvice,
      investigationAdvice: source.investigationAdvice,
      templateKey: source.templateKey,
      followUpDate: null,
      createdBy: { connect: { id: user.id } },
      items: {
        create: source.items.map((item, index) => ({
          sortOrder: index,
          medicineName: item.medicineName,
          genericName: item.genericName,
          strength: item.strength,
          dose: item.dose,
          route: item.route,
          frequency: item.frequency,
          duration: item.duration,
          quantity: item.quantity,
          instructions: item.instructions,
        })),
      },
    });
  });
}

export async function voidPrescription(user: AuthenticatedUser, prescriptionId: string, reason: string) {
  return withSerializableRetry(async (tx) => {
    const prescription = await tx.prescription.findFirst({
      where: { AND: [{ id: prescriptionId }, prescriptionAccessWhere(user, "healthcare.prescriptions.prescription.sign")] },
      include: { doctor: { select: { userId: true } } },
    });
    if (!prescription) throw new ClinicalError("Prescription is not available in your data scope.");
    if (prescription.status !== "SIGNED") throw new ClinicalError("Only a signed prescription can be voided.");
    if (!canClinicallySign(user, prescription.doctor.userId)) throw new ClinicalError("Only the assigned doctor or primary Super Admin can void this signed prescription.");
    return tx.prescription.update({
      where: { id: prescription.id },
      data: { status: "VOIDED", voidedById: user.id, voidedAt: new Date(), voidReason: reason },
    });
  });
}

export async function deletePrescriptionDraft(user: AuthenticatedUser, prescriptionId: string) {
  return withSerializableRetry(async (tx) => {
    const prescription = await tx.prescription.findFirst({
      where: { AND: [{ id: prescriptionId }, prescriptionAccessWhere(user, "healthcare.prescriptions.prescription.edit")] },
      select: { id: true, code: true, version: true, status: true, appointmentId: true, patientId: true },
    });
    if (!prescription) throw new ClinicalError("Prescription is not available in your data scope.");
    if (prescription.status !== "DRAFT") {
      throw new ClinicalError("Only draft prescriptions can be deleted. Void signed prescriptions instead.");
    }
    await tx.prescription.delete({ where: { id: prescription.id } });
    return {
      id: prescription.id,
      code: prescription.code,
      version: prescription.version,
      appointmentId: prescription.appointmentId,
      patientId: prescription.patientId,
    };
  });
}
