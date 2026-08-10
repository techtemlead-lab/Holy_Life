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
    if (userId === session.user.id) return redirectResult(userId, "error", "The primary owner account cannot be archived.");

    const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, status: true, isSuperAdmin: true } });
    if (!target) return redirectResult(userId, "error", "Account was not found.");
    if (target.isSuperAdmin) return redirectResult(userId, "error", "Owner accounts cannot be archived.");
    if (target.status === "ARCHIVED") return redirectResult(userId, "success", "Account is already archived.");

    const now = new Date();
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: target.id }, data: { status: "ARCHIVED", sessionVersion: { increment: 1 } } });
      await tx.session.updateMany({ where: { userId: target.id, revokedAt: null }, data: { revokedAt: now } });
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "ARCHIVE",
      targetType: "User",
      targetId: target.id,
      metadata: { previousStatus: target.status },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return redirectResult(userId, "success", "Account archived and active sessions revoked.");
  } catch (error) {
    console.error("User archive failed", error);
    return redirectResult(userId, "error", "Account could not be archived.");
  }
}
