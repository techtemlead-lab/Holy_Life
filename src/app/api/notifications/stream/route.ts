import { NextRequest } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  serializeNotification,
  subscribeUserNotifications,
} from "@/lib/notifications/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function formatSse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(request: NextRequest): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const userId = session.user.id;
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let lastSeenAt = new Date();
      let lastUnreadCount = -1;
      const deliveredKeys = new Set<string>();

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closed = true;
          cleanup?.();
        }
      };

      const fetchUnreadCount = async () =>
        db.dashboardNotification.count({
          where: { userId, isRead: false },
        });

      const unsubscribe = subscribeUserNotifications(userId, async (event) => {
        if (closed) return;
        try {
          if (event.type === "notification") {
            const dedupeStamp = `${event.notification.id}:${event.notification.createdAt}:${event.notification.isRead}`;
            deliveredKeys.add(dedupeStamp);
            if (deliveredKeys.size > 200) {
              deliveredKeys.clear();
            }
            lastSeenAt = new Date();
            const unreadCount = await fetchUnreadCount();
            lastUnreadCount = unreadCount;
            safeEnqueue(
              formatSse("notification", {
                notification: event.notification,
                unreadCount,
              }),
            );
            return;
          }

          if (event.type === "read") {
            const unreadCount = await fetchUnreadCount();
            lastUnreadCount = unreadCount;
            safeEnqueue(
              formatSse("read", {
                notificationId: event.notificationId,
                unreadCount,
              }),
            );
            return;
          }

          if (event.type === "read-all") {
            lastUnreadCount = 0;
            safeEnqueue(
              formatSse("read-all", {
                unreadCount: 0,
              }),
            );
          }
        } catch (error) {
          console.error("SSE notification dispatch error", error);
        }
      });

      const heartbeatTimer = setInterval(() => {
        safeEnqueue(encoder.encode(": ping\n\n"));
      }, 20_000);

      // Cross-process safety net: catches writes made outside the active web worker
      // (e.g. background timers or external cron processes) within 5 seconds.
      const fallbackTimer = setInterval(async () => {
        if (closed) return;
        try {
          const checkFrom = new Date(lastSeenAt.getTime() - 1000);
          const [recent, unreadCount] = await Promise.all([
            db.dashboardNotification.findMany({
              where: {
                userId,
                updatedAt: { gt: checkFrom },
              },
              orderBy: { createdAt: "asc" },
              take: 15,
            }),
            fetchUnreadCount(),
          ]);

          lastSeenAt = new Date();

          for (const row of recent) {
            const serialized = serializeNotification(row);
            const dedupeStamp = `${serialized.id}:${serialized.createdAt}:${serialized.isRead}`;
            if (deliveredKeys.has(dedupeStamp)) continue;
            deliveredKeys.add(dedupeStamp);
            if (!row.isRead) {
              safeEnqueue(
                formatSse("notification", {
                  notification: serialized,
                  unreadCount,
                }),
              );
            }
          }

          if (lastUnreadCount !== unreadCount && unreadCount === 0) {
            safeEnqueue(formatSse("read-all", { unreadCount: 0 }));
          }
          lastUnreadCount = unreadCount;
        } catch {
          // Ignore transient DB polling errors while stream remains open.
        }
      }, 5_000);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeatTimer);
        clearInterval(fallbackTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };

      request.signal.addEventListener("abort", () => {
        cleanup?.();
      });

      try {
        const [unreadCount, initialRows] = await Promise.all([
          fetchUnreadCount(),
          db.dashboardNotification.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: 25,
          }),
        ]);
        lastUnreadCount = unreadCount;
        lastSeenAt = new Date();
        for (const row of initialRows) {
          const serialized = serializeNotification(row);
          deliveredKeys.add(`${serialized.id}:${serialized.createdAt}:${serialized.isRead}`);
        }
        safeEnqueue(
          formatSse("init", {
            unreadCount,
            notifications: initialRows.map(serializeNotification),
            serverTime: new Date().toISOString(),
          }),
        );
      } catch (error) {
        console.error("SSE notification init failed", error);
        safeEnqueue(
          formatSse("init", {
            unreadCount: 0,
            notifications: [],
            serverTime: new Date().toISOString(),
          }),
        );
      }
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Content-Encoding": "none",
    },
  });
}
