import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission, isAdminUser } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { db } from "@/lib/db";
import { publishNotificationEvent } from "@/lib/notifications/realtime";

type Scope = "all" | "mine" | "broadcasts";

function normalizeScope(raw: unknown, canManage: boolean): Scope {
  if (!canManage) return "mine";
  if (raw === "mine" || raw === "broadcasts" || raw === "all") return raw;
  return "all";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const isJson = (request.headers.get("content-type") ?? "").includes("application/json");
  const returnPath = "/admin/notifications";

  const respondError = (message: string, status: number) =>
    isJson
      ? NextResponse.json({ error: message }, { status })
      : financeRedirect(request, returnPath, "error", message);

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return respondError("Unauthorized", 401);
    }
    if (!session.user.isSuperAdmin && !isAdminUser(session.user)) {
      return respondError("Admin access required.", 403);
    }

    const canManage = hasPermission(session.user, "system.notifications.notification.manage");
    let notificationId = "";
    let markAll = false;
    let rawScope: unknown = "all";

    if (isJson) {
      const body = (await request.json().catch(() => ({}))) as {
        notificationId?: unknown;
        all?: unknown;
        scope?: unknown;
      };
      notificationId = typeof body.notificationId === "string" ? body.notificationId.trim() : "";
      markAll = body.all === true;
      rawScope = body.scope;
    } else {
      const form = await request.formData();
      notificationId = String(form.get("notificationId") ?? "").trim();
      markAll = String(form.get("all") ?? "") === "true";
      rawScope = String(form.get("scope") ?? "all");
    }

    const now = new Date();

    if (markAll) {
      const scope = normalizeScope(rawScope, canManage);
      const where =
        scope === "mine"
          ? { userId: session.user.id, isRead: false }
          : scope === "broadcasts"
            ? { dedupeKey: { startsWith: "admin:" }, isRead: false }
            : { isRead: false };

      const affectedUsers = await db.dashboardNotification.findMany({
        where,
        select: { userId: true },
        distinct: ["userId"],
      });

      const updated = await db.dashboardNotification.updateMany({
        where,
        data: { isRead: true, readAt: now },
      });

      for (const recipient of affectedUsers) {
        publishNotificationEvent({
          type: "read-all",
          userId: recipient.userId,
        });
      }

      if (canManage && scope !== "mine" && updated.count > 0) {
        await writeAuditLog({
          actorId: session.user.id,
          action: "UPDATE",
          department: "SYSTEM",
          targetType: "DashboardNotification",
          targetId: scope,
          metadata: { action: "MARK_ALL_READ", scope, updatedCount: updated.count },
          ipAddress: clientIp(request),
          userAgent: userAgent(request),
        });
      }

      const myUnreadCount = await db.dashboardNotification.count({
        where: { userId: session.user.id, isRead: false },
      });

      if (isJson) {
        return NextResponse.json({
          ok: true,
          updatedCount: updated.count,
          myUnreadCount,
        });
      }

      return financeRedirect(
        request,
        returnPath,
        "success",
        updated.count > 0
          ? `Marked ${updated.count} notification${updated.count === 1 ? "" : "s"} as read.`
          : "All notifications in this view are already read.",
      );
    }

    if (!notificationId) {
      return respondError("Notification ID is required.", 400);
    }

    const existing = await db.dashboardNotification.findFirst({
      where: canManage
        ? { id: notificationId }
        : { id: notificationId, userId: session.user.id },
      select: { id: true, userId: true, isRead: true },
    });

    if (!existing) {
      return respondError("Notification not found.", 404);
    }

    if (!existing.isRead) {
      await db.dashboardNotification.update({
        where: { id: existing.id },
        data: { isRead: true, readAt: now },
      });
      publishNotificationEvent({
        type: "read",
        userId: existing.userId,
        notificationId: existing.id,
      });
      if (canManage && existing.userId !== session.user.id) {
        await writeAuditLog({
          actorId: session.user.id,
          action: "UPDATE",
          department: "SYSTEM",
          targetType: "DashboardNotification",
          targetId: existing.id,
          metadata: { action: "MARK_READ", recipientUserId: existing.userId },
          ipAddress: clientIp(request),
          userAgent: userAgent(request),
        });
      }
    }

    const myUnreadCount = await db.dashboardNotification.count({
      where: { userId: session.user.id, isRead: false },
    });

    if (isJson) {
      return NextResponse.json({ ok: true, updatedCount: existing.isRead ? 0 : 1, myUnreadCount });
    }

    return financeRedirect(request, returnPath, "success", "Notification marked as read.");
  } catch (error) {
    console.error("Admin notification read API error", error);
    return respondError(
      error instanceof Error ? error.message : "Notification could not be updated.",
      400,
    );
  }
}
