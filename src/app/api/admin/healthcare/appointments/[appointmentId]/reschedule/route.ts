import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appointmentRedirect } from "@/lib/appointments/api";
import { appointmentAccessWhere } from "@/lib/appointments/access";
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
import { nextAppointmentSerialNumber } from "@/lib/appointments/serial";
import {
  addMinutes,
  formatDisplayTime,
  isDateInput,
  isTimeValue,
  timeToMinutes,
  todayInDhaka,
  utcDateToInput,
} from "@/lib/appointments/time";
import { formText } from "@/lib/appointments/validation";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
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
    if (!session || !hasPermission(session.user, "healthcare.appointments.appointment.reschedule")) {
      return appointmentRedirect(request, path, "error", "Appointment reschedule permission is required.");
    }
    const form = await readForm(request);
    const submittedDate = formText(form, "date", 10);
    const selectedSlotTime = formText(form, "startTime", 5);
    const customStartTime = formText(form, "customStartTime", 5);
    const customEndTime = formText(form, "customEndTime", 5);
    const requestedModeRaw = formText(form, "consultationMode", 20).toUpperCase();

    if (submittedDate && !isDateInput(submittedDate)) {
      return appointmentRedirect(request, path, "error", "Invalid appointment date.");
    }
    if (customStartTime && !isTimeValue(customStartTime)) {
      return appointmentRedirect(request, path, "error", "Enter a valid custom rewrite start time (HH:MM).");
    }
    if (customEndTime && (!isTimeValue(customEndTime) || (customStartTime && timeToMinutes(customEndTime) <= timeToMinutes(customStartTime)))) {
      return appointmentRedirect(request, path, "error", "Custom end time must be after custom start time.");
    }

    let updated: {
      appointmentDate: Date;
      startTime: string;
      endTime: string;
      consultationMode: ConsultationModeValue;
      userId: string | null;
      patientEmail: string | null;
      code: string;
      serialNumber: number | null;
    } | null = null;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        updated = await db.$transaction(async (tx) => {
          const current = await tx.appointment.findFirst({
            where: { AND: [{ id: appointmentId }, appointmentAccessWhere(session.user, "healthcare.appointments.appointment.reschedule")] },
          });
          if (!current) throw new AppointmentRescheduleError("NOT_FOUND", "Appointment not found.");
          if (!["PENDING", "CONFIRMED"].includes(current.status)) {
            throw new AppointmentRescheduleError("FINAL_STATUS", "Only pending or confirmed appointments can be rescheduled.");
          }

          const currentDateStr = utcDateToInput(current.appointmentDate);
          if (submittedDate && submittedDate !== currentDateStr) {
            throw new AppointmentRescheduleError(
              "SLOT_UNAVAILABLE",
              "Only appointment time can be changed; the appointment date cannot be modified.",
            );
          }
          if (currentDateStr < todayInDhaka()) {
            throw new AppointmentRescheduleError("FINAL_STATUS", "Past appointments cannot have their time changed.");
          }

          const effectiveDate = currentDateStr;
          const appointmentDate = current.appointmentDate;
          const targetMode: ConsultationModeValue =
            requestedModeRaw === "ONLINE" || requestedModeRaw === "OFFLINE"
              ? requestedModeRaw
              : current.consultationMode;

          const doctor = await tx.doctorProfile.findUnique({
            where: { id: current.doctorId },
            include: {
              schedules: { where: { isActive: true } },
              availability: { where: { date: appointmentDate } },
              appointments: {
                where: { appointmentDate, id: { not: current.id } },
                select: { startTime: true, status: true, slotNumber: true, consultationMode: true, serialNumber: true },
              },
            },
          });
          if (!doctor || doctor.status !== "ACTIVE") {
            throw new AppointmentRescheduleError("DOCTOR_UNAVAILABLE", "The doctor is no longer available.");
          }

          let nextStartTime: string;
          let nextEndTime: string;
          let targetCapacity = 1;

          if (customStartTime) {
            nextStartTime = customStartTime;
            const currentDuration = Math.max(15, Math.min(240, timeToMinutes(current.endTime) - timeToMinutes(current.startTime) || 30));
            nextEndTime = customEndTime || addMinutes(customStartTime, currentDuration);
            targetCapacity = targetMode === "OFFLINE" ? 50 : 1;
          } else if (targetMode === "OFFLINE") {
            const offlineSessions = buildOfflineChamberSessions({
              date: effectiveDate,
              schedules: doctor.schedules,
              overrides: doctor.availability,
              bookings: doctor.appointments,
            });
            const chamber = findOfflineChamberSession(offlineSessions, selectedSlotTime || null);
            if (!chamber || chamber.remaining <= 0) {
              throw new AppointmentRescheduleError(
                "SLOT_UNAVAILABLE",
                "No open offline chamber session on this date. Use custom time rewrite to set a specific time.",
              );
            }
            nextStartTime = chamber.startTime;
            nextEndTime = chamber.endTime;
            targetCapacity = chamber.capacity;
          } else {
            if (!isTimeValue(selectedSlotTime)) {
              throw new AppointmentRescheduleError(
                "SLOT_UNAVAILABLE",
                "Select an available online slot or enter a custom rewrite time.",
              );
            }
            const slots = buildAppointmentSlots({
              date: effectiveDate,
              schedules: doctor.schedules,
              overrides: doctor.availability,
              bookings: doctor.appointments,
              mode: "ONLINE",
            });
            const slot = findSlot(slots, selectedSlotTime);
            if (!slot || slot.available <= 0) {
              throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "The selected slot is no longer available.");
            }
            nextStartTime = slot.startTime;
            nextEndTime = slot.endTime;
            targetCapacity = slot.capacity;
          }

          const appointmentsAtTime = doctor.appointments.filter((item) => item.startTime === nextStartTime);
          let slotNumber: number | null = appointmentConsumesCapacity(current.status)
            ? customStartTime
              ? nextFreePositiveSlotNumber(appointmentsAtTime)
              : nextCapacitySlotNumber(appointmentsAtTime, targetCapacity)
            : nextNonCapacitySlotNumber(appointmentsAtTime);

          if (slotNumber === null && appointmentConsumesCapacity(current.status)) {
            slotNumber = nextFreePositiveSlotNumber(appointmentsAtTime);
          }
          if (slotNumber === null) {
            throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "The selected slot is no longer available.");
          }

          const sameQueueDate = utcDateToInput(current.appointmentDate) === effectiveDate;
          const serialNumber =
            sameQueueDate && current.serialNumber
              ? current.serialNumber
              : await nextAppointmentSerialNumber(tx, current.doctorId, appointmentDate, current.id);

          return tx.appointment.update({
            where: { id: current.id },
            data: {
              appointmentDate,
              startTime: nextStartTime,
              endTime: nextEndTime,
              slotNumber,
              serialNumber,
              consultationMode: targetMode,
              status: current.status,
              updatedById: session.user.id,
              checkedInAt: null,
              consultationStartedAt: null,
            },
            select: {
              appointmentDate: true,
              startTime: true,
              endTime: true,
              consultationMode: true,
              userId: true,
              patientEmail: true,
              code: true,
              serialNumber: true,
            },
          });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (error instanceof AppointmentRescheduleError) throw error;
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code) && attempt < 3) continue;
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
          throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "Appointment availability changed while updating time. Refresh and try again.");
        }
        throw error;
      }
    }
    if (!updated) throw new AppointmentRescheduleError("SLOT_UNAVAILABLE", "Appointment time could not be updated.");
    const effectiveDateStr = utcDateToInput(updated.appointmentDate);
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "Appointment",
      targetId: appointmentId,
      metadata: {
        date: effectiveDateStr,
        startTime: updated.startTime,
        endTime: updated.endTime,
        consultationMode: updated.consultationMode,
        customRewrite: Boolean(customStartTime),
        action: "RESCHEDULE",
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    if (updated.userId || updated.patientEmail) {
      await createDashboardNotification({
        userId: updated.userId,
        fallbackEmail: updated.patientEmail,
        dedupeKey: `appointment:${appointmentId}:rescheduled:${effectiveDateStr}:${updated.startTime}`,
        kind: "INFO",
        department: "HEALTHCARE",
        title: "Appointment rescheduled",
        message: `${updated.code} · ${effectiveDateStr} · ${formatDisplayTime(updated.startTime)}–${formatDisplayTime(updated.endTime)}`,
        href: `/dashboard/healthcare/appointments/${appointmentId}`,
      });
    }
    return appointmentRedirect(
      request,
      path,
      "success",
      `Appointment time updated to ${formatDisplayTime(updated.startTime)}–${formatDisplayTime(updated.endTime)} (${updated.consultationMode === "ONLINE" ? "Online Video" : "Offline Chamber"}).`,
    );
  } catch (error) {
    if (error instanceof AppointmentRescheduleError) return appointmentRedirect(request, path, "error", error.message);
    console.error("Appointment reschedule failed", error);
    return appointmentRedirect(request, path, "error", "Appointment time could not be updated.");
  }
}
