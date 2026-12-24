import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { isDoctorRecordingAllowed } from "@/lib/consultation/recordings-service";
import { db } from "@/lib/db";

export const JOINABLE_CONSULTATION_STATUSES = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
] as const;

export type ConsultationRole = "doctor" | "patient";

export type ConsultationAuthorizationResult =
  | { status: "NOT_FOUND" }
  | { status: "FORBIDDEN"; returnHref: string }
  | { status: "NOT_ONLINE"; appointmentCode: string; returnHref: string }
  | {
      status: "NOT_ACTIVE";
      appointmentCode: string;
      appointmentStatus: string;
      returnHref: string;
    }
  | {
      status: "AUTHORIZED";
      roomId: string;
      appointmentCode: string;
      doctorId: string;
      canRecord: boolean;
      role: ConsultationRole;
      selfUserId: string;
      selfName: string;
      peerName: string;
      peerRole: ConsultationRole;
      specialty: string;
      departmentName: string;
      dateLabel: string;
      timeLabel: string;
      returnHref: string;
      doctorPatientChartHref: string | null;
    };

export function isConsultationVideoJoinable(appointment: {
  consultationMode: string;
  status: string;
}): boolean {
  return (
    appointment.consultationMode === "ONLINE" &&
    (JOINABLE_CONSULTATION_STATUSES as readonly string[]).includes(appointment.status)
  );
}

export async function authorizeConsultationRoom(
  rawRoomId: string,
  user: AuthenticatedUser,
): Promise<ConsultationAuthorizationResult> {
  const roomKey = rawRoomId.trim().slice(0, 128);
  const isStaff = user.isSuperAdmin || user.roles.some((r) => r.isAdminRole);
  const defaultReturn = isStaff ? "/admin/healthcare/appointments/all" : "/dashboard/healthcare/appointments";

  if (!roomKey) return { status: "NOT_FOUND" };

  const appointment = await db.appointment.findFirst({
    where: {
      OR: [{ id: roomKey }, { code: roomKey }],
    },
    select: {
      id: true,
      code: true,
      userId: true,
      patientName: true,
      status: true,
      consultationMode: true,
      appointmentDate: true,
      startTime: true,
      endTime: true,
      patient: {
        select: {
          id: true,
          userId: true,
          name: true,
        },
      },
      doctor: {
        select: {
          id: true,
          userId: true,
          name: true,
          specialization: true,
          department: { select: { name: true } },
        },
      },
    },
  });

  if (!appointment) return { status: "NOT_FOUND" };

  const isAssignedDoctor = Boolean(appointment.doctor.userId && appointment.doctor.userId === user.id);
  const isAssignedPatient =
    Boolean(appointment.userId && appointment.userId === user.id) ||
    Boolean(appointment.patient.userId && appointment.patient.userId === user.id);

  if (!isAssignedDoctor && !isAssignedPatient) {
    return { status: "FORBIDDEN", returnHref: defaultReturn };
  }

  const role: ConsultationRole = isAssignedDoctor ? "doctor" : "patient";
  const returnHref =
    role === "doctor"
      ? `/admin/healthcare/appointments/${appointment.id}`
      : `/dashboard/healthcare/appointments/${appointment.id}`;

  if (appointment.consultationMode !== "ONLINE") {
    return {
      status: "NOT_ONLINE",
      appointmentCode: appointment.code,
      returnHref,
    };
  }

  if (!isConsultationVideoJoinable(appointment)) {
    return {
      status: "NOT_ACTIVE",
      appointmentCode: appointment.code,
      appointmentStatus: appointment.status,
      returnHref,
    };
  }

  const canRecord = await isDoctorRecordingAllowed(appointment.doctor.id);

  return {
    status: "AUTHORIZED",
    roomId: appointment.id,
    appointmentCode: appointment.code,
    doctorId: appointment.doctor.id,
    canRecord,
    role,
    selfUserId: user.id,
    selfName: role === "doctor" ? appointment.doctor.name : appointment.patientName || appointment.patient.name,
    peerName: role === "doctor" ? appointment.patientName || appointment.patient.name : appointment.doctor.name,
    peerRole: role === "doctor" ? "patient" : "doctor",
    specialty: appointment.doctor.specialization,
    departmentName: appointment.doctor.department.name,
    dateLabel: formatDisplayDate(appointment.appointmentDate),
    timeLabel: `${formatDisplayTime(appointment.startTime)}–${formatDisplayTime(appointment.endTime)}`,
    returnHref,
    doctorPatientChartHref:
      role === "doctor" ? `/admin/healthcare/patients/${appointment.patient.id}?tab=prescription` : null,
  };
}

export type ConsultationParticipantResult =
  | { status: "NOT_FOUND" }
  | { status: "FORBIDDEN" }
  | {
      status: "AUTHORIZED";
      roomId: string;
      appointmentCode: string;
      doctorId: string;
      canRecord: boolean;
      role: ConsultationRole;
      selfUserId: string;
      selfName: string;
    };

/**
 * Authorizes an assigned doctor or patient regardless of appointment status so
 * recordings can still be listed, streamed, downloaded, or deleted after a visit ends.
 */
export async function authorizeConsultationParticipant(
  rawRoomId: string,
  user: AuthenticatedUser,
): Promise<ConsultationParticipantResult> {
  const roomKey = rawRoomId.trim().slice(0, 128);
  if (!roomKey) return { status: "NOT_FOUND" };

  const appointment = await db.appointment.findFirst({
    where: {
      OR: [{ id: roomKey }, { code: roomKey }],
    },
    select: {
      id: true,
      code: true,
      userId: true,
      patientName: true,
      patient: { select: { userId: true, name: true } },
      doctor: { select: { id: true, userId: true, name: true } },
    },
  });

  if (!appointment) return { status: "NOT_FOUND" };

  const isAssignedDoctor = Boolean(appointment.doctor.userId && appointment.doctor.userId === user.id);
  const isAssignedPatient =
    Boolean(appointment.userId && appointment.userId === user.id) ||
    Boolean(appointment.patient.userId && appointment.patient.userId === user.id);

  if (!isAssignedDoctor && !isAssignedPatient) {
    return { status: "FORBIDDEN" };
  }

  const role: ConsultationRole = isAssignedDoctor ? "doctor" : "patient";
  const canRecord = await isDoctorRecordingAllowed(appointment.doctor.id);
  return {
    status: "AUTHORIZED",
    roomId: appointment.id,
    appointmentCode: appointment.code,
    doctorId: appointment.doctor.id,
    canRecord,
    role,
    selfUserId: user.id,
    selfName: role === "doctor" ? appointment.doctor.name : appointment.patientName || appointment.patient.name,
  };
}
