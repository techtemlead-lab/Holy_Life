import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { appointmentRedirect } from "@/lib/appointments/api";
import {
  applyDoctorAccountInTransaction,
  resolveDoctorAccountPlan,
} from "@/lib/appointments/doctor-account";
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
