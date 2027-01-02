import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";

function wantsJson(request: NextRequest): boolean {
  const contentType = request.headers.get("content-type") ?? "";
  const accept = request.headers.get("accept") ?? "";
  return contentType.includes("application/json") || accept.includes("application/json");
}

export async function POST(request: NextRequest, context: { params: Promise<{ roleId: string }> }): Promise<NextResponse> {
  const { roleId } = await context.params;
  const isJson = wantsJson(request);
  const url = appUrl("/super-admin/administration/roles", resolveRequestOrigin(request));
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      if (isJson) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
      return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required.", resolveRequestOrigin(request)), 303);
    }

    const source = await db.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          where: { allowed: true },
          include: { permission: { select: { id: true, key: true } } },
        },
      },
    });
    if (!source || !source.isAdminRole) {
      if (isJson) return NextResponse.json({ error: "Role not found." }, { status: 404 });
      throw new Error("Role not found.");
    }

    let customName: string | null = null;
    if (request.headers.get("content-type")?.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (body && typeof body.name === "string") {
        customName = body.name.trim().replace(/\s+/g, " ");
      }
    }

    let finalName = "";
    if (customName !== null && customName.length > 0) {
      if (customName.length < 2 || customName.length > 80) {
        return NextResponse.json({ error: "Enter a valid role name (2–80 characters)." }, { status: 400 });
      }
      const duplicate = await db.role.findFirst({
        where: { name: { equals: customName, mode: "insensitive" } },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json({ error: "A role already exists with this name." }, { status: 409 });
      }
      finalName = customName;
    } else {
      let nameSuffix = 1;
      let candidateName = isJson ? `${source.name} (Copy)` : `${source.name} Copy`;
      while (await db.role.findFirst({ where: { name: { equals: candidateName, mode: "insensitive" } }, select: { id: true } })) {
        nameSuffix += 1;
        candidateName = isJson ? `${source.name} (Copy ${nameSuffix})` : `${source.name} Copy ${nameSuffix}`;
      }
      finalName = candidateName;
    }

    let suffix = 1;
    let code = `${source.code}_COPY`.slice(0, 60);
    while (await db.role.findUnique({ where: { code }, select: { id: true } })) {
      suffix += 1;
      const suffixText = `_COPY_${suffix}`;
      code = `${source.code.slice(0, 60 - suffixText.length)}${suffixText}`;
    }

    const clone = await db.role.create({
      data: {
        code,
        name: finalName,
        description: source.description,
        defaultDataScope: source.defaultDataScope,
        isAdminRole: true,
        isSystem: false,
        isMasterAdmin: false,
        permissions: {
          create: source.permissions.map((item) => ({
            permissionId: item.permissionId,
            allowed: true,
            grantedById: session.user.id,
          })),
        },
      },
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

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      targetType: "RoleClone",
      targetId: clone.id,
      metadata: { sourceRoleId: roleId, code, name: finalName },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (isJson) {
      return NextResponse.json(
        {
          ok: true,
          role: {
            ...clone,
            permissionKeys: source.permissions.map((item) => item.permission.key),
            memberCount: 0,
          },
        },
        { status: 201 },
      );
    }

    url.searchParams.set("success", "Role cloned successfully.");
  } catch (error) {
    console.error("Role clone failed", error);
    if (isJson) return NextResponse.json({ error: "Role could not be cloned." }, { status: 500 });
    url.searchParams.set("error", "Role could not be cloned.");
  }
  return NextResponse.redirect(url, 303);
}
