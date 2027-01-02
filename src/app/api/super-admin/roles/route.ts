import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { resolveRequestOrigin } from "@/lib/auth/hosts";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { DATA_SCOPES, PERMISSION_KEYS, type DataScopeValue } from "@/lib/rbac/catalog";
import { normalizeRoleCode, validateRoleCode } from "@/lib/rbac/role-code";
import { appUrl } from "@/lib/http/redirect";

function wantsJson(request: NextRequest): boolean {
  const contentType = request.headers.get("content-type") ?? "";
  const accept = request.headers.get("accept") ?? "";
  return contentType.includes("application/json") || accept.includes("application/json");
}

function redirectResult(
  request: NextRequest,
  key: "error" | "success",
  value: string,
  path = "/super-admin/administration/roles/create",
): NextResponse {
  const url = appUrl(path, resolveRequestOrigin(request));
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

async function generateUniqueRoleCode(baseName: string): Promise<string> {
  const normalized = normalizeRoleCode(baseName);
  const baseCode = validateRoleCode(normalized) ? normalized : `ROLE_${normalized || "CUSTOM"}`;
  let candidate = baseCode.slice(0, 60);
  let suffix = 1;
  while (await db.role.findUnique({ where: { code: candidate }, select: { id: true } })) {
    suffix += 1;
    const suffixText = `_${suffix}`;
    candidate = `${baseCode.slice(0, 60 - suffixText.length)}${suffixText}`;
  }
  return candidate;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const isJson = wantsJson(request);
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      if (isJson) return NextResponse.json({ error: "Owner access required." }, { status: 403 });
      return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required.", resolveRequestOrigin(request)), 303);
    }

    let name = "";
    let rawCode = "";
    let description: string | null = null;
    let defaultDataScope: DataScopeValue = "DEPARTMENT";
    let permissionKeys: string[] = [];

    if (request.headers.get("content-type")?.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) {
        return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
      }
      name = String(body.name ?? "").trim().replace(/\s+/g, " ");
      rawCode = String(body.code ?? "").trim();
      description = String(body.description ?? "").trim().slice(0, 500) || null;
      defaultDataScope = String(body.defaultDataScope ?? "DEPARTMENT") as DataScopeValue;
      const incomingKeys = Array.isArray(body.permissionKeys) ? body.permissionKeys : [];
      permissionKeys = [...new Set(incomingKeys.map(String).filter((key) => PERMISSION_KEYS.has(key)))];
    } else {
      const form = await readForm(request);
      name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
      rawCode = String(form.get("code") ?? name);
      description = String(form.get("description") ?? "").trim().slice(0, 500) || null;
      defaultDataScope = String(form.get("defaultDataScope") ?? "DEPARTMENT") as DataScopeValue;
      permissionKeys = [...new Set(form.getAll("permissionKey").map(String).filter((key) => PERMISSION_KEYS.has(key)))];
    }

    if (name.length < 2 || name.length > 80) {
      if (isJson) return NextResponse.json({ error: "Enter a valid role name (2–80 characters)." }, { status: 400 });
      return redirectResult(request, "error", "Enter a valid role name.");
    }
    if (!DATA_SCOPES.includes(defaultDataScope)) {
      if (isJson) return NextResponse.json({ error: "Invalid data scope." }, { status: 400 });
      return redirectResult(request, "error", "Invalid data scope.");
    }

    const nameDuplicate = await db.role.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
    if (nameDuplicate) {
      if (isJson) return NextResponse.json({ error: "A role already exists with this name." }, { status: 409 });
      return redirectResult(request, "error", "A role already exists with this name or code.");
    }

    let code: string;
    if (isJson) {
      code = await generateUniqueRoleCode(rawCode || name);
    } else {
      code = normalizeRoleCode(rawCode || name);
      if (!validateRoleCode(code)) {
        return redirectResult(request, "error", "Role code must start with a letter and use A-Z, 0-9, or underscore.");
      }
      const codeDuplicate = await db.role.findUnique({ where: { code }, select: { id: true } });
      if (codeDuplicate) {
        return redirectResult(request, "error", "A role already exists with this name or code.");
      }
    }

    const permissions = permissionKeys.length
      ? await db.permission.findMany({ where: { key: { in: permissionKeys } }, select: { id: true, key: true } })
      : [];

    const role = await db.role.create({
      data: {
        code,
        name,
        description,
        defaultDataScope,
        isAdminRole: true,
        isSystem: false,
        isMasterAdmin: false,
        permissions: {
          create: permissions.map((item) => ({
            permissionId: item.id,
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
      targetType: "Role",
      targetId: role.id,
      metadata: { code, permissionCount: permissions.length, defaultDataScope },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    if (isJson) {
      return NextResponse.json(
        {
          ok: true,
          role: {
            ...role,
            permissionKeys: permissions.map((item) => item.key),
            memberCount: 0,
          },
        },
        { status: 201 },
      );
    }

    return redirectResult(request, "success", "Custom role created.", "/super-admin/administration/roles");
  } catch (error) {
    console.error("Role creation failed", error);
    if (isJson) return NextResponse.json({ error: "Role could not be created." }, { status: 500 });
    return redirectResult(request, "error", "Role could not be created.");
  }
}
