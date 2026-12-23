import { NextRequest } from "next/server";
import { subscribeChatThread } from "@/lib/chat/realtime";
import {
  assertVisitorOwnsThread,
  resolveChatVisitor,
  serializeChatMessage,
} from "@/lib/chat/service";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function formatSse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(request: NextRequest): Promise<Response> {
  const threadId = request.nextUrl.searchParams.get("threadId")?.trim() || "";
  if (!threadId) {
    return new Response(JSON.stringify({ error: "threadId is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const visitor = await resolveChatVisitor(request);
  const owned = await assertVisitorOwnsThread(threadId, visitor.user, visitor.guestTokenHash);
  if (!owned) {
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
      let lastSeenAt = new Date();
      const seenMessageIds = new Set<string>();

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closed = true;
          cleanup?.();
        }
      };

      const unsubscribe = subscribeChatThread(threadId, (event) => {
        if (closed) return;
        if (event.type === "message") {
          seenMessageIds.add(event.message.id);
          if (seenMessageIds.size > 300) seenMessageIds.clear();
          lastSeenAt = new Date();
        }
        safeEnqueue(formatSse(event.type, event));
      });

      const heartbeatTimer = setInterval(() => {
        safeEnqueue(encoder.encode(": ping\n\n"));
      }, 20_000);

      // Cross-process safety net polling every 4s
      const fallbackTimer = setInterval(async () => {
        if (closed) return;
        try {
          const checkFrom = new Date(lastSeenAt.getTime() - 1000);
          const fresh = await db.liveChatMessage.findMany({
            where: { threadId, createdAt: { gt: checkFrom } },
            orderBy: { createdAt: "asc" },
            take: 20,
          });
          lastSeenAt = new Date();
          for (const row of fresh) {
            if (seenMessageIds.has(row.id)) continue;
            seenMessageIds.add(row.id);
            safeEnqueue(
              formatSse("message", {
                type: "message",
                threadId,
                message: serializeChatMessage(row),
              }),
            );
          }
        } catch {
          // Ignore transient poll errors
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

      safeEnqueue(
        formatSse("ready", {
          threadId,
          serverTime: new Date().toISOString(),
        }),
      );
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
