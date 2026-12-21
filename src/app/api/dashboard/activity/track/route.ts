import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import {
  inferDepartmentFromPath,
  sanitizeTrackedPath,
} from "@/lib/dashboard/activity-audit-utils";
import { db } from "@/lib/db";

export async function POST(request: NextRequest): Promise<Response> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return new Response(null, { status: 204 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      path?: unknown;
      title?: unknown;
      referrer?: unknown;
      surface?: unknown;
    };

    const cleanPath =
      typeof body.path === "string" ? sanitizeTrackedPath(body.path) : null;
    if (!cleanPath || cleanPath.startsWith("/api/")) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const tenSecondsAgo = new Date(Date.now() - 10_000);
    const recentDuplicate = await db.auditLog.findFirst({
      where: {
        actorId: session.user.id,
        action: "PAGE_VIEW",
        targetId: cleanPath,
        createdAt: { gte: tenSecondsAgo },
      },
      select: { id: true },
    });

    if (recentDuplicate) {
      return NextResponse.json({ ok: true, deduped: true });
    }

    const title =
      typeof body.title === "string" ? body.title.trim().slice(0, 140) : undefined;
    const referrer =
      typeof body.referrer === "string"
        ? sanitizeTrackedPath(body.referrer) ?? undefined
        : undefined;
    const surface =
      typeof body.surface === "string" ? body.surface.trim().slice(0, 24) : undefined;

    await writeAuditLog({
      actorId: session.user.id,
      action: "PAGE_VIEW",
      department: inferDepartmentFromPath(cleanPath),
      targetType: "PageVisit",
      targetId: cleanPath,
      metadata: {
        path: cleanPath,
        ...(title ? { title } : {}),
        ...(referrer && referrer !== cleanPath ? { referrer } : {}),
        ...(surface ? { surface } : {}),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Activity page-view tracking error", error);
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
