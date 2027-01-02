import { NextRequest, NextResponse } from "next/server";
import { ensureDoctorProfileForUser } from "@/lib/appointments/doctor-account";
import { writeAuditLog } from "@/lib/auth/audit";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { isValidEmail, normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { DATA_SCOPES, type DataScopeValue } from "@/lib/rbac/catalog";
import { appUrl } from "@/lib/http/redirect";

function redirectResult(request: NextRequest, userId: string, key: "error" | "success", value: string): NextResponse {
  const url = appUrl(`/super-admin/administration/admins/${userId}`, resolveRequestOrigin(request));
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest, context: { params: Promise<{ userId: string }> }): Promise<NextResponse> {
  const { userId } = await context.params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required.", resolveRequestOrigin(request)), 303);
    }
    if (userId === session.user.id) return redirectResult(request, userId, "error", "The primary owner cannot be modified here.");
    const form = await readForm(request);
    const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
    const email = normalizeEmail(String(form.get("email") ?? ""));
    const status = String(form.get("status") ?? "ACTIVE");
    const roleIds = [...new Set(form.getAll("roleId").map(String).filter(Boolean))];
    if (name.length < 2 || name.length > 100) return redirectResult(request, userId, "error", "Enter a valid full name.");
    if (!isValidEmail(email)) return redirectResult(request, userId, "error", "Enter a valid email address.");
    if (status !== "ACTIVE" && status !== "SUSPENDED") return redirectResult(request, userId, "error", "Invalid account status.");
    if (roleIds.length === 0) return redirectResult(request, userId, "error", "Select at least one role.");

    const target = await db.user.findUnique({ where: { id: userId }, include: { roles: true } });
    if (!target || target.isSuperAdmin) return redirectResult(request, userId, "error", "Admin account was not found.");
    const duplicate = await db.user.findFirst({ where: { email, id: { not: userId } }, select: { id: true } });
    if (duplicate) return redirectResult(request, userId, "error", "Another account already uses this email.");
    const roles = await db.role.findMany({ where: { id: { in: roleIds }, isAdminRole: true, status: "ACTIVE" }, select: { id: true, code: true } });
    if (roles.length !== roleIds.length) return redirectResult(request, userId, "error", "One or more selected roles are unavailable.");
    const assignsDoctorRole = roles.some((role) => role.code === "DOCTOR");

    const assignments = roleIds.map((roleId) => {
      const rawScope = String(form.get(`scope_${roleId}`) ?? "DEPARTMENT") as DataScopeValue;
      const dataScope: DataScopeValue = DATA_SCOPES.includes(rawScope) ? rawScope : "DEPARTMENT";
      return { roleId, dataScope };
    });
    const now = new Date();
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { name, email, status, sessionVersion: { increment: 1 } },
      });
      await tx.userRole.deleteMany({ where: { userId, roleId: { notIn: roleIds } } });
      for (const assignment of assignments) {
        await tx.userRole.upsert({
          where: { userId_roleId: { userId, roleId: assignment.roleId } },
          update: { dataScope: assignment.dataScope, assignedById: session.user.id },
          create: { userId, roleId: assignment.roleId, dataScope: assignment.dataScope, assignedById: session.user.id },
        });
      }
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "ROLE_CHANGE",
      targetType: "AdminUser",
      targetId: userId,
      metadata: {
        previousStatus: target.status,
        status,
        previousRoleIds: target.roles.map((item) => item.roleId),
        assignments,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    if (assignsDoctorRole) {
      await ensureDoctorProfileForUser({
        id: userId,
        name,
        email,
        phone: target.phone,
      }).catch((err) => {
        console.error("Doctor profile sync on admin update failed", err);
      });
    }
    return redirectResult(request, userId, "success", "Admin updated. Existing sessions were revoked so permissions refresh immediately.");
  } catch (error) {
    console.error("Admin update failed", error);
    return redirectResult(request, userId, "error", "Admin account could not be updated.");
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ userId: string }> }): Promise<NextResponse> {
  const { userId } = await context.params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.json({ error: "Owner access required." }, { status: 403 });
    }
    if (userId === session.user.id) {
      return NextResponse.json({ error: "The primary owner account cannot be modified here." }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const target = await db.user.findUnique({ where: { id: userId }, include: { roles: true } });
    if (!target || target.isSuperAdmin) {
      return NextResponse.json({ error: "Owner or missing staff account cannot be modified." }, { status: 403 });
    }

    const name = body.name !== undefined ? String(body.name).trim().replace(/\s+/g, " ") : target.name;
    const email = body.email !== undefined ? normalizeEmail(String(body.email)) : target.email ?? "";
    const phone =
      body.phone !== undefined
        ? String(body.phone ?? "").trim()
          ? normalizePhone(String(body.phone))
          : null
        : target.phone;
    const status = body.status !== undefined ? String(body.status) : target.status;

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json({ error: "Enter a valid full name." }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (status !== "ACTIVE" && status !== "SUSPENDED") {
      return NextResponse.json({ error: "Invalid account status." }, { status: 400 });
    }

    const emailDuplicate = await db.user.findFirst({
      where: { email, id: { not: userId } },
      select: { id: true },
    });
    if (emailDuplicate) {
      return NextResponse.json({ error: "Another account already uses this email." }, { status: 409 });
    }
    if (phone && phone !== target.phone) {
      const phoneDuplicate = await db.user.findFirst({
        where: { phone, id: { not: userId } },
        select: { id: true },
      });
      if (phoneDuplicate) {
        return NextResponse.json({ error: "Another account already uses this phone number." }, { status: 409 });
      }
    }

    const updateRoles = Array.isArray(body.roleIds);
    const requestedRoleIds = updateRoles ? [...new Set((body.roleIds as unknown[]).map(String).filter(Boolean))] : null;
    if (requestedRoleIds && requestedRoleIds.length === 0) {
      return NextResponse.json({ error: "Select at least one role." }, { status: 400 });
    }

    let assignments: Array<{ roleId: string; dataScope: DataScopeValue }> | null = null;
    let assignsDoctorRole = false;

    if (requestedRoleIds) {
      const roles = await db.role.findMany({
        where: { id: { in: requestedRoleIds }, isAdminRole: true, status: "ACTIVE" },
        select: { id: true, code: true },
      });
      if (roles.length !== requestedRoleIds.length) {
        return NextResponse.json({ error: "One or more selected roles are unavailable." }, { status: 400 });
      }
      const rawScope = String(body.dataScope ?? "DEPARTMENT") as DataScopeValue;
      const dataScope: DataScopeValue = DATA_SCOPES.includes(rawScope) ? rawScope : "DEPARTMENT";
      assignments = roles.map((role) => ({ roleId: role.id, dataScope }));
      assignsDoctorRole = roles.some((role) => role.code === "DOCTOR");
    }

    const now = new Date();
    const updated = await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { name, email, phone, status, sessionVersion: { increment: 1 } },
      });
      if (assignments && requestedRoleIds) {
        await tx.userRole.deleteMany({ where: { userId, roleId: { notIn: requestedRoleIds } } });
        for (const assignment of assignments) {
          await tx.userRole.upsert({
            where: { userId_roleId: { userId, roleId: assignment.roleId } },
            update: { dataScope: assignment.dataScope, assignedById: session.user.id },
            create: { userId, roleId: assignment.roleId, dataScope: assignment.dataScope, assignedById: session.user.id },
          });
        }
      }
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
      return tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          isSuperAdmin: true,
          sessions: { orderBy: { lastSeenAt: "desc" }, take: 1, select: { lastSeenAt: true } },
          roles: {
            select: {
              dataScope: true,
              role: { select: { id: true, name: true, code: true, isMasterAdmin: true } },
            },
          },
        },
      });
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "ROLE_CHANGE",
      targetType: "AdminUser",
      targetId: userId,
      metadata: {
        previousStatus: target.status,
        status,
        previousRoleIds: target.roles.map((item) => item.roleId),
        assignments: assignments ?? target.roles.map((item) => ({ roleId: item.roleId, dataScope: item.dataScope })),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (assignsDoctorRole) {
      await ensureDoctorProfileForUser({ id: userId, name, email, phone }).catch((err) => {
        console.error("Doctor profile sync on admin PATCH failed", err);
      });
    }

    return NextResponse.json({
      ok: true,
      staff: updated
        ? {
            id: updated.id,
            name: updated.name,
            email: updated.email,
            phone: updated.phone,
            status: updated.status,
            isSuperAdmin: updated.isSuperAdmin,
            lastActiveAt: updated.sessions[0]?.lastSeenAt.toISOString() ?? null,
            roles: updated.roles.map((item) => ({
              roleId: item.role.id,
              roleName: item.role.name,
              roleCode: item.role.code,
              isMasterAdmin: item.role.isMasterAdmin,
              dataScope: item.dataScope,
            })),
          }
        : null,
    });
  } catch (error) {
    console.error("Admin PATCH failed", error);
    return NextResponse.json({ error: "Staff account could not be updated." }, { status: 500 });
  }
}
