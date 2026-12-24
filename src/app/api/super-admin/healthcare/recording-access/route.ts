import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, safeReturnTo, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { setDoctorRecordingAccess } from "@/lib/consultation/recordings-service";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";

export const dynamic = "force-dynamic";

function allowedReturnPath(raw: string): string {
  const safe = safeReturnTo(raw, "/super-admin/departments/healthcare");
  if (
    safe.startsWith("/super-admin/") ||
    safe.startsWith("/admin/healthcare/doctors")
  ) {
    return safe;
  }
  return "/super-admin/departments/healthcare";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const fallback = "/super-admin/departments/healthcare";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return appRedirectWithMessage("/super-admin", "error", "Owner access is required.");
    }

    const form = await readForm(request);
    const doctorId = String(form.get("doctorId") ?? "").trim();
    const enabled = String(form.get("enabled")) === "true";
    const returnTo = allowedReturnPath(String(form.get("returnTo") ?? fallback));

    if (!doctorId) {
      return appRedirectWithMessage(returnTo, "error", "Doctor ID is required.");
    }

    const doctor = await db.doctorProfile.findUnique({
      where: { id: doctorId },
      select: { id: true, name: true },
    });
    if (!doctor) {
      return appRedirectWithMessage(returnTo, "error", "Doctor profile not found.");
    }

    await setDoctorRecordingAccess(doctor.id, enabled, session.user.id);
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "DoctorRecordingAccess",
      targetId: doctor.id,
      metadata: { doctorName: doctor.name, enabled },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    revalidatePath("/super-admin/departments/healthcare");
    revalidatePath(`/admin/healthcare/doctors/${doctor.id}`);
    revalidatePath("/admin/healthcare/doctors");

    return appRedirectWithMessage(
      returnTo,
      "success",
      `Video call recording ${enabled ? "enabled" : "disabled"} for ${doctor.name}.`,
    );
  } catch (error) {
    console.error("Doctor recording access update failed", error);
    return appRedirectWithMessage(
      fallback,
      "error",
      error instanceof Error ? error.message : "Could not update recording access.",
    );
  }
}
