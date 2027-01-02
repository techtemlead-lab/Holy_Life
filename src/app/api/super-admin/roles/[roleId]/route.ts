import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { DATA_SCOPES, PERMISSION_KEYS, type DataScopeValue } from "@/lib/rbac/catalog";
import { appUrl } from "@/lib/http/redirect";

function redirectResult(request: NextRequest, roleId: string, key: "error" | "success", value: string): NextResponse {
  const url = appUrl(`/super-admin/administration/roles/${roleId}`, resolveRequestOrigin(request));
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest, context: { params: Promise<{ roleId: string }> }): Promise<NextResponse> {
  const { roleId } = await context.params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required.", resolveRequestOrigin(request)), 303);
    }
    const form = await readForm(request);
    const role = await db.role.findUnique({
      where: { id: roleId },
      include: {
        users: { include: { user: { select: { isSuperAdmin: true } } } },
        permissions: { select: { permission: { select: { key: true } } } },
      },
    });
    if (!role || !role.isAdminRole) return redirectResult(request, roleId, "error", "Role was not found.");
    const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
    const description = String(form.get("description") ?? "").trim().slice(0, 500) || null;
    const defaultDataScope = String(form.get("defaultDataScope") ?? role.defaultDataScope) as DataScopeValue;
    if (name.length < 2 || name.length > 80) return redirectResult(request, roleId, "error", "Enter a valid role name.");
    if (!DATA_SCOPES.includes(defaultDataScope)) return redirectResult(request, roleId, "error", "Invalid data scope.");
    const nameDuplicate = await db.role.findFirst({
      where: { id: { not: roleId }, name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
    if (nameDuplicate) return redirectResult(request, roleId, "error", "Another role already uses this name.");
    const requested = [...new Set(form.getAll("permissionKey").map(String).filter((key) => PERMISSION_KEYS.has(key)))];
    const permissions = await db.permission.findMany({ where: { key: { in: requested } }, select: { id: true, key: true } });
    const permissionIds = permissions.map((item) => item.id);
    const userIds = role.users.filter((item) => !item.user.isSuperAdmin).map((item) => item.userId);
    const now = new Date();

    await db.$transaction(async (tx) => {
      await tx.role.update({ where: { id: roleId }, data: { name, description, defaultDataScope } });
      await tx.rolePermission.deleteMany({ where: { roleId, permissionId: { notIn: permissionIds.length ? permissionIds : ["__none__"] } } });
      for (const permissionId of permissionIds) {
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId, permissionId } },
          update: { allowed: true, grantedById: session.user.id },
          create: { roleId, permissionId, allowed: true, grantedById: session.user.id },
        });
      }
      if (userIds.length > 0) {
        await tx.user.updateMany({ where: { id: { in: userIds }, isSuperAdmin: false }, data: { sessionVersion: { increment: 1 } } });
        await tx.session.updateMany({ where: { userId: { in: userIds }, revokedAt: null }, data: { revokedAt: now } });
      }
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "PERMISSION_CHANGE",
      targetType: "Role",
      targetId: roleId,
      metadata: {
        previousPermissionKeys: role.permissions.map((item) => item.permission.key),
        permissionKeys: permissions.map((item) => item.key),
        affectedUserCount: userIds.length,
        defaultDataScope,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return redirectResult(request, roleId, "success", "Role saved. Affected admin sessions were revoked.");
  } catch (error) {
    console.error("Role update failed", error);
    return redirectResult(request, roleId, "error", "Role could not be updated.");
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ roleId: string }> }): Promise<NextResponse> {
  const { roleId } = await context.params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.json({ error: "Owner access required." }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const role = await db.role.findUnique({
      where: { id: roleId },
      include: {
        users: { include: { user: { select: { isSuperAdmin: true } } } },
        permissions: { select: { permission: { select: { key: true } } } },
      },
    });
    if (!role || !role.isAdminRole) {
      return NextResponse.json({ error: "Role was not found." }, { status: 404 });
    }
    if (role.isSystem || role.isMasterAdmin) {
      return NextResponse.json(
        { error: "System roles are read-only. Clone the role to customize permissions." },
        { status: 403 },
      );
    }

    const name = body.name !== undefined ? String(body.name).trim().replace(/\s+/g, " ") : role.name;
    const description =
      body.description !== undefined
        ? String(body.description ?? "").trim().slice(0, 500) || null
        : role.description;
    const defaultDataScope = (
      body.defaultDataScope !== undefined ? String(body.defaultDataScope) : role.defaultDataScope
    ) as DataScopeValue;

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json({ error: "Enter a valid role name (2–80 characters)." }, { status: 400 });
    }
    if (!DATA_SCOPES.includes(defaultDataScope)) {
      return NextResponse.json({ error: "Invalid data scope." }, { status: 400 });
    }

    const nameDuplicate = await db.role.findFirst({
      where: { id: { not: roleId }, name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
    if (nameDuplicate) {
      return NextResponse.json({ error: "Another role already uses this name." }, { status: 409 });
    }

    const requested = Array.isArray(body.permissionKeys)
      ? [...new Set(body.permissionKeys.map(String).filter((key) => PERMISSION_KEYS.has(key)))]
      : role.permissions.map((item) => item.permission.key);

    const permissions = requested.length
      ? await db.permission.findMany({ where: { key: { in: requested } }, select: { id: true, key: true } })
      : [];
    const permissionIds = permissions.map((item) => item.id);
    const userIds = role.users.filter((item) => !item.user.isSuperAdmin).map((item) => item.userId);
    const now = new Date();

    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.role.update({
        where: { id: roleId },
        data: { name, description, defaultDataScope },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          defaultDataScope: true,
          isSystem: true,
          isMasterAdmin: true,
          status: true,
        },
      });
      await tx.rolePermission.deleteMany({
        where: { roleId, permissionId: { notIn: permissionIds.length ? permissionIds : ["__none__"] } },
      });
      for (const permissionId of permissionIds) {
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId, permissionId } },
          update: { allowed: true, grantedById: session.user.id },
          create: { roleId, permissionId, allowed: true, grantedById: session.user.id },
        });
      }
      if (userIds.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: userIds }, isSuperAdmin: false },
          data: { sessionVersion: { increment: 1 } },
        });
        await tx.session.updateMany({
          where: { userId: { in: userIds }, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      return saved;
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "PERMISSION_CHANGE",
      targetType: "Role",
      targetId: roleId,
      metadata: {
        previousPermissionKeys: role.permissions.map((item) => item.permission.key),
        permissionKeys: permissions.map((item) => item.key),
        affectedUserCount: userIds.length,
        defaultDataScope,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({
      ok: true,
      role: {
        ...updated,
        permissionKeys: permissions.map((item) => item.key),
        memberCount: role.users.length,
      },
    });
  } catch (error) {
    console.error("Role PATCH failed", error);
    return NextResponse.json({ error: "Role could not be updated." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ roleId: string }> }): Promise<NextResponse> {
  const { roleId } = await context.params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.json({ error: "Owner access required." }, { status: 403 });
    }

    const role = await db.role.findUnique({
      where: { id: roleId },
      include: { _count: { select: { users: true, invitationRoles: true } } },
    });
    if (!role || !role.isAdminRole) {
      return NextResponse.json({ error: "Role was not found." }, { status: 404 });
    }
    if (role.isSystem || role.isMasterAdmin) {
      return NextResponse.json({ error: "System roles cannot be deleted." }, { status: 403 });
    }
    if (role._count.users > 0) {
      return NextResponse.json(
        { error: "Reassign all staff members before deleting this role." },
        { status: 409 },
      );
    }

    const hasInvitations = role._count.invitationRoles > 0;
    if (hasInvitations) {
      await db.role.update({
        where: { id: roleId },
        data: { status: "ARCHIVED", archivedAt: new Date() },
      });
      await writeAuditLog({
        actorId: session.user.id,
        action: "ARCHIVE",
        targetType: "Role",
        targetId: roleId,
        metadata: { code: role.code, name: role.name, archivedDueToInvitations: true },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      return NextResponse.json({ ok: true, deleted: false, archived: true });
    }

    await db.role.delete({ where: { id: roleId } });
    await writeAuditLog({
      actorId: session.user.id,
      action: "ARCHIVE",
      targetType: "Role",
      targetId: roleId,
      metadata: { code: role.code, name: role.name, deleted: true },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return NextResponse.json({ ok: true, deleted: true, archived: false });
  } catch (error) {
    console.error("Role DELETE failed", error);
    return NextResponse.json({ error: "Role could not be deleted." }, { status: 500 });
  }
}
