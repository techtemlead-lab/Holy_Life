import { NextRequest, NextResponse } from "next/server";
import { ensureDoctorProfileForUser } from "@/lib/appointments/doctor-account";
import { writeAuditLog } from "@/lib/auth/audit";
import { createOpaqueToken, hashOpaqueToken, hashPassword } from "@/lib/auth/crypto";
import { deliverAuthChallenge } from "@/lib/auth/delivery";
import { isValidEmail, isValidUsername, normalizeEmail, normalizeUsername, validatePassword } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { DATA_SCOPES, type DataScopeValue } from "@/lib/rbac/catalog";
import { appUrl } from "@/lib/http/redirect";

function redirectResult(key: "error" | "success", value: string, invitation?: string): NextResponse {
  const url = appUrl("/super-admin/administration/admins/create");
  url.searchParams.set(key, value);
  if (invitation) url.searchParams.set("invitation", invitation);
  return NextResponse.redirect(url, 303);
}

function redirectAdminResult(userId: string, key: "error" | "success", value: string): NextResponse {
  const url = appUrl(`/super-admin/administration/admins/${userId}`);
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required."), 303);
    const form = await readForm(request);
    const mode = String(form.get("mode") ?? "DIRECT");
    const roleIds = [...new Set(form.getAll("roleId").map(String).filter(Boolean))];

    if (mode !== "DIRECT" && mode !== "INVITATION" && mode !== "PROMOTE") return redirectResult("error", "Invalid account creation mode.");
    if (roleIds.length === 0) return redirectResult("error", "Select at least one admin role.");

    const roles = await db.role.findMany({
      where: { id: { in: roleIds }, isAdminRole: true, status: "ACTIVE" },
      select: { id: true, code: true, name: true, defaultDataScope: true },
    });
    if (roles.length !== roleIds.length) return redirectResult("error", "One or more selected roles are unavailable.");
    const assignsDoctorRole = roles.some((role) => role.code === "DOCTOR");

    const assignments = roles.map((role) => {
      const rawScope = String(form.get(`scope_${role.id}`) ?? role.defaultDataScope) as DataScopeValue;
      if (!DATA_SCOPES.includes(rawScope)) throw new Error(`Invalid data scope for role ${role.id}.`);
      return { roleId: role.id, dataScope: rawScope };
    });

    if (mode === "PROMOTE") {
      const promoteUserId = String(form.get("promoteUserId") ?? "").trim();
      if (!promoteUserId) return redirectResult("error", "Select an existing user to promote.");

      const target = await db.user.findUnique({
        where: { id: promoteUserId },
        include: { roles: { include: { role: { select: { isAdminRole: true } } } } },
      });
      if (!target || target.isSuperAdmin) return redirectResult("error", "The selected user is unavailable.");
      if (target.status === "ARCHIVED") return redirectResult("error", "Restore the archived user before promotion.");
      if (!target.email) return redirectResult("error", "The selected user needs an email address before admin promotion.");
      if (target.roles.some((assignment) => assignment.role.isAdminRole)) {
        return redirectAdminResult(target.id, "error", "This account already has administrative access.");
      }

      const now = new Date();
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: target.id },
          data: { sessionVersion: { increment: 1 } },
        });
        for (const assignment of assignments) {
          await tx.userRole.upsert({
            where: { userId_roleId: { userId: target.id, roleId: assignment.roleId } },
            update: { dataScope: assignment.dataScope, assignedById: session.user.id },
            create: { userId: target.id, roleId: assignment.roleId, dataScope: assignment.dataScope, assignedById: session.user.id },
          });
        }
        await tx.session.updateMany({ where: { userId: target.id, revokedAt: null }, data: { revokedAt: now } });
      });
      await writeAuditLog({
        actorId: session.user.id,
        action: "ROLE_CHANGE",
        targetType: "AdminUser",
        targetId: target.id,
        metadata: {
          mode,
          email: target.email,
          previousRoleIds: target.roles.map((assignment) => assignment.roleId),
          assignments,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      if (assignsDoctorRole) {
        await ensureDoctorProfileForUser({
          id: target.id,
          name: target.name,
          email: target.email,
          phone: target.phone,
        }).catch((err) => {
          console.error("Doctor profile sync on promote failed", err);
        });
      }
      return redirectAdminResult(target.id, "success", "Existing user promoted to role-based admin. Active sessions were revoked so access refreshes immediately.");
    }

    const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
    const usernameRaw = String(form.get("username") ?? "").trim();
    const username = usernameRaw ? normalizeUsername(usernameRaw) : null;
    const emailRaw = String(form.get("email") ?? "").trim();
    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const password = String(form.get("password") ?? "");

    if (name.length < 2 || name.length > 100) return redirectResult("error", "Enter a valid full name.");
    if (!email && !username) return redirectResult("error", "Enter an email address or username.");
    if (email && !isValidEmail(email)) return redirectResult("error", "Enter a valid email address.");
    if (username && !isValidUsername(username)) {
      return redirectResult("error", "Username must be 2–40 characters using letters, numbers, dots, underscores, or hyphens.");
    }
    if (mode === "INVITATION" && !email) {
      return redirectResult("error", "An email address is required when sending an email invitation.");
    }
    if (mode === "DIRECT") {
      const passwordError = validatePassword(password);
      if (passwordError) return redirectResult("error", passwordError);
    }

    const duplicateChecks: Array<{ email: string } | { username: string }> = [];
    if (email) duplicateChecks.push({ email });
    if (username) duplicateChecks.push({ username });
    const existing = await db.user.findFirst({ where: { OR: duplicateChecks }, select: { id: true } });
    if (existing) return redirectResult("error", "An account already exists with this email or username. Use Promote existing user instead.");

    if (mode === "DIRECT") {
      const now = new Date();
      const admin = await db.user.create({
        data: {
          name,
          username,
          email,
          passwordHash: await hashPassword(password),
          passwordChangedAt: now,
          emailVerifiedAt: email ? now : null,
          status: "ACTIVE",
          roles: {
            create: assignments.map((assignment) => ({ ...assignment, assignedById: session.user.id })),
          },
        },
        select: { id: true },
      });
      const baseAudit = { metadata: { mode, email, assignments } };
      await writeAuditLog({
        actorId: session.user.id,
        action: "CREATE",
        targetType: "AdminUser",
        targetId: admin.id,
        metadata: username ? { ...baseAudit.metadata, username } : baseAudit.metadata,
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      if (assignsDoctorRole && email) {
        await ensureDoctorProfileForUser({ id: admin.id, name, email }).catch((err) => {
          console.error("Doctor profile sync on direct create failed", err);
        });
      }
      return redirectResult("success", "Admin account created successfully.");
    }

    if (!email) return redirectResult("error", "An email address is required for invitation mode.");

    const rawToken = createOpaqueToken(32);
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    await db.$transaction(async (tx) => {
      await tx.adminInvitation.updateMany({
        where: { email, consumedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.adminInvitation.create({
        data: {
          email,
          name,
          tokenHash,
          expiresAt,
          invitedById: session.user.id,
          roles: { create: assignments },
        },
      });
    });
    let delivered = false;
    try {
      await deliverAuthChallenge({
        channel: "EMAIL",
        target: email,
        purpose: "ADMIN_INVITE",
        code: "",
        token: rawToken,
      });
      delivered = true;
    } catch (deliveryError) {
      console.warn("Admin invitation delivery is not configured; owner can copy the one-time link.", deliveryError);
    }
    await writeAuditLog({
      actorId: session.user.id,
      action: "INVITE",
      targetType: "AdminInvitation",
      metadata: { email, assignments, expiresAt: expiresAt.toISOString(), delivered },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return redirectResult(
      "success",
      delivered ? "Invitation created and delivered. The one-time URL is also shown below." : "Invitation created. Copy the one-time URL below.",
      rawToken,
    );
  } catch (error) {
    console.error("Admin creation failed", error);
    return redirectResult("error", "Admin account, invitation, or promotion could not be completed.");
  }
}
