import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { appointmentRedirect } from "@/lib/appointments/api";
import {
  applyDoctorAccountInTransaction,
  resolveDoctorAccountPlan,
} from "@/lib/appointments/doctor-account";
import {
  doctorProfileMetaKey,
  parseDoctorProfileMetaJson,
} from "@/lib/appointments/doctor-profile-meta";
import { invalidateHealthcareDoctorsCache } from "@/lib/appointments/queries";
import { formCheckbox, formInteger, formLongText, formMoney, formText } from "@/lib/appointments/validation";
import { isValidBangladeshPhone, isValidEmail, normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { db } from "@/lib/db";
import { doctorProfileImageUrl, readDoctorProfileImage, removeDoctorProfileImageRequested } from "@/lib/appointments/doctor-image";

function normalizeSlug(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ doctorId: string }> }): Promise<NextResponse> {
  const { doctorId } = await params;
  const path = `/admin/healthcare/doctors/${doctorId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.doctors.doctor.edit")) return appointmentRedirect(request, path, "error", "Doctor edit permission is required.");
    const existing = await db.doctorProfile.findFirst({ where: { AND: [{ id: doctorId }, doctorAccessWhere(session.user, "healthcare.doctors.doctor.edit")] }, select: { id: true, slug: true, userId: true, profileImage: { select: { id: true } } } });
    if (!existing) return appointmentRedirect(request, "/admin/healthcare/doctors", "error", "Doctor profile not found.");
    const form = await request.formData();
    const name = formText(form, "name", 100);
    const code = formText(form, "code", 30).toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const slug = normalizeSlug(formText(form, "slug", 80) || name);
    const departmentId = formText(form, "departmentId", 100);
    const emailRaw = formText(form, "email", 254);
    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const phoneRaw = formText(form, "phone", 30);
    const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
    const specialization = formText(form, "specialization", 160);
    const imageResult = await readDoctorProfileImage(form);
    if (imageResult.error) return appointmentRedirect(request, path, "error", imageResult.error);
    const removeProfileImage = removeDoctorProfileImageRequested(form);
    if (name.length < 2 || code.length < 3 || slug.length < 3 || !departmentId || specialization.length < 2) return appointmentRedirect(request, path, "error", "Name, code, slug, department, and specialization are required.");
    if (email && !isValidEmail(email)) return appointmentRedirect(request, path, "error", "Enter a valid email address.");
    if (phone && !isValidBangladeshPhone(phone)) return appointmentRedirect(request, path, "error", "Enter a valid Bangladesh mobile number.");
    const duplicate = await db.doctorProfile.findFirst({ where: { id: { not: doctorId }, OR: [{ code }, { slug }] }, select: { id: true } });
    if (duplicate) return appointmentRedirect(request, path, "error", "Doctor code or slug already exists.");
    const statusRaw = formText(form, "status", 20);
    const status = statusRaw === "INACTIVE" || statusRaw === "ARCHIVED" ? statusRaw : "ACTIVE";
    const profileMetaRaw = form.get("profileMetaJson");
    const parsedProfileMeta = parseDoctorProfileMetaJson(
      typeof profileMetaRaw === "string" ? profileMetaRaw : null,
    );
    const profileImageUrl = removeProfileImage ? null : (imageResult.image || existing.profileImage ? doctorProfileImageUrl(doctorId) : null);
    const accountCheck = await resolveDoctorAccountPlan(form, email, {
      isEdit: true,
      existingUserId: existing.userId,
    });
    if (accountCheck.error || !accountCheck.plan) {
      return appointmentRedirect(request, path, "error", accountCheck.error ?? "Invalid doctor login setup.");
    }

    const accountResult = await db.$transaction(async (tx) => {
      const result = await applyDoctorAccountInTransaction(tx, accountCheck.plan, {
        actorId: session.user.id,
        doctorName: name,
        doctorPhone: phone,
      });

      await tx.doctorProfile.update({
        where: { id: doctorId },
        data: {
          code,
          slug,
          userId: result.userId ?? existing.userId,
          departmentId,
          name,
          nameBn: formText(form, "nameBn", 100) || null,
          email,
          phone,
          designation: formText(form, "designation", 100) || "Consultant",
          designationBn: formText(form, "designationBn", 100) || null,
          specialization,
          specializationBn: formText(form, "specializationBn", 160) || null,
          qualifications: formText(form, "qualifications", 300) || null,
          qualificationsBn: formText(form, "qualificationsBn", 300) || null,
          experienceYears: formInteger(form, "experienceYears", 0, 0, 80),
          bio: formLongText(form, "bio", 3000) || null,
          bioBn: formLongText(form, "bioBn", 3000) || null,
          consultationFee: formMoney(form, "consultationFee", 0),
          followUpFee: formMoney(form, "followUpFee", 0),
          roomLabel: formText(form, "roomLabel", 100) || null,
          roomLabelBn: formText(form, "roomLabelBn", 100) || null,
          location: formText(form, "location", 200) || null,
          locationBn: formText(form, "locationBn", 200) || null,
          isFeatured: formCheckbox(form, "isFeatured"),
          displayOrder: formInteger(form, "displayOrder", 100, 0, 10000),
          status,
          imageUrl: profileImageUrl,
        },
      });
      if (removeProfileImage) {
        await tx.doctorProfileImage.deleteMany({ where: { doctorId } });
      } else if (imageResult.image) {
        await tx.doctorProfileImage.upsert({
          where: { doctorId },
          create: { doctorId, ...imageResult.image },
          update: imageResult.image,
        });
      }
      if (parsedProfileMeta) {
        await tx.systemSetting.upsert({
          where: { key: doctorProfileMetaKey(doctorId) },
          create: {
            key: doctorProfileMetaKey(doctorId),
            value: parsedProfileMeta as unknown as Prisma.InputJsonValue,
            isSecret: false,
          },
          update: {
            value: parsedProfileMeta as unknown as Prisma.InputJsonValue,
          },
        });
      }
      return result;
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "DoctorProfile",
      targetId: doctorId,
      metadata: {
        code,
        slug,
        name,
        departmentId,
        status,
        profileImage: removeProfileImage ? "REMOVED" : imageResult.image ? "UPLOADED" : "UNCHANGED",
        accountAction: accountResult.action,
        linkedUserId: accountResult.userId ?? existing.userId,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    invalidateHealthcareDoctorsCache({ slug, previousSlug: existing.slug, doctorId });
    const successMessage =
      accountResult.action === "CREATED"
        ? `Doctor profile updated and login account created (${accountResult.loginEmail}).`
        : accountResult.action === "LINKED"
          ? `Doctor profile updated and linked to ${accountResult.loginEmail}.`
          : accountResult.action === "PASSWORD_RESET"
            ? "Doctor profile updated and login password reset."
            : "Doctor profile updated.";
    return appointmentRedirect(request, path, "success", successMessage);
  } catch (error) {
    console.error("Doctor update failed", error);
    return appointmentRedirect(request, path, "error", "Doctor profile could not be updated.");
  }
}

const VALID_DOCTOR_STATUSES = new Set(["ACTIVE", "INACTIVE", "ARCHIVED"] as const);
type DoctorStatusInput = "ACTIVE" | "INACTIVE" | "ARCHIVED";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ doctorId: string }> },
): Promise<NextResponse> {
  const { doctorId } = await params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.doctors.doctor.edit")) {
      return NextResponse.json({ error: "Doctor edit permission is required." }, { status: 403 });
    }

    const existing = await db.doctorProfile.findFirst({
      where: {
        AND: [
          { id: doctorId },
          doctorAccessWhere(session.user, "healthcare.doctors.doctor.edit"),
        ],
      },
      select: { id: true, slug: true, status: true, displayOrder: true, isFeatured: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Doctor profile not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) as
      | { displayOrder?: unknown; status?: unknown }
      | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const data: {
      displayOrder?: number;
      status?: DoctorStatusInput;
      isFeatured?: boolean;
    } = {};

    if (body.displayOrder !== undefined) {
      const parsedOrder =
        typeof body.displayOrder === "number"
          ? body.displayOrder
          : typeof body.displayOrder === "string" && body.displayOrder.trim() !== ""
            ? Number(body.displayOrder)
            : Number.NaN;
      if (!Number.isInteger(parsedOrder) || parsedOrder < 0 || parsedOrder > 10000) {
        return NextResponse.json(
          { error: "Display order must be a whole number between 0 and 10000." },
          { status: 400 },
        );
      }
      data.displayOrder = parsedOrder;
    }

    if (body.status !== undefined) {
      const nextStatus = typeof body.status === "string" ? body.status.toUpperCase() : "";
      if (!VALID_DOCTOR_STATUSES.has(nextStatus as DoctorStatusInput)) {
        return NextResponse.json(
          { error: "Status must be ACTIVE, INACTIVE, or ARCHIVED." },
          { status: 400 },
        );
      }
      data.status = nextStatus as DoctorStatusInput;
      if (data.status === "ARCHIVED") {
        data.isFeatured = false;
      }
    }

    if (data.displayOrder === undefined && data.status === undefined) {
      return NextResponse.json(
        { error: "Provide displayOrder or status to update." },
        { status: 400 },
      );
    }

    const updated = await db.doctorProfile.update({
      where: { id: doctorId },
      data,
      select: { id: true, slug: true, status: true, displayOrder: true, isFeatured: true },
    });

    const statusChanged = data.status !== undefined && data.status !== existing.status;
    await writeAuditLog({
      actorId: session.user.id,
      action: statusChanged ? "STATUS_CHANGE" : "UPDATE",
      department: "HEALTHCARE",
      targetType: "DoctorProfile",
      targetId: doctorId,
      metadata: {
        previousStatus: existing.status,
        nextStatus: updated.status,
        previousDisplayOrder: existing.displayOrder,
        nextDisplayOrder: updated.displayOrder,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    invalidateHealthcareDoctorsCache({ slug: existing.slug, doctorId });
    return NextResponse.json({ ok: true, doctor: updated });
  } catch (error) {
    console.error("Doctor patch failed", error);
    return NextResponse.json({ error: "Doctor profile could not be updated." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ doctorId: string }> },
): Promise<NextResponse> {
  const { doctorId } = await params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!hasPermission(session.user, "healthcare.doctors.doctor.archive") &&
        !session.user.isSuperAdmin)
    ) {
      return NextResponse.json({ error: "Doctor delete permission is required." }, { status: 403 });
    }

    const existing = await db.doctorProfile.findFirst({
      where: {
        AND: [
          { id: doctorId },
          doctorAccessWhere(session.user, "healthcare.doctors.doctor.archive"),
        ],
      },
      select: {
        id: true,
        code: true,
        slug: true,
        name: true,
        _count: {
          select: {
            appointments: true,
            clinicalEncounters: true,
            prescriptions: true,
            payouts: true,
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Doctor profile not found or outside your data scope." },
        { status: 404 },
      );
    }

    const linkedTotal =
      existing._count.appointments +
      existing._count.clinicalEncounters +
      existing._count.prescriptions +
      existing._count.payouts;
    if (linkedTotal > 0) {
      return NextResponse.json(
        {
          error:
            "This doctor has linked appointments, clinical records, prescriptions, or payouts and cannot be permanently deleted. Disable or archive the doctor instead.",
          canDisableInstead: true,
          counts: existing._count,
        },
        { status: 409 },
      );
    }

    await db.doctorProfile.delete({ where: { id: doctorId } });

    await writeAuditLog({
      actorId: session.user.id,
      action: "DELETE",
      department: "HEALTHCARE",
      targetType: "DoctorProfile",
      targetId: doctorId,
      metadata: {
        code: existing.code,
        slug: existing.slug,
        name: existing.name,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    invalidateHealthcareDoctorsCache({ slug: existing.slug, doctorId });
    return NextResponse.json({ ok: true, deletedId: doctorId });
  } catch (error) {
    console.error("Doctor delete failed", error);
    return NextResponse.json({ error: "Doctor profile could not be deleted." }, { status: 500 });
  }
}
