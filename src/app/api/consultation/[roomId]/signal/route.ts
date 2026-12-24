import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { authorizeConsultationRoom } from "@/lib/consultation/access";
import {
  leaveConsultationRoom,
  relayConsultationSignal,
  updateConsultationMedia,
} from "@/lib/consultation/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type SignalBody = {
  type?: unknown;
  participantId?: unknown;
  sdp?: unknown;
  candidate?: unknown;
  audioEnabled?: unknown;
  videoEnabled?: unknown;
  screenSharing?: unknown;
};

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
  } catch {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { roomId } = await context.params;
  const access = await authorizeConsultationRoom(roomId, session.user);
  if (access.status === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Consultation room not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }
  if (access.status === "FORBIDDEN") {
    return NextResponse.json(
      { error: "Forbidden." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }
  if (access.status === "NOT_ONLINE" || access.status === "NOT_ACTIVE") {
    return NextResponse.json(
      { error: "Consultation room is not active for video calls." },
      { status: 409, headers: NO_STORE_HEADERS },
    );
  }

  const body = (await request.json().catch(() => null)) as SignalBody | null;
  const type = typeof body?.type === "string" ? body.type.trim() : "";
  const participantId = typeof body?.participantId === "string" ? body.participantId.trim() : "";

  if (!participantId) {
    return NextResponse.json(
      { error: "participantId is required." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  switch (type) {
    case "offer": {
      if (!body?.sdp || typeof body.sdp !== "object") {
        return NextResponse.json(
          { error: "Valid SDP offer is required." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      const result = relayConsultationSignal({
        roomId: access.roomId,
        fromParticipantId: participantId,
        userId: session.user.id,
        event: { type: "offer", sdp: body.sdp },
      });
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status, headers: NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    case "answer": {
      if (!body?.sdp || typeof body.sdp !== "object") {
        return NextResponse.json(
          { error: "Valid SDP answer is required." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      const result = relayConsultationSignal({
        roomId: access.roomId,
        fromParticipantId: participantId,
        userId: session.user.id,
        event: { type: "answer", sdp: body.sdp },
      });
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status, headers: NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    case "ice-candidate": {
      if (!body?.candidate || typeof body.candidate !== "object") {
        return NextResponse.json(
          { error: "Valid ICE candidate is required." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      const result = relayConsultationSignal({
        roomId: access.roomId,
        fromParticipantId: participantId,
        userId: session.user.id,
        event: { type: "ice-candidate", candidate: body.candidate },
      });
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status, headers: NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    case "toggle-media": {
      const result = updateConsultationMedia({
        roomId: access.roomId,
        fromParticipantId: participantId,
        userId: session.user.id,
        media: {
          ...(typeof body?.audioEnabled === "boolean" ? { audioEnabled: body.audioEnabled } : {}),
          ...(typeof body?.videoEnabled === "boolean" ? { videoEnabled: body.videoEnabled } : {}),
          ...(typeof body?.screenSharing === "boolean" ? { screenSharing: body.screenSharing } : {}),
        },
      });
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status, headers: NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    case "request-offer": {
      const result = relayConsultationSignal({
        roomId: access.roomId,
        fromParticipantId: participantId,
        userId: session.user.id,
        event: { type: "request-offer" },
      });
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status, headers: NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    case "leave-room": {
      leaveConsultationRoom(access.roomId, participantId, session.user.id);
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    default:
      return NextResponse.json(
        { error: "Unsupported signal type." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
  }
}
