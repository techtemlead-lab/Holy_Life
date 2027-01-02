import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import {
  joinGroupCallRoom,
  leaveGroupCallRoom,
  type GroupCallSignalEvent,
} from "@/lib/programs/group-call-realtime";
import { resolveProgramLiveSessionAccess } from "@/lib/programs/live-sessions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function encodeEvent(event: GroupCallSignalEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomCode: string }> },
): Promise<Response> {
  const { roomCode } = await params;
  const session = await getCurrentSession();
  if (!session) {
    return new Response(JSON.stringify({ error: "Sign in to join this live class." }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const access = await resolveProgramLiveSessionAccess(session.user, roomCode);
  if (!access.allowed) {
    return new Response(JSON.stringify({ error: access.message }), {
      status: access.reason === "NOT_FOUND" ? 404 : 403,
      headers: { "content-type": "application/json" },
    });
  }

  if (access.session.provider !== "BUILTIN_GROUP") {
    return new Response(JSON.stringify({ error: "This live class uses an external meeting link." }), {
      status: 409,
      headers: { "content-type": "application/json" },
    });
  }

  const participantId = randomUUID();
  const audioParam = request.nextUrl.searchParams.get("audio") !== "0";
  const videoParam = request.nextUrl.searchParams.get("video") !== "0";
  let cleaned = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        leaveGroupCallRoom(roomCode, participantId, session.user.id);
      };

      const result = joinGroupCallRoom({
        roomCode,
        participantId,
        userId: session.user.id,
        name: session.user.name,
        role: access.role,
        maxParticipants: access.session.maxParticipants,
        media: {
          audioEnabled: audioParam,
          videoEnabled: videoParam,
          screenSharing: false,
          handRaised: false,
        },
        send(event) {
          if (cleaned) return;
          controller.enqueue(encodeEvent(event));
        },
        close() {
          if (cleaned) return;
          cleaned = true;
          if (heartbeat) {
            clearInterval(heartbeat);
            heartbeat = null;
          }
          try {
            controller.close();
          } catch {
            // already closed
          }
        },
      });

      if (result.status === "ROOM_FULL") {
        controller.enqueue(
          encodeEvent({
            type: "room-full",
            roomCode,
            message: result.message,
          }),
        );
        cleanup();
        try {
          controller.close();
        } catch {
          // ignore
        }
        return;
      }

      heartbeat = setInterval(() => {
        if (cleaned) return;
        try {
          controller.enqueue(new TextEncoder().encode(": ping\n\n"));
        } catch {
          cleanup();
        }
      }, 15_000);

      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
    cancel() {
      if (cleaned) return;
      cleaned = true;
      if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = null;
      }
      leaveGroupCallRoom(roomCode, participantId, session.user.id);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
