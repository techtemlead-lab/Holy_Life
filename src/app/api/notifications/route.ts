import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { serializeNotification } from "@/lib/notifications/realtime";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") === "unread" ? "unread" : "all";
  const parsedLimit = Number(searchParams.get("limit") ?? 30);
  const limit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(50, Math.trunc(parsedLimit)))
    : 30;

  const [unreadCount, rows] = await Promise.all([
    db.dashboardNotification.count({
      where: { userId: session.user.id, isRead: false },
    }),
    db.dashboardNotification.findMany({
      where: {
        userId: session.user.id,
        ...(mode === "unread" ? { isRead: false } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
  ]);

  return NextResponse.json(
    {
      unreadCount,
      notifications: rows.map(serializeNotification),
      serverTime: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    },
  );
}
