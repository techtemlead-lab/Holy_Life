import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";

function redirectResult(userId: string, key: "error" | "success", value: string): NextResponse {
  const url = appUrl(`/super-admin/administration/users/${userId}`);
  url.searchParams.set(key, value);
  return NextResponse.redirect(url, 303);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
): Promise<NextResponse> {
  const { userId } = await context.params;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) return NextResponse.redirect(appUrl("/super-admin?error=Owner+access+required."), 303);
    if (userId === session.user.id) return redirectResult(userId, "error", "The primary owner account cannot be restored from this screen.");

    const target = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, isSuperAdmin: true },
    });
    if (!target) return redirectResult(userId, "error", "Account was not found.");
    if (target.isSuperAdmin) return redirectResult(userId, "error", "Owner accounts cannot be restored here.");
    if (target.status !== "ARCHIVED") return redirectResult(userId, "success", "Account is already available.");

    await db.user.update({
      where: { id: target.id },
      data: { status: "ACTIVE", sessionVersion: { increment: 1 } },
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      targetType: "User",
      targetId: target.id,
      metadata: { previousStatus: target.status, newStatus: "ACTIVE", reason: "restore" },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return redirectResult(userId, "success", "Account restored. Identity, roles, linked records, and audit history were preserved.");
  } catch (error) {
    console.error("User restore failed", error);
    return redirectResult(userId, "error", "Account could not be restored.");
  }
}
