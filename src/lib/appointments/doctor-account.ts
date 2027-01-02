import { Prisma } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/crypto";
import { isValidEmail, isValidUsername, normalizeEmail, normalizeUsername, validatePassword } from "@/lib/auth/normalize";
import {
  invalidateHealthcareDoctorsCache,
  resolveDoctorSlug,
} from "@/lib/appointments/queries";
import { formText } from "@/lib/appointments/validation";
import { db } from "@/lib/db";

export type DoctorAccountPlan =
  | { mode: "NONE" }
  | { mode: "KEEP" }
  | { mode: "RESET_PASSWORD"; userId: string; password: string }
  | { mode: "CREATE"; email: string | null; username: string | null; password: string; roleId: string }
  | { mode: "LINK"; userId: string; email: string | null; roleId: string };

export type DoctorAccountApplyResult = {
  userId: string | null;
  loginEmail: string | null;
  action: "NONE" | "CREATED" | "LINKED" | "PASSWORD_RESET";
};

export async function resolveDoctorAccountPlan(
  form: FormData,
  fallbackEmail: string | null,
  options: { isEdit: boolean; existingUserId: string | null },
): Promise<{ plan: DoctorAccountPlan; error: null } | { plan: null; error: string }> {
  const rawMode = formText(form, "accountMode", 20).toUpperCase();

  if (options.existingUserId && (rawMode === "KEEP" || !rawMode)) {
    const resetPassword = String(form.get("resetPassword") ?? "");
    if (resetPassword.length > 0) {
      const passwordError = validatePassword(resetPassword);
      if (passwordError) return { plan: null, error: passwordError };
      return {
        plan: {
          mode: "RESET_PASSWORD",
          userId: options.existingUserId,
          password: resetPassword,
        },
        error: null,
      };
    }
    return { plan: { mode: "KEEP" }, error: null };
  }

  if (rawMode === "NONE" || (!rawMode && options.isEdit)) {
    return { plan: { mode: "NONE" }, error: null };
  }

  if (rawMode === "CREATE") {
    const loginInput = formText(form, "loginEmail", 254) || fallbackEmail || "";
    const isEmailInput = loginInput.includes("@");
    const loginEmail = isEmailInput ? normalizeEmail(loginInput) : fallbackEmail ? normalizeEmail(fallbackEmail) : null;
    const loginUsername = !isEmailInput && loginInput ? normalizeUsername(loginInput) : null;
    if (!loginEmail && !loginUsername) {
      return {
        plan: null,
        error: "Enter a valid login email or username (or fill Contact Email above) to create the doctor's account.",
      };
    }
    if (loginEmail && !isValidEmail(loginEmail)) {
      return {
        plan: null,
        error: "Enter a valid login email address.",
      };
    }
    if (loginUsername && !isValidUsername(loginUsername)) {
      return {
        plan: null,
        error: "Username must be 2–40 characters using letters, numbers, dots, underscores, or hyphens.",
      };
    }
    const loginPassword = String(form.get("loginPassword") ?? "");
    const passwordError = validatePassword(loginPassword);
    if (passwordError) {
      return { plan: null, error: passwordError };
    }
    const duplicateChecks: Array<{ email: string } | { username: string }> = [];
    if (loginEmail) duplicateChecks.push({ email: loginEmail });
    if (loginUsername) duplicateChecks.push({ username: loginUsername });
    const existingUser = await db.user.findFirst({
      where: { OR: duplicateChecks },
      select: { id: true },
    });
    if (existingUser) {
      return {
        plan: null,
        error: "An account with this login email or username already exists. Select 'Link existing user' instead.",
      };
    }
    const doctorRole = await db.role.findFirst({
      where: { code: "DOCTOR", status: "ACTIVE" },
      select: { id: true },
    });
    if (!doctorRole) {
      return {
        plan: null,
        error: "Active DOCTOR role is missing. Run database seed first.",
      };
    }
    return {
      plan: {
        mode: "CREATE",
        email: loginEmail,
        username: loginUsername,
        password: loginPassword,
        roleId: doctorRole.id,
      },
      error: null,
    };
  }

  if (rawMode === "LINK") {
    const linkUserId = formText(form, "linkUserId", 120);
    if (!linkUserId) {
      return { plan: null, error: "Select an existing user account to link." };
    }
    const target = await db.user.findUnique({
      where: { id: linkUserId },
      select: {
        id: true,
        email: true,
        status: true,
        isSuperAdmin: true,
        doctorProfile: { select: { id: true } },
      },
    });
    if (!target || target.isSuperAdmin || target.status === "ARCHIVED") {
      return { plan: null, error: "The selected user account cannot be linked as a doctor." };
    }
    if (target.doctorProfile) {
      return { plan: null, error: "This user is already linked to another doctor profile." };
    }
    const doctorRole = await db.role.findFirst({
      where: { code: "DOCTOR", status: "ACTIVE" },
      select: { id: true },
    });
    if (!doctorRole) {
      return { plan: null, error: "Active DOCTOR role is missing. Run database seed first." };
    }
    return {
      plan: {
        mode: "LINK",
        userId: target.id,
        email: target.email,
        roleId: doctorRole.id,
      },
      error: null,
    };
  }

  return { plan: { mode: "NONE" }, error: null };
}

export async function applyDoctorAccountInTransaction(
  tx: Prisma.TransactionClient,
  plan: DoctorAccountPlan,
  context: {
    actorId: string;
    doctorName: string;
    doctorPhone: string | null;
  },
): Promise<DoctorAccountApplyResult> {
  const now = new Date();

  if (plan.mode === "CREATE") {
    let safePhone: string | null = null;
    if (context.doctorPhone) {
      const phoneOwner = await tx.user.findUnique({
        where: { phone: context.doctorPhone },
        select: { id: true },
      });
      if (!phoneOwner) safePhone = context.doctorPhone;
    }

    const created = await tx.user.create({
      data: {
        name: context.doctorName,
        username: plan.username,
        email: plan.email,
        phone: safePhone,
        passwordHash: await hashPassword(plan.password),
        passwordChangedAt: now,
        emailVerifiedAt: plan.email ? now : null,
        phoneVerifiedAt: safePhone ? now : null,
        status: "ACTIVE",
        roles: {
          create: [
            {
              roleId: plan.roleId,
              dataScope: "ASSIGNED",
              assignedById: context.actorId,
            },
          ],
        },
      },
      select: { id: true, email: true, username: true },
    });

    return {
      userId: created.id,
      loginEmail: created.email ?? created.username,
      action: "CREATED",
    };
  }

  if (plan.mode === "LINK") {
    await tx.user.update({
      where: { id: plan.userId },
      data: { sessionVersion: { increment: 1 } },
    });
    await tx.userRole.upsert({
      where: { userId_roleId: { userId: plan.userId, roleId: plan.roleId } },
      update: { dataScope: "ASSIGNED", assignedById: context.actorId },
      create: {
        userId: plan.userId,
        roleId: plan.roleId,
        dataScope: "ASSIGNED",
        assignedById: context.actorId,
      },
    });
    await tx.session.updateMany({
      where: { userId: plan.userId, revokedAt: null },
      data: { revokedAt: now },
    });

    return {
      userId: plan.userId,
      loginEmail: plan.email,
      action: "LINKED",
    };
  }

  if (plan.mode === "RESET_PASSWORD") {
    const updated = await tx.user.update({
      where: { id: plan.userId },
      data: {
        passwordHash: await hashPassword(plan.password),
        passwordChangedAt: now,
        sessionVersion: { increment: 1 },
      },
      select: { id: true, email: true },
    });
    await tx.session.updateMany({
      where: { userId: plan.userId, revokedAt: null },
      data: { revokedAt: now },
    });

    return {
      userId: updated.id,
      loginEmail: updated.email,
      action: "PASSWORD_RESET",
    };
  }

  return {
    userId: null,
    loginEmail: null,
    action: "NONE",
  };
}

export function nextDoctorCodeFromExisting(codes: readonly string[]): string {
  let maxNum = 0;
  for (const raw of codes) {
    const match = /^DOC-(\d+)$/i.exec(raw.trim());
    if (!match) continue;
    const value = Number.parseInt(match[1] ?? "0", 10);
    if (Number.isFinite(value) && value > maxNum) maxNum = value;
  }
  return `DOC-${String(maxNum + 1).padStart(4, "0")}`;
}

export function buildUniqueDoctorSlug(
  baseSlug: string,
  existingSlugs: ReadonlySet<string>,
): string {
  const cleaned = baseSlug.trim().toLowerCase() || "doctor";
  if (!existingSlugs.has(cleaned)) return cleaned;
  let suffix = 2;
  for (;;) {
    const candidate = `${cleaned.slice(0, 74)}-${suffix}`;
    if (!existingSlugs.has(candidate)) return candidate;
    suffix += 1;
  }
}

export async function ensureDoctorProfileForUser(user: {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
}): Promise<{ id: string; action: "EXISTING" | "LINKED" | "CREATED" } | null> {
  const existing = await db.doctorProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, status: true },
  });
  if (existing) {
    if (existing.status === "ARCHIVED") return null;
    return { id: existing.id, action: "EXISTING" };
  }

  const normalizedEmail = user.email ? normalizeEmail(user.email) : null;
  if (normalizedEmail) {
    const unlinked = await db.doctorProfile.findFirst({
      where: {
        userId: null,
        status: { not: "ARCHIVED" },
        email: { equals: normalizedEmail, mode: "insensitive" },
      },
      select: { id: true, slug: true },
    });
    if (unlinked) {
      await db.doctorProfile.update({
        where: { id: unlinked.id },
        data: { userId: user.id },
      });
      invalidateHealthcareDoctorsCache({ slug: unlinked.slug, doctorId: unlinked.id });
      return { id: unlinked.id, action: "LINKED" };
    }
  }

  const department = await db.medicalDepartment.findFirst({
    where: { isActive: true },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
  if (!department) return null;

  const existingRows = await db.doctorProfile.findMany({
    select: { code: true, slug: true },
  });
  const code = nextDoctorCodeFromExisting(existingRows.map((row) => row.code));
  const existingSlugs = new Set(existingRows.map((row) => row.slug.toLowerCase()));
  const baseSlug = resolveDoctorSlug("", user.name, code);
  const slug = buildUniqueDoctorSlug(baseSlug, existingSlugs);

  try {
    const created = await db.doctorProfile.create({
      data: {
        userId: user.id,
        departmentId: department.id,
        code,
        slug,
        name: user.name.trim().slice(0, 100) || "Doctor",
        email: normalizedEmail,
        phone: user.phone ?? null,
        designation: "Consultant",
        specialization: department.name,
        status: "ACTIVE",
      },
      select: { id: true, slug: true },
    });
    invalidateHealthcareDoctorsCache({ slug: created.slug, doctorId: created.id });
    return { id: created.id, action: "CREATED" };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const found = await db.doctorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (found) return { id: found.id, action: "EXISTING" };
    }
    throw error;
  }
}
