import type { PrescriptionPrintViewData } from "@/components/clinical/prescription-print-view";
import { formatDisplayTime } from "@/lib/appointments/time";
import { normalizePrescriptionTemplate } from "@/lib/clinical/prescription-templates";

export type PrescriptionForPrintData = {
  code: string;
  version: number;
  status: string;
  diagnosis: string | null;
  notes?: string | null;
  advice: string | null;
  lifestyleAdvice: string | null;
  dietAdvice: string | null;
  exerciseAdvice: string | null;
  investigationAdvice: string | null;
  templateKey?: string | null;
  followUpDate: Date | null;
  signedAt: Date | null;
  patient: {
    name: string;
    patientCode: string;
    phone?: string | null;
    address?: string | null;
    dateOfBirth?: Date | null;
  };
  doctor: {
    code?: string | null;
    name: string;
    nameBn?: string | null;
    designation?: string | null;
    designationBn?: string | null;
    specialization: string;
    specializationBn?: string | null;
    qualifications?: string | null;
    qualificationsBn?: string | null;
    roomLabel?: string | null;
    roomLabelBn?: string | null;
    location?: string | null;
    locationBn?: string | null;
    phone?: string | null;
    logoUrl?: string | null;
    department?: { name: string } | null;
    schedules?: Array<{ startTime: string; endTime: string }> | null;
  };
  appointment: {
    code: string;
    appointmentDate: Date;
    clinicalEncounter?: { symptoms?: string | null; clinicalNotes?: string | null } | null;
  };
  items: Array<{
    id: string;
    medicineName: string;
    genericName: string | null;
    strength: string | null;
    dose: string;
    route: string | null;
    frequency: string;
    duration: string;
    quantity: string | null;
    instructions: string | null;
  }>;
  signedBy?: { name: string } | null;
};

export function computeAgeLabel(dateOfBirth: Date | null | undefined): string | null {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return null;
  return months > 0 && years < 12 ? `${years} Y ${months} M` : `${years} Y`;
}

export function formatVisitingHours(
  schedules: Array<{ startTime: string; endTime: string }> | null | undefined,
): string {
  if (!schedules || schedules.length === 0) return "বিকাল ৩টা - রাত ৯টা";
  const earliest = schedules[0]?.startTime;
  const latest = schedules.reduce(
    (max, item) => (item.endTime > max ? item.endTime : max),
    schedules[0]?.endTime ?? "",
  );
  if (!earliest || !latest) return "বিকাল ৩টা - রাত ৯টা";
  try {
    return `${formatDisplayTime(earliest)} - ${formatDisplayTime(latest)}`;
  } catch {
    return `${earliest} - ${latest}`;
  }
}

export function buildPrescriptionPrintViewData(
  prescription: PrescriptionForPrintData,
  options?: { logoUrl?: string | null },
): PrescriptionPrintViewData {
  const signedAtLabel = prescription.signedAt
    ? prescription.signedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })
    : null;

  return {
    code: prescription.code,
    version: prescription.version,
    status: prescription.status,
    diagnosis: prescription.diagnosis,
    notes: prescription.notes ?? null,
    advice: prescription.advice,
    lifestyleAdvice: prescription.lifestyleAdvice,
    dietAdvice: prescription.dietAdvice,
    exerciseAdvice: prescription.exerciseAdvice,
    investigationAdvice: prescription.investigationAdvice,
    templateKey: normalizePrescriptionTemplate(prescription.templateKey),
    followUpDate: prescription.followUpDate?.toISOString() ?? null,
    signedAtLabel,
    signedByName: prescription.signedBy?.name ?? prescription.doctor.name,
    visitDateIso: prescription.appointment.appointmentDate.toISOString(),
    appointmentCode: prescription.appointment.code,
    symptoms: prescription.appointment.clinicalEncounter?.symptoms ?? null,
    clinicalNotes: prescription.appointment.clinicalEncounter?.clinicalNotes ?? null,
    doctor: {
      code: prescription.doctor.code ?? null,
      name: prescription.doctor.name,
      nameBn: prescription.doctor.nameBn ?? null,
      designation: prescription.doctor.designation ?? null,
      designationBn: prescription.doctor.designationBn ?? null,
      specialization: prescription.doctor.specialization,
      specializationBn: prescription.doctor.specializationBn ?? null,
      qualifications: prescription.doctor.qualifications ?? null,
      qualificationsBn: prescription.doctor.qualificationsBn ?? null,
      roomLabel: prescription.doctor.roomLabel ?? null,
      roomLabelBn: prescription.doctor.roomLabelBn ?? null,
      location: prescription.doctor.location ?? null,
      locationBn: prescription.doctor.locationBn ?? null,
      phone: prescription.doctor.phone ?? null,
      logoUrl: options?.logoUrl ?? prescription.doctor.logoUrl ?? null,
      departmentName: prescription.doctor.department?.name ?? null,
      visitingHours: formatVisitingHours(prescription.doctor.schedules),
    },
    patient: {
      name: prescription.patient.name,
      patientCode: prescription.patient.patientCode,
      phone: prescription.patient.phone ?? null,
      address: prescription.patient.address ?? null,
      ageLabel: computeAgeLabel(prescription.patient.dateOfBirth),
    },
    items: prescription.items.map((item) => ({
      id: item.id,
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
  };
}
