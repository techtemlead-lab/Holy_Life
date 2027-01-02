import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import {
  PRESCRIPTION_TEMPLATE_KEYS,
  normalizePrescriptionTemplate,
} from "@/lib/clinical/prescription-templates";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return Response.json({ error: "Sign in is required." }, { status: 401 });
    }
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.edit")) {
      return Response.json(
        { error: "Permission denied to update prescription template preference." },
        { status: 403 },
      );
    }

    let rawKey = "";
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as { templateKey?: unknown } | null;
      rawKey = String(body?.templateKey ?? "");
    } else if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const form = await request.formData();
      rawKey = String(form.get("templateKey") ?? "");
    }

    const upper = rawKey.trim().toUpperCase();
    if (!(PRESCRIPTION_TEMPLATE_KEYS as readonly string[]).includes(upper)) {
      return Response.json({ error: "Invalid prescription template." }, { status: 400 });
    }
    const templateKey = normalizePrescriptionTemplate(upper);

    const doctor = await db.doctorProfile.findFirst({
      where: { userId: session.user.id },
      select: { id: true },
    });

    if (doctor) {
      await db.doctorProfile.update({
        where: { id: doctor.id },
        data: { prescriptionTemplate: templateKey },
      });
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "DoctorPrescriptionTemplate",
      targetId: doctor?.id ?? session.user.id,
      metadata: { templateKey },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return Response.json({ ok: true, templateKey, saved: Boolean(doctor) }, { status: 200 });
  } catch (error) {
    console.error("Prescription template preference update failed", error);
    return Response.json(
      { error: "Could not save prescription template preference." },
      { status: 500 },
    );
  }
}
