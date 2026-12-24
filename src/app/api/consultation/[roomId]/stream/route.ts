import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { authorizeConsultationRoom } from "@/lib/consultation/access";
import {
  joinConsultationRoom,
  leaveConsultationRoom,
  type ConsultationSignalEvent,
} from "@/lib/consultation/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function formatSse(eventName: string, data: ConsultationSignalEvent): Uint8Array {
  return new TextEncoder().encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
}

function parseBooleanParam(value: string | null, defaultValue: boolean): boolean {
  if (value === null) return defaultValue;
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  return defaultValue;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> },
): Promise<Response> {
  const { roomId } = await context.params;
  const session = await getCurrentSession();

  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const access = await authorizeConsultationRoom(roomId, session.user);
  if (access.status === "NOT_FOUND") {
    return NextResponse.json({ error: "Consultation room not found." }, { status: 404 });
  }
  if (access.status === "FORBIDDEN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (access.status === "NOT_ONLINE" || access.status === "NOT_ACTIVE") {
    return NextResponse.json(
      { error: "Consultation room is not active for video calls." },
      { status: 409 },
    );
  }

  const participantId = randomUUID();
  const initialMedia = {
    audioEnabled: parseBooleanParam(request.nextUrl.searchParams.get("audio"), true),
    videoEnabled: parseBooleanParam(request.nextUrl.searchParams.get("video"), true),
    screenSharing: parseBooleanParam(request.nextUrl.searchParams.get("screen"), false),
  };

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

      const onAbort = () => {
        cleanup?.();
      };

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          cleanup?.();
        }
      };

      const closeControllerOnly = () => {
        if (closed) return;
        closed = true;
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        request.signal.removeEventListener("abort", onAbort);
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      cleanup = () => {
        if (closed) return;
        closeControllerOnly();
        leaveConsultationRoom(access.roomId, participantId, session.user.id);
      };

      const joinResult = joinConsultationRoom({
        roomId: access.roomId,
        participantId,
        userId: session.user.id,
        name: access.selfName,
        role: access.role,
        media: initialMedia,
        send: (event) => {
          safeEnqueue(formatSse(event.type, event));
        },
        close: () => {
          closeControllerOnly();
        },
      });

      if (joinResult.status === "ROOM_FULL") {
        safeEnqueue(
          formatSse("room-full", {
            type: "room-full",
            roomId: access.roomId,
            message: joinResult.message,
          }),
        );
        closeControllerOnly();
        return;
      }

      // Both JOINED and WAITING streams remain open with heartbeat until admitted or closed.
      heartbeatTimer = setInterval(() => {
        safeEnqueue(encoder.encode(": ping\n\n"));
      }, 15_000);

      request.signal.addEventListener("abort", onAbort);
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
