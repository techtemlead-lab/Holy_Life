import { NextRequest, NextResponse } from "next/server";
import { ensureDoctorProfileForUser } from "@/lib/appointments/doctor-account";
import { writeAuditLog } from "@/lib/auth/audit";
import { createOpaqueToken, hashOpaqueToken, hashPassword } from "@/lib/auth/crypto";
import { deliverAuthChallenge } from "@/lib/auth/delivery";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { isValidEmail, isValidUsername, normalizeEmail, normalizePhone, normalizeUsername, validatePassword } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { DATA_SCOPES, type DataScopeValue } from "@/lib/rbac/catalog";
import { appUrl } from "@/lib/http/redirect";

function redirectResult(request: NextRequest, key: "error" | "success", value: string, invitation?: string): NextResponse {
  const url = appUrl("/super-admin/administration/admins/create", resolveRequestOrigin(request));
  url.searchParams.set(key, value);
  if (invitation) url.searchParams.set("invitation", invitation);
  return NextResponse.redirect(url, 303);
}

function redirectAdminResult(request: NextRequest, userId: string, key: "error" | "success", value: string): NextResponse {
  const url = appUrl(`/super-admin/administration/admins/${userId}`, resolveRequestOrigin(request));
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const isJson = request.headers.get("content-type")?.includes("application/json") ?? false;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      if (isJson) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
      return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required.", resolveRequestOrigin(request)), 303);
    }

    if (isJson) {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });

      const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
      const email = normalizeEmail(String(body.email ?? ""));
      const rawPhone = String(body.phone ?? "").trim();
      const phone = rawPhone ? normalizePhone(rawPhone) : null;
      const password = String(body.password ?? "");
      const incomingRoleIds = Array.isArray(body.roleIds) ? body.roleIds : [];
      const roleIds = [...new Set(incomingRoleIds.map(String).filter(Boolean))];
      const rawScope = String(body.dataScope ?? "DEPARTMENT") as DataScopeValue;
      const dataScope: DataScopeValue = DATA_SCOPES.includes(rawScope) ? rawScope : "DEPARTMENT";

      if (name.length < 2 || name.length > 100) {
        return NextResponse.json({ error: "Enter a valid full name." }, { status: 400 });
      }
      if (!isValidEmail(email)) {
        return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
      }
      const passwordError = validatePassword(password);
      if (passwordError) {
        return NextResponse.json({ error: passwordError }, { status: 400 });
      }
      if (roleIds.length === 0) {
        return NextResponse.json({ error: "Select at least one admin role." }, { status: 400 });
      }

      const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) {
        return NextResponse.json({ error: "An account already exists with this email." }, { status: 409 });
      }
      if (phone) {
        const phoneExisting = await db.user.findUnique({ where: { phone }, select: { id: true } });
        if (phoneExisting) {
          return NextResponse.json({ error: "An account already exists with this phone number." }, { status: 409 });
        }
      }

      const roles = await db.role.findMany({
        where: { id: { in: roleIds }, isAdminRole: true, status: "ACTIVE" },
        select: { id: true, code: true, name: true, isMasterAdmin: true },
      });
      if (roles.length !== roleIds.length) {
        return NextResponse.json({ error: "One or more selected roles are unavailable." }, { status: 400 });
      }

      const assignments = roles.map((role) => ({ roleId: role.id, dataScope }));
      const assignsDoctorRole = roles.some((role) => role.code === "DOCTOR");
      const now = new Date();

      const staff = await db.user.create({
        data: {
          name,
          email,
          phone,
          passwordHash: await hashPassword(password),
          passwordChangedAt: now,
          emailVerifiedAt: now,
          status: "ACTIVE",
          roles: {
            create: assignments.map((assignment) => ({ ...assignment, assignedById: session.user.id })),
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          isSuperAdmin: true,
          updatedAt: true,
          roles: {
            select: {
              dataScope: true,
              role: { select: { id: true, name: true, code: true, isMasterAdmin: true } },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: session.user.id,
        action: "CREATE",
        targetType: "AdminUser",
        targetId: staff.id,
        metadata: { mode: "DIRECT", email, assignments },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });

      if (assignsDoctorRole) {
        await ensureDoctorProfileForUser({ id: staff.id, name, email, phone }).catch((err) => {
          console.error("Doctor profile sync on direct create failed", err);
        });
      }

      return NextResponse.json(
        {
          ok: true,
          staff: {
            id: staff.id,
            name: staff.name,
            email: staff.email,
            phone: staff.phone,
            status: staff.status,
            isSuperAdmin: staff.isSuperAdmin,
            lastActiveAt: null,
            roles: staff.roles.map((item) => ({
              roleId: item.role.id,
              roleName: item.role.name,
              roleCode: item.role.code,
              isMasterAdmin: item.role.isMasterAdmin,
              dataScope: item.dataScope,
            })),
          },
        },
        { status: 201 },
      );
    }

    const form = await readForm(request);
    const mode = String(form.get("mode") ?? "DIRECT");
    const roleIds = [...new Set(form.getAll("roleId").map(String).filter(Boolean))];

    if (mode !== "DIRECT" && mode !== "INVITATION" && mode !== "PROMOTE") return redirectResult(request, "error", "Invalid account creation mode.");
    if (roleIds.length === 0) return redirectResult(request, "error", "Select at least one admin role.");

    const roles = await db.role.findMany({
      where: { id: { in: roleIds }, isAdminRole: true, status: "ACTIVE" },
      select: { id: true, code: true, name: true, defaultDataScope: true },
    });
    if (roles.length !== roleIds.length) return redirectResult(request, "error", "One or more selected roles are unavailable.");
    const assignsDoctorRole = roles.some((role) => role.code === "DOCTOR");

    const assignments = roles.map((role) => {
      const rawScope = String(form.get(`scope_${role.id}`) ?? role.defaultDataScope) as DataScopeValue;
      if (!DATA_SCOPES.includes(rawScope)) throw new Error(`Invalid data scope for role ${role.id}.`);
      return { roleId: role.id, dataScope: rawScope };
    });

    if (mode === "PROMOTE") {
      const promoteUserId = String(form.get("promoteUserId") ?? "").trim();
      if (!promoteUserId) return redirectResult(request, "error", "Select an existing user to promote.");

      const target = await db.user.findUnique({
        where: { id: promoteUserId },
        include: { roles: { include: { role: { select: { isAdminRole: true } } } } },
      });
      if (!target || target.isSuperAdmin) return redirectResult(request, "error", "The selected user is unavailable.");
      if (target.status === "ARCHIVED") return redirectResult(request, "error", "Restore the archived user before promotion.");
      if (!target.email) return redirectResult(request, "error", "The selected user needs an email address before admin promotion.");
      if (target.roles.some((assignment) => assignment.role.isAdminRole)) {
        return redirectAdminResult(request, target.id, "error", "This account already has administrative access.");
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
      return redirectAdminResult(request, target.id, "success", "Existing user promoted to role-based admin. Active sessions were revoked so access refreshes immediately.");
    }

    const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
    const usernameRaw = String(form.get("username") ?? "").trim();
    const username = usernameRaw ? normalizeUsername(usernameRaw) : null;
    const emailRaw = String(form.get("email") ?? "").trim();
    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const password = String(form.get("password") ?? "");

    if (name.length < 2 || name.length > 100) return redirectResult(request, "error", "Enter a valid full name.");
    if (!email && !username) return redirectResult(request, "error", "Enter an email address or username.");
    if (email && !isValidEmail(email)) return redirectResult(request, "error", "Enter a valid email address.");
    if (username && !isValidUsername(username)) {
      return redirectResult(request, "error", "Username must be 2–40 characters using letters, numbers, dots, underscores, or hyphens.");
    }
    if (mode === "INVITATION" && !email) {
      return redirectResult(request, "error", "An email address is required when sending an email invitation.");
    }
    if (mode === "DIRECT") {
      const passwordError = validatePassword(password);
      if (passwordError) return redirectResult(request, "error", passwordError);
    }

    const duplicateChecks: Array<{ email: string } | { username: string }> = [];
    if (email) duplicateChecks.push({ email });
    if (username) duplicateChecks.push({ username });
    const existing = await db.user.findFirst({ where: { OR: duplicateChecks }, select: { id: true } });
    if (existing) return redirectResult(request, "error", "An account already exists with this email or username. Use Promote existing user instead.");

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
      return redirectResult(request, "success", "Admin account created successfully.");
    }

    if (!email) return redirectResult(request, "error", "An email address is required for invitation mode.");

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
      request,
      "success",
      delivered ? "Invitation created and delivered. The one-time URL is also shown below." : "Invitation created. Copy the one-time URL below.",
      rawToken,
    );
  } catch (error) {
    console.error("Admin creation failed", error);
    if (isJson) return NextResponse.json({ error: "Staff account could not be created." }, { status: 500 });
    return redirectResult(request, "error", "Admin account, invitation, or promotion could not be completed.");
  }
}
