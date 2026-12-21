import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { appointmentRedirect } from "@/lib/appointments/api";
import { nextNonCapacitySlotNumber } from "@/lib/appointments/availability";
import { formLongText } from "@/lib/appointments/validation";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

export async function POST(request: NextRequest, { params }: { params: Promise<{ appointmentId: string }> }): Promise<NextResponse> {
  const { appointmentId } = await params;
  const path = `/dashboard/healthcare/appointments/${appointmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return appointmentRedirect(request, "/login", "error", "Sign in to manage your appointment.");
    const form = await readForm(request);
    const reason = formLongText(form, "reason", 500) || "Cancelled by patient";

    let cancelled: {
      previousStatus: "PENDING" | "CONFIRMED";
      code: string;
      patientName: string;
      doctorUserId: string | null;
    } | null = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        cancelled = await db.$transaction(async (tx) => {
          const appointment = await tx.appointment.findFirst({
            where: { id: appointmentId, userId: session.user.id },
            include: { doctor: { select: { userId: true } } },
          });
          if (!appointment) throw new Error("NOT_FOUND");
          if (!["PENDING", "CONFIRMED"].includes(appointment.status)) throw new Error("FINAL_STATUS");
          const otherAppointments = await tx.appointment.findMany({
            where: {
              doctorId: appointment.doctorId,
              appointmentDate: appointment.appointmentDate,
              startTime: appointment.startTime,
              id: { not: appointment.id },
            },
            select: { slotNumber: true },
          });
          const slotNumber = nextNonCapacitySlotNumber(otherAppointments);
          await tx.appointment.update({
            where: { id: appointment.id },
            data: {
              status: "CANCELLED",
              slotNumber,
              cancelledAt: new Date(),
              cancellationReason: reason,
              updatedById: session.user.id,
            },
          });
          return {
            previousStatus: appointment.status as "PENDING" | "CONFIRMED",
            code: appointment.code,
            patientName: appointment.patientName,
            doctorUserId: appointment.doctor.userId,
          };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (error instanceof Error && ["NOT_FOUND", "FINAL_STATUS"].includes(error.message)) throw error;
        if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code) && attempt < 3) continue;
        throw error;
      }
    }

    if (!cancelled) return appointmentRedirect(request, "/dashboard/healthcare/appointments", "error", "Appointment not found.");
    await writeAuditLog({ actorId: session.user.id, action: "STATUS_CHANGE", department: "HEALTHCARE", targetType: "Appointment", targetId: appointmentId, metadata: { from: cancelled.previousStatus, to: "CANCELLED", reason, source: "PATIENT_DASHBOARD" }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    if (cancelled.doctorUserId && cancelled.doctorUserId !== session.user.id) {
      await createDashboardNotification({
        userId: cancelled.doctorUserId,
        dedupeKey: `appointment:${appointmentId}:cancelled-by-patient`,
        kind: "WARNING",
        department: "HEALTHCARE",
        title: "Appointment cancelled by patient",
        message: `${cancelled.patientName} · ${cancelled.code}`,
        href: `/admin/healthcare/appointments/${appointmentId}`,
      });
    }
    return appointmentRedirect(request, path, "success", "Appointment cancelled. Holy Life staff can still view the preserved history.");
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return appointmentRedirect(request, "/dashboard/healthcare/appointments", "error", "Appointment not found.");
    if (error instanceof Error && error.message === "FINAL_STATUS") return appointmentRedirect(request, path, "error", "Only pending or confirmed appointments can be cancelled online.");
    console.error("Patient appointment cancellation failed", error);
    return appointmentRedirect(request, path, "error", "Appointment could not be cancelled.");
  }
}
