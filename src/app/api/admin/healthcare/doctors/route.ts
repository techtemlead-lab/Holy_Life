import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { clientIp, assertSameOrigin, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { appointmentRedirect } from "@/lib/appointments/api";
import {
  applyDoctorAccountInTransaction,
  resolveDoctorAccountPlan,
} from "@/lib/appointments/doctor-account";
import {
  invalidateHealthcareDoctorsCache,
  resolveDoctorSlug,
} from "@/lib/appointments/queries";
import { formCheckbox, formInteger, formLongText, formMoney, formText } from "@/lib/appointments/validation";
import { isValidBangladeshPhone, isValidEmail, normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { db } from "@/lib/db";
import { doctorProfileImageUrl, readDoctorProfileImage } from "@/lib/appointments/doctor-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/healthcare/doctors/create";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.doctors.doctor.create")) return appointmentRedirect(request, path, "error", "Doctor create permission is required.");
    const form = await request.formData();
    const name = formText(form, "name", 100);
    const code = formText(form, "code", 30).toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const explicitSlug = formText(form, "slug", 80);
    let slug = resolveDoctorSlug(explicitSlug, name, code);
    const departmentId = formText(form, "departmentId", 100);
    const emailRaw = formText(form, "email", 254);
    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const phoneRaw = formText(form, "phone", 30);
    const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
    const specialization = formText(form, "specialization", 160);
    const imageResult = await readDoctorProfileImage(form);
    if (imageResult.error) return appointmentRedirect(request, path, "error", imageResult.error);
    if (name.length < 2 || code.length < 3 || slug.length < 3 || !departmentId || specialization.length < 2) return appointmentRedirect(request, path, "error", "Name, code, slug, department, and specialization are required.");
    if (email && !isValidEmail(email)) return appointmentRedirect(request, path, "error", "Enter a valid email address.");
    if (phone && !isValidBangladeshPhone(phone)) return appointmentRedirect(request, path, "error", "Enter a valid Bangladesh mobile number.");
    const department = await db.medicalDepartment.findFirst({ where: { id: departmentId, isActive: true }, select: { id: true } });
    if (!department) return appointmentRedirect(request, path, "error", "Select an active medical department.");
    const codeDuplicate = await db.doctorProfile.findFirst({ where: { code }, select: { id: true } });
    if (codeDuplicate) return appointmentRedirect(request, path, "error", "Doctor code already exists.");
    const slugDuplicate = await db.doctorProfile.findFirst({ where: { slug }, select: { id: true } });
    if (slugDuplicate) {
      if (!explicitSlug) {
        const suffix = `-${code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        slug = `${slug.slice(0, Math.max(0, 80 - suffix.length))}${suffix}`.replace(/^-+|-+$/g, "");
        const fallbackDuplicate = await db.doctorProfile.findFirst({ where: { slug }, select: { id: true } });
        if (fallbackDuplicate) return appointmentRedirect(request, path, "error", "Doctor code or slug already exists.");
      } else {
        return appointmentRedirect(request, path, "error", "Doctor slug already exists.");
      }
    }

    const accountCheck = await resolveDoctorAccountPlan(form, email, {
      isEdit: false,
      existingUserId: null,
    });
    if (accountCheck.error || !accountCheck.plan) {
      return appointmentRedirect(request, path, "error", accountCheck.error ?? "Invalid doctor login setup.");
    }

    const { doctor, accountResult } = await db.$transaction(async (tx) => {
      const accountResult = await applyDoctorAccountInTransaction(tx, accountCheck.plan, {
        actorId: session.user.id,
        doctorName: name,
        doctorPhone: phone,
      });

      const created = await tx.doctorProfile.create({
        data: {
          code,
          slug,
          userId: accountResult.userId,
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
          imageUrl: null,
          roomLabel: formText(form, "roomLabel", 100) || null,
          roomLabelBn: formText(form, "roomLabelBn", 100) || null,
          location: formText(form, "location", 200) || null,
          locationBn: formText(form, "locationBn", 200) || null,
          isFeatured: formCheckbox(form, "isFeatured"),
          displayOrder: formInteger(form, "displayOrder", 100, 0, 10000),
          status: "ACTIVE",
        },
      });
      if (imageResult.image) {
        await tx.doctorProfileImage.create({
          data: { doctorId: created.id, ...imageResult.image },
        });
        await tx.doctorProfile.update({ where: { id: created.id }, data: { imageUrl: doctorProfileImageUrl(created.id) } });
      }
      return { doctor: created, accountResult };
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "DoctorProfile",
      targetId: doctor.id,
      metadata: {
        code,
        slug,
        name,
        departmentId,
        profileImage: imageResult.image ? "UPLOADED" : "NONE",
        accountAction: accountResult.action,
        linkedUserId: accountResult.userId,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    invalidateHealthcareDoctorsCache({ slug: doctor.slug, doctorId: doctor.id });
    const successMessage =
      accountResult.action === "CREATED"
        ? `Doctor profile and login account created (${accountResult.loginEmail}). They can sign in at /admin-login. Add their weekly schedule next.`
        : accountResult.action === "LINKED"
          ? `Doctor profile created and linked to ${accountResult.loginEmail}. Add their weekly schedule next.`
          : "Doctor profile created. Add the weekly schedule next.";
    return appointmentRedirect(request, `/admin/healthcare/doctors/${doctor.id}`, "success", successMessage);
  } catch (error) {
    console.error("Doctor creation failed", error);
    return appointmentRedirect(request, path, "error", "Doctor profile could not be created.");
  }
}
