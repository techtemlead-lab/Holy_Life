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
import { APPOINTMENT_STATUSES, canTransitionAppointment, type AppointmentStatusValue } from "@/lib/appointments/status";
import { utcDateToInput } from "@/lib/appointments/time";
import { formLongText, formText } from "@/lib/appointments/validation";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";

const PERMISSION_BY_STATUS: Partial<Record<AppointmentStatusValue, string>> = {
  CONFIRMED: "healthcare.appointments.appointment.confirm",
  CHECKED_IN: "healthcare.appointments.appointment.edit",
  IN_CONSULTATION: "healthcare.appointments.appointment.edit",
  COMPLETED: "healthcare.appointments.appointment.complete",
  CANCELLED: "healthcare.appointments.appointment.cancel",
  NO_SHOW: "healthcare.appointments.appointment.edit",
};

class AppointmentStatusUpdateError extends Error {
  constructor(
    readonly code: "NOT_FOUND" | "INVALID_TRANSITION" | "SLOT_FULL",
    message: string,
  ) {
    super(message);
    this.name = "AppointmentStatusUpdateError";
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ appointmentId: string }> }): Promise<NextResponse> {
  const { appointmentId } = await params;
  const path = `/admin/healthcare/appointments/${appointmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return appointmentRedirect(request, path, "error", "Sign in is required.");
    const form = await readForm(request);
    const statusRaw = formText(form, "status", 30) as AppointmentStatusValue;
    if (!APPOINTMENT_STATUSES.includes(statusRaw)) return appointmentRedirect(request, path, "error", "Invalid appointment status.");
    const permission = PERMISSION_BY_STATUS[statusRaw] ?? "healthcare.appointments.appointment.edit";
    if (!hasPermission(session.user, permission)) return appointmentRedirect(request, path, "error", "You do not have permission for this status change.");
    const cancellationReason = formLongText(form, "cancellationReason", 500) || null;
    if (statusRaw === "CANCELLED" && !cancellationReason) return appointmentRedirect(request, path, "error", "Enter a cancellation reason before cancelling.");

    let result:
      | {
          appointment: { userId: string | null; code: string; status: AppointmentStatusValue };
          from: AppointmentStatusValue;
        }
      | null = null;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        result = await db.$transaction(
          async (tx) => {
            const current = await tx.appointment.findFirst({
              where: { AND: [{ id: appointmentId }, appointmentAccessWhere(session.user, permission)] },
            });
            if (!current) throw new AppointmentStatusUpdateError("NOT_FOUND", "Appointment not found.");
            if (!canTransitionAppointment(current.status, statusRaw)) {
              throw new AppointmentStatusUpdateError(
                "INVALID_TRANSITION",
                `Cannot move an appointment from ${current.status} to ${statusRaw}.`,
              );
            }

            let slotNumber = current.slotNumber;
            if (statusRaw === "CONFIRMED" && current.status === "PENDING") {
              const date = utcDateToInput(current.appointmentDate);
              const doctor = await tx.doctorProfile.findUnique({
                where: { id: current.doctorId },
                include: {
                  schedules: { where: { isActive: true } },
                  availability: { where: { date: current.appointmentDate } },
                  appointments: {
                    where: { appointmentDate: current.appointmentDate, id: { not: current.id } },
                    select: { startTime: true, status: true, slotNumber: true },
                  },
                },
              });
              if (!doctor || doctor.status !== "ACTIVE") {
                throw new AppointmentStatusUpdateError("SLOT_FULL", "The doctor is no longer available for this appointment.");
              }
              const slots = buildAppointmentSlots({
                date,
                schedules: doctor.schedules,
                overrides: doctor.availability,
                bookings: doctor.appointments,
              });
              const slot = findSlot(slots, current.startTime);
              if (!slot || slot.available <= 0) {
                throw new AppointmentStatusUpdateError(
                  "SLOT_FULL",
                  "This slot is already full. Reschedule this request before confirming it.",
                );
              }
              const appointmentsAtTime = doctor.appointments.filter((appointment) => appointment.startTime === current.startTime);
              const reservedSlotNumber = nextCapacitySlotNumber(appointmentsAtTime, slot.capacity);
              if (reservedSlotNumber === null) {
                throw new AppointmentStatusUpdateError(
                  "SLOT_FULL",
                  "This slot is already full. Reschedule this request before confirming it.",
                );
              }
              slotNumber = reservedSlotNumber;
            } else if (statusRaw === "CANCELLED" || statusRaw === "NO_SHOW") {
              const otherAppointments = await tx.appointment.findMany({
                where: {
                  doctorId: current.doctorId,
                  appointmentDate: current.appointmentDate,
                  startTime: current.startTime,
                  id: { not: current.id },
                },
                select: { slotNumber: true },
              });
              slotNumber = nextNonCapacitySlotNumber(otherAppointments);
            }

            const now = new Date();
            const updated = await tx.appointment.update({
              where: { id: appointmentId },
              data: {
                status: statusRaw,
                slotNumber,
                updatedById: session.user.id,
                ...(statusRaw === "CHECKED_IN" ? { checkedInAt: now } : {}),
                ...(statusRaw === "IN_CONSULTATION" ? { consultationStartedAt: now } : {}),
                ...(statusRaw === "COMPLETED" ? { completedAt: now } : {}),
                ...(statusRaw === "CANCELLED" ? { cancelledAt: now, cancellationReason } : {}),
              },
              select: { userId: true, code: true, status: true },
            });

            return { appointment: updated, from: current.status };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        break;
      } catch (error) {
        if (error instanceof AppointmentStatusUpdateError) throw error;
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code) && attempt < 3) {
          continue;
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
          throw new AppointmentStatusUpdateError(
            "SLOT_FULL",
            "Appointment capacity changed while confirming. Refresh the appointment and try again.",
          );
        }
        throw error;
      }
    }

    if (!result) throw new AppointmentStatusUpdateError("NOT_FOUND", "Appointment not found.");
    await writeAuditLog({ actorId: session.user.id, action: "STATUS_CHANGE", department: "HEALTHCARE", targetType: "Appointment", targetId: appointmentId, metadata: { from: result.from, to: statusRaw, cancellationReason }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    await createDashboardNotification({ userId: result.appointment.userId, dedupeKey: `appointment:${appointmentId}:status:${statusRaw}`, kind: statusRaw === "CANCELLED" ? "WARNING" : statusRaw === "COMPLETED" ? "SUCCESS" : "INFO", department: "HEALTHCARE", title: `Appointment ${statusRaw.replaceAll("_", " ").toLowerCase()}`, message: result.appointment.code, href: `/dashboard/healthcare/appointments/${appointmentId}` });
    return appointmentRedirect(request, path, "success", `Appointment status changed to ${statusRaw.replaceAll("_", " ").toLowerCase()}.`);
  } catch (error) {
    if (error instanceof AppointmentStatusUpdateError) {
      const destination = error.code === "NOT_FOUND" ? "/admin/healthcare/appointments" : path;
      return appointmentRedirect(request, destination, "error", error.message);
    }
    console.error("Appointment status update failed", error);
    return appointmentRedirect(request, path, "error", "Appointment status could not be updated.");
  }
}
