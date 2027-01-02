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
    const role = await db.role.findUnique({ where: { id: roleId }, include: { _count: { select: { users: true } } } });
    if (!role || role.isSystem || role.isMasterAdmin) {
      if (isJson) return NextResponse.json({ error: "Protected or missing role." }, { status: 403 });
      throw new Error("Protected or missing role.");
    }
    if (role._count.users > 0) {
      if (isJson) return NextResponse.json({ error: "Role is assigned to users." }, { status: 409 });
      throw new Error("Role is assigned to users.");
    }
    await db.role.update({ where: { id: roleId }, data: { status: "ARCHIVED", archivedAt: new Date() } });
    await writeAuditLog({
      actorId: session.user.id,
      action: "ARCHIVE",
      targetType: "Role",
      targetId: roleId,
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    if (isJson) return NextResponse.json({ ok: true });
    url.searchParams.set("success", "Custom role archived.");
  } catch (error) {
    console.error("Role archive failed", error);
    if (isJson) return NextResponse.json({ error: "Role cannot be archived while protected or assigned." }, { status: 500 });
    url.searchParams.set("error", "Role cannot be archived while protected or assigned.");
  }
  return NextResponse.redirect(url, 303);
}
