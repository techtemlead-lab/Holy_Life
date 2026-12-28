import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { appointmentRedirect } from "@/lib/appointments/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";

const MAX_FEE_BDT = 100_000;

function isJsonRequest(request: NextRequest): boolean {
  const contentType = request.headers.get("content-type") ?? "";
  const accept = request.headers.get("accept") ?? "";
  return contentType.includes("application/json") || accept.includes("application/json");
}

function safeReturnTo(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (
    trimmed === "/admin" ||
    trimmed.startsWith("/admin/healthcare/schedules") ||
    trimmed.startsWith("/admin/healthcare/doctors")
  ) {
    return trimmed;
  }
  return fallback;
}

function parseFeeValue(raw: unknown, label: string): { value: number } | { error: string } {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return { error: `${label} is required.` };
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return { error: `Enter a valid number for ${label}.` };
  }
  if (num < 0) {
    return { error: `${label} cannot be negative.` };
  }
  if (num > MAX_FEE_BDT) {
    return { error: `${label} cannot exceed BDT ${MAX_FEE_BDT.toLocaleString("en-BD")}.` };
  }
  return { value: Math.round(num * 100) / 100 };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ doctorId: string }> },
): Promise<NextResponse> {
  const { doctorId } = await params;
  const wantsJson = isJsonRequest(request);
  const defaultReturn = "/admin/healthcare/schedules";

  const respondError = (status: number, message: string, returnTo = defaultReturn) => {
    if (wantsJson) {
      return NextResponse.json({ ok: false, error: message }, { status });
    }
    return appointmentRedirect(request, returnTo, "error", message);
  };

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return respondError(401, "Sign in is required.");
    }

    const canEditDoctor = hasPermission(session.user, "healthcare.doctors.doctor.edit");
    const canManageSchedule = hasPermission(session.user, "healthcare.doctors.schedule.manage");
    if (!canEditDoctor && !canManageSchedule) {
      return respondError(403, "Permission to manage doctor visiting fees is required.");
    }

    const permissionKey = canEditDoctor
      ? "healthcare.doctors.doctor.edit"
      : "healthcare.doctors.schedule.manage";

    let rawConsultationFee: unknown;
    let rawFollowUpFee: unknown;
    let returnToRaw: string | null = null;

    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body || typeof body !== "object") {
        return respondError(400, "Invalid JSON payload.");
      }
      rawConsultationFee = body.consultationFee;
      rawFollowUpFee = body.followUpFee;
      returnToRaw = typeof body.returnTo === "string" ? body.returnTo : null;
    } else {
      const form = await readForm(request);
      rawConsultationFee = form.get("consultationFee");
      rawFollowUpFee = form.get("followUpFee");
      const entry = form.get("returnTo");
      returnToRaw = typeof entry === "string" ? entry : null;
    }

    const returnTo = safeReturnTo(returnToRaw, defaultReturn);

    const parsedConsultation = parseFeeValue(rawConsultationFee, "Visiting fee");
    if ("error" in parsedConsultation) {
      return respondError(400, parsedConsultation.error, returnTo);
    }
    const parsedFollowUp = parseFeeValue(rawFollowUpFee, "Follow-up fee");
    if ("error" in parsedFollowUp) {
      return respondError(400, parsedFollowUp.error, returnTo);
    }

    const doctor = await db.doctorProfile.findFirst({
      where: {
        AND: [
          { id: doctorId, status: { not: "ARCHIVED" } },
          doctorAccessWhere(session.user, permissionKey),
        ],
      },
      select: {
        id: true,
        code: true,
        slug: true,
        name: true,
        consultationFee: true,
        followUpFee: true,
      },
    });
    if (!doctor) {
      return respondError(404, "Doctor profile not found or outside your access scope.", returnTo);
    }

    const previousConsultationFee = Number(doctor.consultationFee);
    const previousFollowUpFee = Number(doctor.followUpFee);
    const consultationFee = parsedConsultation.value;
    const followUpFee = parsedFollowUp.value;

    await db.doctorProfile.update({
      where: { id: doctor.id },
      data: {
        consultationFee,
        followUpFee,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "DoctorConsultationFee",
      targetId: doctor.id,
      metadata: {
        code: doctor.code,
        previousConsultationFee,
        consultationFee,
        previousFollowUpFee,
        followUpFee,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    invalidateCacheTags(CACHE_TAGS.healthcareDoctors);
    revalidatePath("/");
    revalidatePath("/doctors");
    revalidatePath(`/doctors/${doctor.slug}`);
    revalidatePath("/our-expertise");
    revalidatePath(`/our-expertise/${doctor.slug}`);
    revalidatePath("/appointment");
    revalidatePath("/admin");
    revalidatePath("/admin/healthcare/schedules");
    revalidatePath("/admin/healthcare/doctors");
    revalidatePath(`/admin/healthcare/doctors/${doctor.id}`);

    const message = "Visiting fees updated.";
    if (wantsJson) {
      return NextResponse.json({
        ok: true,
        consultationFee,
        followUpFee,
        message,
      });
    }
    return appointmentRedirect(request, returnTo, "success", message);
  } catch (error) {
    console.error("Doctor visiting fee update failed", error);
    return respondError(500, "Could not update visiting fees.");
  }
}
