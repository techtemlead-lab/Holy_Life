import { Prisma } from "@/generated/prisma/client";
import {
  appointmentConsumesCapacity,
  buildAppointmentSlots,
  buildOfflineChamberSessions,
  findOfflineChamberSession,
  findSlot,
  nextCapacitySlotNumber,
  nextFreePositiveSlotNumber,
  nextNonCapacitySlotNumber,
  type ConsultationModeValue,
} from "@/lib/appointments/availability";
import { generateAppointmentCode, generatePatientCode } from "@/lib/appointments/code";
import { nextAppointmentSerialNumber } from "@/lib/appointments/serial";
import { dateInputToUtc, nowMinutesInDhaka, todayInDhaka } from "@/lib/appointments/time";
import { db } from "@/lib/db";

export type CreateAppointmentInput = {
  doctorId: string;
  date: string;
  consultationMode?: ConsultationModeValue;
  startTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string | null;
  serviceType: string;
  reason: string | null;
  notes?: string | null;
  userId?: string | null;
  actorId?: string | null;
  source: "PUBLIC" | "ADMIN";
  initialStatus: "PENDING" | "CONFIRMED";
};

export class AppointmentBookingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppointmentBookingError";
  }
}

async function createWithinTransaction(tx: Prisma.TransactionClient, input: CreateAppointmentInput) {
  const appointmentDate = dateInputToUtc(input.date);
  const consultationMode: ConsultationModeValue = input.consultationMode ?? "OFFLINE";
  const doctor = await tx.doctorProfile.findFirst({
    where: { id: input.doctorId, status: "ACTIVE", department: { isActive: true } },
    include: {
      department: true,
      schedules: { where: { isActive: true } },
      availability: { where: { date: appointmentDate } },
      appointments: {
        where: { appointmentDate },
        select: { startTime: true, status: true, slotNumber: true, consultationMode: true, serialNumber: true },
      },
    },
  });
  if (!doctor) throw new AppointmentBookingError("The selected doctor is not available.");

  const nowDate = todayInDhaka();
  const nowMinutes = nowMinutesInDhaka();

  let resolvedStartTime: string;
  let resolvedEndTime: string;
  let targetCapacity: number;

  if (consultationMode === "OFFLINE") {
    const offlineSessions = buildOfflineChamberSessions({
      date: input.date,
      schedules: doctor.schedules,
      overrides: doctor.availability,
      bookings: doctor.appointments,
      nowDate,
      nowMinutes,
    });
    const chamber = findOfflineChamberSession(offlineSessions, input.startTime || null);
    if (!chamber || chamber.remaining <= 0) {
      throw new AppointmentBookingError("This doctor does not have an open offline chamber session for the selected date.");
    }
    resolvedStartTime = chamber.startTime;
    resolvedEndTime = chamber.endTime;
    targetCapacity = chamber.capacity;
  } else {
    const onlineSlots = buildAppointmentSlots({
      date: input.date,
      schedules: doctor.schedules,
      overrides: doctor.availability,
      bookings: doctor.appointments,
      mode: "ONLINE",
      nowDate,
      nowMinutes,
    });
    const slot = findSlot(onlineSlots, input.startTime);
    if (!slot || slot.available <= 0) {
      throw new AppointmentBookingError("The selected online time slot is no longer available. Choose another open slot.");
    }
    resolvedStartTime = slot.startTime;
    resolvedEndTime = slot.endTime;
    targetCapacity = slot.capacity;
  }

  const appointmentsAtTime = doctor.appointments.filter((appointment) => appointment.startTime === resolvedStartTime);
  // Positive slot numbers are confirmed capacity seats. Pending/history records use negative markers so they never reserve a seat.
  let slotNumber =
    input.initialStatus === "CONFIRMED"
      ? nextCapacitySlotNumber(appointmentsAtTime, targetCapacity)
      : nextNonCapacitySlotNumber(appointmentsAtTime);

  if (slotNumber === null && input.initialStatus === "CONFIRMED" && consultationMode === "ONLINE") {
    // Allow online slot seat when an offline chamber booking also starts at the same clock minute.
    const sameModeConfirmed = appointmentsAtTime.filter(
      (appointment) => appointment.consultationMode !== "OFFLINE" && appointmentConsumesCapacity(appointment.status),
    ).length;
    if (sameModeConfirmed < targetCapacity) {
      slotNumber = nextFreePositiveSlotNumber(appointmentsAtTime);
    }
  }
  if (slotNumber === null) throw new AppointmentBookingError("That appointment slot is already full.");

  if (input.initialStatus === "CONFIRMED") {
    const confirmedCount = appointmentsAtTime.filter((appointment) => {
      if (!appointmentConsumesCapacity(appointment.status)) return false;
      return consultationMode === "ONLINE" ? appointment.consultationMode !== "OFFLINE" : appointment.consultationMode === "OFFLINE";
    }).length;
    if (confirmedCount >= targetCapacity) throw new AppointmentBookingError("That appointment slot is already full.");
  }

  let patient = input.userId
    ? await tx.patientProfile.findUnique({ where: { userId: input.userId } })
    : await tx.patientProfile.findFirst({
        where: { phone: input.patientPhone, name: { equals: input.patientName, mode: "insensitive" }, status: "ACTIVE" },
        orderBy: { updatedAt: "desc" },
      });

  if (patient) {
    patient = await tx.patientProfile.update({
      where: { id: patient.id },
      data: {
        name: input.patientName,
        phone: input.patientPhone,
        email: input.patientEmail,
        ...(input.userId ? { userId: input.userId } : {}),
        status: "ACTIVE",
      },
    });
  } else {
    patient = await tx.patientProfile.create({
      data: {
        userId: input.userId ?? null,
        patientCode: generatePatientCode(),
        name: input.patientName,
        phone: input.patientPhone,
        email: input.patientEmail,
      },
    });
  }

  const serialNumber = await nextAppointmentSerialNumber(tx, doctor.id, appointmentDate);

  return tx.appointment.create({
    data: {
      code: generateAppointmentCode(appointmentDate),
      patientId: patient.id,
      userId: input.userId ?? null,
      doctorId: doctor.id,
      departmentId: doctor.departmentId,
      appointmentDate,
      startTime: resolvedStartTime,
      endTime: resolvedEndTime,
      slotNumber,
      serialNumber,
      consultationMode,
      serviceType: input.serviceType,
      reason: input.reason,
      notes: input.notes ?? null,
      patientName: input.patientName,
      patientPhone: input.patientPhone,
      patientEmail: input.patientEmail,
      status: input.initialStatus,
      source: input.source,
      fee: doctor.consultationFee,
      createdById: input.actorId ?? null,
      updatedById: input.actorId ?? null,
    },
    include: { doctor: true, department: true },
  });
}

export async function createAppointment(input: CreateAppointmentInput) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await db.$transaction((tx) => createWithinTransaction(tx, input), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof AppointmentBookingError) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code) && attempt < 3) {
        continue;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppointmentBookingError("Appointment availability changed while saving. Please try again.");
      }
      throw error;
    }
  }
  throw new AppointmentBookingError("The appointment could not be saved. Please try again.");
}
