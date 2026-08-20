import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appointmentRedirect } from "@/lib/appointments/api";
import { appointmentAccessWhere } from "@/lib/appointments/access";
import {
  buildAppointmentSlots,
  findSlot,
  nextCapacitySlotNumber,
  nextNonCapacitySlotNumber,
} from "@/lib/appointments/availability";
import { nextAppointmentSerialNumber } from "@/lib/appointments/serial";
import { dateInputToUtc, isDateInput, isTimeValue, todayInDhaka } from "@/lib/appointments/time";
import { formText } from "@/lib/appointments/validation";
import { db } from "@/lib/db";

class AppointmentRescheduleError extends Error {
  constructor(readonly code: "NOT_FOUND" | "FINAL_STATUS" | "DOCTOR_UNAVAILABLE" | "SLOT_UNAVAILABLE", message: string) {
    super(message);
    this.name = "AppointmentRescheduleError";
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ appointmentId: string }> }): Promise<NextResponse> {
  const { appointmentId } = await params;
  const path = `/admin/healthcare/appointments/${appointmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.appointments.appointment.reschedule")) return appointmentRedirect(request, path, "error", "Appointment reschedule permission is required.");
    const form = await readForm(request);
    const date = formText(form, "date", 10);
    const startTime = formText(form, "startTime", 5);
    if (!isDateInput(date) || date < todayInDhaka() || !isTimeValue(startTime)) return appointmentRedirect(request, path, "error", "Select a valid future date and available time.");

    let updated: { appointmentDate: Date; startTime: string } | null = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        updated = await db.$transaction(async (tx) => {
          const current = await tx.appointment.findFirst({ where: { AND: [{ id: appointmentId }, appointmentAccessWhere(session.user, "healthcare.appointments.appointment.reschedule")] } });
          if (!current) throw new AppointmentRescheduleError("NOT_FOUND", "Appointment not found.");
          if (!["PENDING", "CONFIRMED"].includes(current.status)) throw new AppointmentRescheduleError("FINAL_STATUS", "Only pending or confirmed appointments can be rescheduled.");
          const appointmentDate = dateInputToUtc(date);
          const doctor = await tx.doctorProfile.findUnique({
            where: { id: current.doctorId },
            include: {
              schedules: { where: { isActive: true } },
              availability: { where: { date: appointmentDate } },
              appointments: { where: { appointmentDate, id: { not: current.id } }, select: { startTime: true, status: true, slotNumber: true } },
            },
          });
          if (!doctor || doctor.status !== "ACTIVE") throw new AppointmentRescheduleError("DOCTOR_UNAVAILABLE", "The doctor is no longer available.");
          const slots = buildAppointmentSlots({ date, schedules: doctor.schedules, overrides: doctor.availability, bookings: doctor.appointments });
          const slot = findSlot(slots, startTime);
          if (!slot || slot.available <= 0) throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "The selected slot is no longer available.");
          const appointmentsAtTime = doctor.appointments.filter((item) => item.startTime === startTime);
          const slotNumber = current.status === "CONFIRMED"
            ? nextCapacitySlotNumber(appointmentsAtTime, slot.capacity)
            : nextNonCapacitySlotNumber(appointmentsAtTime);
          if (slotNumber === null) throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "The selected slot is no longer available.");
          const sameQueueDate = current.appointmentDate.getTime() === appointmentDate.getTime();
          const serialNumber =
            sameQueueDate && current.serialNumber
              ? current.serialNumber
              : await nextAppointmentSerialNumber(tx, current.doctorId, appointmentDate, current.id);
          return tx.appointment.update({
            where: { id: current.id },
            data: {
              appointmentDate,
              startTime: slot.startTime,
              endTime: slot.endTime,
              slotNumber,
              serialNumber,
              status: current.status,
              updatedById: session.user.id,
              checkedInAt: null,
              consultationStartedAt: null,
            },
            select: { appointmentDate: true, startTime: true },
          });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (error instanceof AppointmentRescheduleError) throw error;
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code) && attempt < 3) continue;
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
          throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "Appointment availability changed while rescheduling. Refresh and try again.");
        }
        throw error;
      }
    }
    if (!updated) throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "Appointment could not be rescheduled.");
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "HEALTHCARE", targetType: "Appointment", targetId: appointmentId, metadata: { date, startTime, action: "RESCHEDULE" }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return appointmentRedirect(request, path, "success", `Appointment rescheduled to ${updated.appointmentDate.toISOString().slice(0, 10)} at ${updated.startTime}.`);
  } catch (error) {
    if (error instanceof AppointmentRescheduleError) return appointmentRedirect(request, path, "error", error.message);
    console.error("Appointment reschedule failed", error);
    return appointmentRedirect(request, path, "error", "Appointment could not be rescheduled.");
  }
}
