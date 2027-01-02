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
} from "@/lib/appointments/availability";
import {
  APPOINTMENT_STATUSES,
  canTransitionAppointment,
  requiredPermissionForAppointmentStatus,
  type AppointmentStatusValue,
} from "@/lib/appointments/status";
import { utcDateToInput } from "@/lib/appointments/time";
import {
  formLongText,
  formText,
  meetingPlatformLabel,
  readOnlineConsultationChannel,
  validateMeetingUrl,
} from "@/lib/appointments/validation";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";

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
  const defaultPath = `/admin/healthcare/appointments/${appointmentId}`;
  let path = defaultPath;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return appointmentRedirect(request, path, "error", "Sign in is required.");
    const form = await readForm(request);
    const rawReturnTo = formText(form, "returnTo", 300);
    if (rawReturnTo.startsWith("/admin/healthcare/appointments") && !rawReturnTo.startsWith("//")) {
      path = rawReturnTo;
    }
    const statusRaw = formText(form, "status", 30) as AppointmentStatusValue;
    if (!APPOINTMENT_STATUSES.includes(statusRaw)) return appointmentRedirect(request, path, "error", "Invalid appointment status.");
    const permission = requiredPermissionForAppointmentStatus(statusRaw);
    if (!hasPermission(session.user, permission)) return appointmentRedirect(request, path, "error", "You do not have permission for this status change.");
    const cancellationReason = formLongText(form, "cancellationReason", 500) || null;
    if (statusRaw === "CANCELLED" && !cancellationReason) return appointmentRedirect(request, path, "error", "Enter a cancellation reason before cancelling.");

    const hasMeetingField = form.has("meetingUrl");
    const consultationChannel = readOnlineConsultationChannel(formText(form, "consultationChannel", 30));
    const isExternalChannel = consultationChannel !== null && consultationChannel !== "IN_APP";
    const rawMeetingUrl = formText(form, "meetingUrl", 500);
    const meetingNotes = formLongText(form, "meetingNotes", 500) || null;
    const validatedMeeting =
      statusRaw === "CONFIRMED"
        ? isExternalChannel
          ? validateMeetingUrl(rawMeetingUrl, { required: true, channel: consultationChannel })
          : consultationChannel === "IN_APP"
            ? { valid: true, value: null as string | null }
            : hasMeetingField
              ? validateMeetingUrl(rawMeetingUrl)
              : { valid: true, value: null as string | null }
        : { valid: true, value: null as string | null };
    if (!validatedMeeting.valid) {
      return appointmentRedirect(
        request,
        path,
        "error",
        validatedMeeting.error ?? "Enter a valid https:// Zoom, Google Meet, WhatsApp, or meeting link.",
      );
    }

    let result:
      | {
          appointment: {
            userId: string | null;
            patientEmail: string | null;
            code: string;
            status: AppointmentStatusValue;
            consultationMode: "OFFLINE" | "ONLINE";
            meetingUrl: string | null;
          };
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
                    select: { startTime: true, status: true, slotNumber: true, consultationMode: true, serialNumber: true },
                  },
                },
              });
              if (!doctor || doctor.status !== "ACTIVE") {
                throw new AppointmentStatusUpdateError("SLOT_FULL", "The doctor is no longer available for this appointment.");
              }
              const appointmentsAtTime = doctor.appointments.filter((appointment) => appointment.startTime === current.startTime);

              if (current.consultationMode === "OFFLINE") {
                const offlineSessions = buildOfflineChamberSessions({
                  date,
                  schedules: doctor.schedules,
                  overrides: doctor.availability,
                  bookings: doctor.appointments,
                });
                const chamber = findOfflineChamberSession(offlineSessions, current.startTime);
                if (chamber && chamber.remaining <= 0) {
                  throw new AppointmentStatusUpdateError(
                    "SLOT_FULL",
                    "This chamber session is already full. Reschedule this request before confirming it.",
                  );
                }
                const targetCapacity = chamber?.capacity ?? 50;
                const reservedSlotNumber =
                  nextCapacitySlotNumber(appointmentsAtTime, targetCapacity) ?? nextFreePositiveSlotNumber(appointmentsAtTime);
                slotNumber = reservedSlotNumber;
              } else {
                const slots = buildAppointmentSlots({
                  date,
                  schedules: doctor.schedules,
                  overrides: doctor.availability,
                  bookings: doctor.appointments,
                  mode: "ONLINE",
                });
                const slot = findSlot(slots, current.startTime);
                if (!slot) {
                  const sameTimeOnlineConfirmed = appointmentsAtTime.filter(
                    (appointment) => appointment.consultationMode !== "OFFLINE" && appointmentConsumesCapacity(appointment.status),
                  ).length;
                  if (sameTimeOnlineConfirmed > 0) {
                    throw new AppointmentStatusUpdateError(
                      "SLOT_FULL",
                      "This slot is already full. Reschedule this request before confirming it.",
                    );
                  }
                  slotNumber = nextFreePositiveSlotNumber(appointmentsAtTime);
                } else {
                  if (slot.available <= 0) {
                    throw new AppointmentStatusUpdateError(
                      "SLOT_FULL",
                      "This slot is already full. Reschedule this request before confirming it.",
                    );
                  }
                  let reservedSlotNumber = nextCapacitySlotNumber(appointmentsAtTime, slot.capacity);
                  if (reservedSlotNumber === null) {
                    reservedSlotNumber = nextFreePositiveSlotNumber(appointmentsAtTime);
                  }
                  slotNumber = reservedSlotNumber;
                }
              }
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

            const shouldUpdateMeeting =
              statusRaw === "CONFIRMED" &&
              current.consultationMode === "ONLINE" &&
              (hasMeetingField || consultationChannel !== null);

            const now = new Date();
            const updated = await tx.appointment.update({
              where: { id: appointmentId },
              data: {
                status: statusRaw,
                slotNumber,
                updatedById: session.user.id,
                ...(statusRaw === "CHECKED_IN" ? { checkedInAt: now } : {}),
                ...(statusRaw === "IN_CONSULTATION" ? { checkedInAt: current.checkedInAt ?? now, consultationStartedAt: now } : {}),
                ...(statusRaw === "COMPLETED"
                  ? {
                      checkedInAt: current.checkedInAt ?? now,
                      consultationStartedAt: current.consultationStartedAt ?? now,
                      completedAt: now,
                    }
                  : {}),
                ...(statusRaw === "CANCELLED" ? { cancelledAt: now, cancellationReason } : {}),
                ...(shouldUpdateMeeting
                  ? {
                      meetingUrl: consultationChannel === "IN_APP" ? null : validatedMeeting.value,
                      meetingNotes: consultationChannel === "IN_APP" ? meetingNotes || null : meetingNotes,
                    }
                  : {}),
              },
              select: {
                userId: true,
                patientEmail: true,
                code: true,
                status: true,
                consultationMode: true,
                meetingUrl: true,
              },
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
    if (statusRaw === "CONFIRMED") {
      try {
        await reconcilePaymentAccountForReference({
          domain: "HEALTHCARE",
          referenceType: "Appointment",
          referenceId: appointmentId,
        });
      } catch (invoiceError) {
        console.error("Auto-invoice generation on appointment confirmation failed", invoiceError);
      }
    }
    const attachedPlatform =
      result.appointment.consultationMode === "ONLINE" && result.appointment.meetingUrl
        ? meetingPlatformLabel(result.appointment.meetingUrl)
        : null;
    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "HEALTHCARE",
      targetType: "Appointment",
      targetId: appointmentId,
      metadata: {
        from: result.from,
        to: statusRaw,
        cancellationReason,
        ...(consultationChannel ? { consultationChannel } : {}),
        ...(attachedPlatform ? { meetingPlatform: attachedPlatform } : {}),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    await createDashboardNotification({
      userId: result.appointment.userId,
      fallbackEmail: result.appointment.patientEmail,
      dedupeKey: `appointment:${appointmentId}:status:${statusRaw}`,
      kind: statusRaw === "CANCELLED" ? "WARNING" : statusRaw === "COMPLETED" ? "SUCCESS" : "INFO",
      department: "HEALTHCARE",
      title: `Appointment ${statusRaw.replaceAll("_", " ").toLowerCase()}`,
      message: attachedPlatform
        ? `${result.appointment.code} · Join via ${attachedPlatform}`
        : statusRaw === "CONFIRMED" && result.appointment.consultationMode === "ONLINE"
          ? `${result.appointment.code} · Free video consultation room is ready`
          : result.appointment.code,
      href: `/dashboard/healthcare/appointments/${appointmentId}`,
    });
    return appointmentRedirect(
      request,
      path,
      "success",
      attachedPlatform
        ? `Appointment confirmed and ${attachedPlatform} link shared with the patient.`
        : statusRaw === "CONFIRMED" && result.appointment.consultationMode === "ONLINE"
          ? "Appointment confirmed! Free built-in video consultation room is now ready."
          : statusRaw === "COMPLETED"
            ? "Patient visit marked as done and removed from the active queue."
            : `Appointment status changed to ${statusRaw.replaceAll("_", " ").toLowerCase()}.`,
    );
  } catch (error) {
    if (error instanceof AppointmentStatusUpdateError) {
      const destination = error.code === "NOT_FOUND" ? "/admin/healthcare/appointments" : path;
      return appointmentRedirect(request, destination, "error", error.message);
    }
    console.error("Appointment status update failed", error);
    return appointmentRedirect(request, path, "error", "Appointment status could not be updated.");
  }
}
