import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { setDoctorPrescriptionLogoUrl } from "@/lib/clinical/prescription-logo";
import { db } from "@/lib/db";
import {
  ManagedImageError,
  persistPublicManagedImage,
  readManagedImageSelection,
} from "@/lib/media/managed-image";

export const dynamic = "force-dynamic";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return Response.json({ error: "Sign in is required." }, { status: 401 });
    }
    if (!hasPermission(session.user, "healthcare.prescriptions.prescription.edit")) {
      return Response.json(
        { error: "Permission denied to update prescription logo." },
        { status: 403 },
      );
    }

    const form = await request.formData();
    const requestedDoctorId = String(form.get("doctorId") ?? "").trim();

    let doctor: { id: string } | null = null;
    if (requestedDoctorId && session.user.isSuperAdmin) {
      doctor = await db.doctorProfile.findUnique({
        where: { id: requestedDoctorId },
        select: { id: true },
      });
    } else if (requestedDoctorId) {
      doctor = await db.doctorProfile.findFirst({
        where: { id: requestedDoctorId, userId: session.user.id },
        select: { id: true },
      });
    } else {
      doctor = await db.doctorProfile.findFirst({
        where: { userId: session.user.id },
        select: { id: true },
      });
    }

    if (!doctor) {
      return Response.json(
        { error: "No linked doctor profile found for this account." },
        { status: 404 },
      );
    }

    const selection = await readManagedImageSelection(form, {
      fileField: "logoFile",
      urlField: "logoUrl",
      removeField: "remove",
      maxBytes: MAX_LOGO_BYTES,
    });

    if (selection.action === "remove") {
      await setDoctorPrescriptionLogoUrl(doctor.id, null);
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "HEALTHCARE",
        targetType: "DoctorPrescriptionLogo",
        targetId: doctor.id,
        metadata: { action: "reset" },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return Response.json({ ok: true, logoUrl: null }, { status: 200 });
    }

    if (selection.action !== "replace") {
      return Response.json(
        { error: "Select a PNG, JPEG, or WEBP logo image to upload." },
        { status: 400 },
      );
    }

    const logoUrl = await persistPublicManagedImage(selection.image, "rx-logo");
    await setDoctorPrescriptionLogoUrl(doctor.id, logoUrl);
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "DoctorPrescriptionLogo",
      targetId: doctor.id,
      metadata: { action: "replace", mimeType: selection.image.mimeType, fileSize: selection.image.fileSize },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return Response.json({ ok: true, logoUrl }, { status: 200 });
  } catch (error) {
    if (error instanceof ManagedImageError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Prescription logo update failed", error);
    return Response.json(
      { error: "Could not update prescription logo." },
      { status: 500 },
    );
  }
}
