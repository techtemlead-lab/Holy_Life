import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";
import { assertSameOrigin, readForm, safeReturnTo } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dashboardRedirect } from "@/lib/dashboard/api";
import { publishNotificationEvent } from "@/lib/notifications/realtime";

export async function POST(request: NextRequest, { params }: { params: Promise<{ notificationId: string }> }): Promise<NextResponse> {
  const fallback = "/dashboard/notifications";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return NextResponse.redirect(appUrl(`/login?returnTo=${encodeURIComponent(fallback)}`), 303);
    const wantsJson = request.headers.get("accept")?.includes("application/json");
    const form = wantsJson ? null : await readForm(request);
    const returnTo = form ? safeReturnTo(form.get("returnTo"), fallback) : fallback;
    const { notificationId } = await params;
    const result = await db.dashboardNotification.updateMany({
      where: { id: notificationId, userId: session.user.id },
      data: { isRead: true, readAt: new Date() },
    });
    if (!result.count) {
      if (wantsJson) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
      return dashboardRedirect(request, returnTo, "error", "Notification not found.");
    }
    publishNotificationEvent({
      type: "read",
      userId: session.user.id,
      notificationId,
    });
    if (wantsJson) {
      const unreadCount = await db.dashboardNotification.count({
        where: { userId: session.user.id, isRead: false },
      });
      return NextResponse.json({ ok: true, unreadCount });
    }
    return dashboardRedirect(request, returnTo, "success", "Notification marked as read.");
  } catch (error) {
    console.error("Notification read update failed", error);
    return dashboardRedirect(request, fallback, "error", "Notification could not be updated.");
  }
}
