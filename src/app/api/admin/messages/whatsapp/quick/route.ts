import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appointmentAccessWhere } from "@/lib/appointments/access";
import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";
import { prescriptionAccessWhere, clinicalPatientAccessWhere } from "@/lib/clinical/access";
import { commerceOrderAccessWhere } from "@/lib/commerce/access";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";
import {
  buildWhatsAppClickToChatUrl,
  QUICK_WHATSAPP_TEMPLATE_CODES,
  renderQuickWhatsAppMessage,
  type QuickWhatsAppContext,
} from "@/lib/messaging/whatsapp";

const CONTEXTS = ["PATIENT", "APPOINTMENT", "PRESCRIPTION", "ORDER", "PROGRAM"] as const;

function localReturnPath(value: FormDataEntryValue | null): string {
  const path = String(value ?? "").trim();
  return path.startsWith("/") && !path.startsWith("//") ? path : "/admin/messages";
}

function can(user: Parameters<typeof hasPermission>[0], permission: string): boolean {
  return user.isSuperAdmin || hasPermission(user, permission);
}

async function activeQuickTemplate(context: QuickWhatsAppContext): Promise<string | null> {
  const template = await db.messagingTemplate.findFirst({
    where: {
      code: QUICK_WHATSAPP_TEMPLATE_CODES[context],
      channel: "WHATSAPP",
      status: "ACTIVE",
    },
    select: { body: true },
  });
  return template?.body ?? null;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let returnTo = "/admin/messages";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return appRedirectWithMessage("/login", "error", "Admin sign-in is required.");

    const form = await readForm(request);
    returnTo = localReturnPath(form.get("returnTo"));
    const contextRaw = String(form.get("contextType") ?? "").toUpperCase();
    if (!CONTEXTS.includes(contextRaw as (typeof CONTEXTS)[number])) throw new Error("WhatsApp message context is invalid.");
    const context = contextRaw as QuickWhatsAppContext;
    const contextId = String(form.get("contextId") ?? "").trim();
    if (!contextId || contextId.length > 191) throw new Error("WhatsApp message context identifier is invalid.");

    let phone = "";
    let variables: Record<string, string> = {};
    let department: "HEALTHCARE" | "COMMERCE" = "HEALTHCARE";
    let targetType: string = context;

    if (context === "PATIENT") {
      if (!can(session.user, "healthcare.patients.clinical-record.view")) throw new Error("Clinical record view permission is required.");
      const patient = await db.patientProfile.findFirst({
        where: { AND: [{ id: contextId }, clinicalPatientAccessWhere(session.user)] },
        select: { id: true, patientCode: true, name: true, phone: true },
      });
      if (!patient) throw new Error("Patient is unavailable in your data scope.");
      phone = patient.phone;
      variables = { name: patient.name, patientCode: patient.patientCode };
      targetType = "PatientProfile";
    } else if (context === "APPOINTMENT") {
      if (!can(session.user, "healthcare.appointments.appointment.view")) throw new Error("Appointment view permission is required.");
      const appointment = await db.appointment.findFirst({
        where: { AND: [{ id: contextId }, appointmentAccessWhere(session.user)] },
        include: { doctor: { select: { name: true } } },
      });
      if (!appointment) throw new Error("Appointment is unavailable in your data scope.");
      phone = appointment.patientPhone;
      variables = {
        name: appointment.patientName,
        appointmentCode: appointment.code,
        appointmentDate: formatDisplayDate(appointment.appointmentDate),
        appointmentTime: `${formatDisplayTime(appointment.startTime)}-${formatDisplayTime(appointment.endTime)}`,
        doctorName: appointment.doctor.name,
      };
      targetType = "Appointment";
    } else if (context === "PRESCRIPTION") {
      if (!can(session.user, "healthcare.prescriptions.prescription.view")) throw new Error("Prescription view permission is required.");
      const prescription = await db.prescription.findFirst({
        where: { AND: [{ id: contextId }, prescriptionAccessWhere(session.user)] },
        include: { patient: { select: { name: true, phone: true } }, doctor: { select: { name: true } } },
      });
      if (!prescription) throw new Error("Prescription is unavailable in your data scope.");
      phone = prescription.patient.phone;
      variables = {
        name: prescription.patient.name,
        prescriptionCode: prescription.code,
        doctorName: prescription.doctor.name,
      };
      targetType = "Prescription";
    } else if (context === "ORDER") {
      department = "COMMERCE";
      if (!can(session.user, "commerce.orders.order.view")) throw new Error("Order view permission is required.");
      const order = await db.commerceOrder.findFirst({
        where: { AND: [{ id: contextId }, commerceOrderAccessWhere(session.user)] },
        select: { id: true, code: true, customerName: true, customerPhone: true, status: true },
      });
      if (!order) throw new Error("Order is unavailable in your data scope.");
      phone = order.customerPhone;
      variables = { name: order.customerName, orderCode: order.code, orderStatus: order.status };
      targetType = "CommerceOrder";
    } else {
      if (!can(session.user, "healthcare.wellness.program.view")) throw new Error("Wellness program view permission is required.");
      const enrollment = await db.wellnessEnrollment.findUnique({
        where: { id: contextId },
        include: { user: { select: { name: true, phone: true } } },
      });
      if (!enrollment) throw new Error("Wellness enrollment was not found.");
      const program = await db.wellnessProgram.findFirst({
        where: { AND: [{ id: enrollment.programId }, wellnessProgramAccessWhere(session.user)] },
        select: { name: true },
      });
      if (!program) throw new Error("Wellness enrollment is unavailable in your data scope.");
      phone = enrollment.user.phone ?? "";
      variables = {
        name: enrollment.user.name,
        programName: program.name,
        programStatus: enrollment.status,
      };
      targetType = "WellnessEnrollment";
    }

    const templateBody = await activeQuickTemplate(context);
    let message: string;
    let templateSource: "MANAGED" | "DEFAULT" = templateBody ? "MANAGED" : "DEFAULT";
    try {
      message = renderQuickWhatsAppMessage(context, variables, templateBody);
    } catch {
      message = renderQuickWhatsAppMessage(context, variables);
      templateSource = "DEFAULT";
    }
    const url = buildWhatsAppClickToChatUrl(phone, message);

    await writeAuditLog({
      actorId: session.user.id,
      action: "VIEW_SENSITIVE_DATA",
      department,
      targetType,
      targetId: contextId,
      metadata: {
        event: "whatsapp_click_to_chat",
        context,
        templateCode: QUICK_WHATSAPP_TEMPLATE_CODES[context],
        templateSource,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.redirect(url, 303);
  } catch (error) {
    console.error("WhatsApp quick message failed", error);
    return appRedirectWithMessage(
      returnTo,
      "error",
      error instanceof Error ? error.message : "WhatsApp quick message could not be prepared.",
    );
  }
}
