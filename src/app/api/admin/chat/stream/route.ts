import { NextRequest } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { subscribeStaffChat } from "@/lib/chat/realtime";
import { canAccessLiveChatDesk, serializeChatThread } from "@/lib/chat/service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function formatSse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(request: NextRequest): Promise<Response> {
  const session = await getCurrentSession();
  if (!session || !canAccessLiveChatDesk(session.user)) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let lastCheckedAt = new Date();

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closed = true;
          cleanup?.();
        }
      };

      const unsubscribe = subscribeStaffChat((event) => {
        if (closed) return;
        lastCheckedAt = new Date();
        safeEnqueue(formatSse(event.type, event));
      });

      const heartbeatTimer = setInterval(() => {
        safeEnqueue(encoder.encode(": ping\n\n"));
      }, 20_000);

      // Cross-process safety net polling every 4s for newly updated threads
      const fallbackTimer = setInterval(async () => {
        if (closed) return;
        try {
          const checkFrom = new Date(lastCheckedAt.getTime() - 1000);
          const updated = await db.liveChatThread.findMany({
            where: { updatedAt: { gt: checkFrom } },
            orderBy: { updatedAt: "desc" },
            take: 15,
            include: { assignedStaff: { select: { id: true, name: true } } },
          });
          lastCheckedAt = new Date();
          for (const row of updated) {
            safeEnqueue(
              formatSse("thread-updated", {
                type: "thread-updated",
                threadId: row.id,
                thread: serializeChatThread(row),
              }),
            );
          }
        } catch {
          // Ignore transient DB errors
        }
      }, 4_000);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeatTimer);
        clearInterval(fallbackTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      request.signal.addEventListener("abort", () => {
        cleanup?.();
      });

      safeEnqueue(formatSse("ready", { serverTime: new Date().toISOString() }));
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
