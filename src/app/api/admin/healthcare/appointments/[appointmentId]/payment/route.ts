import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appointmentAccessWhere } from "@/lib/appointments/access";
import { appointmentRedirect } from "@/lib/appointments/api";
import { formText } from "@/lib/appointments/validation";
import { db } from "@/lib/db";

const PAYMENT_STATUSES = ["UNPAID", "PARTIAL", "PAID", "REFUNDED"] as const;
type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export async function POST(request: NextRequest, { params }: { params: Promise<{ appointmentId: string }> }): Promise<NextResponse> {
  const { appointmentId } = await params;
  const path = `/admin/healthcare/appointments/${appointmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.appointments.payment.update")) return appointmentRedirect(request, path, "error", "Payment update permission is required.");
    const form = await readForm(request);
    const paymentStatus = formText(form, "paymentStatus", 20) as PaymentStatus;
    if (!PAYMENT_STATUSES.includes(paymentStatus)) return appointmentRedirect(request, path, "error", "Invalid payment status.");
    const current = await db.appointment.findFirst({ where: { AND: [{ id: appointmentId }, appointmentAccessWhere(session.user, "healthcare.appointments.payment.update")] }, select: { paymentStatus: true, code: true } });
    if (!current) return appointmentRedirect(request, "/admin/healthcare/appointments", "error", "Appointment not found.");
    await db.appointment.update({ where: { id: appointmentId }, data: { paymentStatus, updatedById: session.user.id } });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "HEALTHCARE", targetType: "AppointmentPayment", targetId: appointmentId, metadata: { code: current.code, from: current.paymentStatus, to: paymentStatus }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return appointmentRedirect(request, path, "success", `Payment status changed to ${paymentStatus.toLowerCase()}.`);
  } catch (error) {
    console.error("Appointment payment update failed", error);
    return appointmentRedirect(request, path, "error", "Payment status could not be updated.");
  }
}
