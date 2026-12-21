import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { publishNotificationEvent } from "@/lib/notifications/realtime";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      notificationId?: unknown;
      all?: unknown;
    };

    const now = new Date();
    if (body.all === true) {
      await db.dashboardNotification.updateMany({
        where: { userId: session.user.id, isRead: false },
        data: { isRead: true, readAt: now },
      });
      publishNotificationEvent({
        type: "read-all",
        userId: session.user.id,
      });
      return NextResponse.json({ ok: true, unreadCount: 0 });
    }

    const notificationId =
      typeof body.notificationId === "string" ? body.notificationId.trim() : "";
    if (!notificationId) {
      return NextResponse.json(
        { error: "Notification ID is required." },
        { status: 400 },
      );
    }

    const result = await db.dashboardNotification.updateMany({
      where: { id: notificationId, userId: session.user.id },
      data: { isRead: true, readAt: now },
    });

    if (!result.count) {
      return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    }

    publishNotificationEvent({
      type: "read",
      userId: session.user.id,
      notificationId,
    });

    const unreadCount = await db.dashboardNotification.count({
      where: { userId: session.user.id, isRead: false },
    });

    return NextResponse.json({ ok: true, unreadCount });
  } catch (error) {
    console.error("Notification read API error", error);
    return NextResponse.json(
      { error: "Notification could not be updated." },
      { status: 400 },
    );
  }
}
