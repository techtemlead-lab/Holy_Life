import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appointmentRedirect } from "@/lib/appointments/api";
import { appointmentAccessWhere } from "@/lib/appointments/access";
import { formLongText, formText, meetingPlatformLabel, validateMeetingUrl } from "@/lib/appointments/validation";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

export async function POST(request: NextRequest, { params }: { params: Promise<{ appointmentId: string }> }): Promise<NextResponse> {
  const { appointmentId } = await params;
  const path = `/admin/healthcare/appointments/${appointmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.appointments.appointment.edit")) {
      return appointmentRedirect(request, path, "error", "Appointment edit permission is required to manage meeting links.");
    }

    const form = await readForm(request);
    const rawUrl = formText(form, "meetingUrl", 500);
    const meetingNotes = formLongText(form, "meetingNotes", 500) || null;
    const validated = validateMeetingUrl(rawUrl);
    if (!validated.valid) {
      return appointmentRedirect(
        request,
        path,
        "error",
        validated.error ?? "Enter a valid https:// Zoom, Google Meet, WhatsApp, or meeting link.",
      );
    }

    const appointment = await db.appointment.findFirst({
      where: { AND: [{ id: appointmentId }, appointmentAccessWhere(session.user, "healthcare.appointments.appointment.edit")] },
      select: { id: true, code: true, userId: true, patientEmail: true, consultationMode: true, status: true },
    });
    if (!appointment) {
      return appointmentRedirect(request, "/admin/healthcare/appointments", "error", "Appointment not found.");
    }
    if (validated.value && appointment.consultationMode !== "ONLINE") {
      return appointmentRedirect(
        request,
        path,
        "error",
        "Meeting links can only be attached to Online appointments. Switch this appointment to Online mode first if needed.",
      );
    }

    await db.appointment.update({
      where: { id: appointment.id },
      data: {
        meetingUrl: validated.value,
        meetingNotes,
        updatedById: session.user.id,
      },
    });

    const platform = meetingPlatformLabel(validated.value);
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "Appointment",
      targetId: appointment.id,
      metadata: {
        action: "MEETING_LINK_UPDATE",
        hasMeetingUrl: Boolean(validated.value),
        platform: validated.value ? platform : null,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (validated.value && (appointment.userId || appointment.patientEmail)) {
      await createDashboardNotification({
        userId: appointment.userId,
        fallbackEmail: appointment.patientEmail,
        dedupeKey: `appointment:${appointment.id}:meeting-link:${Date.now()}`,
        kind: "INFO",
        department: "HEALTHCARE",
        title: "Online meeting link ready",
        message: `${appointment.code} · Join via ${platform}${validated.value ? `\n${validated.value}` : ""}`,
        href: `/dashboard/healthcare/appointments/${appointment.id}`,
      });
    }

    return appointmentRedirect(
      request,
      path,
      "success",
      validated.value ? `${platform} link saved and shared with the patient.` : "Online meeting link cleared.",
    );
  } catch (error) {
    console.error("Meeting link save failed", error);
    return appointmentRedirect(request, path, "error", "Could not update the meeting link.");
  }
}
