import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import {
  broadcastGroupSignal,
  hostKickMember,
  hostMuteAllMembers,
  leaveGroupCallRoom,
  sendTargetedGroupSignal,
  updateGroupParticipantMedia,
} from "@/lib/programs/group-call-realtime";
import { resolveProgramLiveSessionAccess } from "@/lib/programs/live-sessions";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomCode: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const { roomCode } = await params;
    const access = await resolveProgramLiveSessionAccess(session.user, roomCode);
    if (!access.allowed) {
      return NextResponse.json({ ok: false, error: access.message }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const type = String(body.type ?? "").trim();
    const fromParticipantId = String(body.from ?? "").trim();
    if (!fromParticipantId) {
      return NextResponse.json({ ok: false, error: "Missing participant ID." }, { status: 400 });
    }

    if (type === "leave") {
      leaveGroupCallRoom(roomCode, fromParticipantId, session.user.id);
      return NextResponse.json({ ok: true });
    }

    if (type === "offer" || type === "answer" || type === "ice-candidate") {
      const toParticipantId = String(body.to ?? "").trim();
      if (!toParticipantId) {
        return NextResponse.json({ ok: false, error: "Missing target participant ID." }, { status: 400 });
      }
      const event =
        type === "ice-candidate"
          ? { type: "ice-candidate" as const, candidate: body.candidate }
          : type === "offer"
            ? { type: "offer" as const, sdp: body.sdp }
            : { type: "answer" as const, sdp: body.sdp };
      const res = sendTargetedGroupSignal({
        roomCode,
        fromParticipantId,
        toParticipantId,
        userId: session.user.id,
        event,
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json({ ok: true });
    }

    if (type === "toggle-media") {
      const res = updateGroupParticipantMedia({
        roomCode,
        fromParticipantId,
        userId: session.user.id,
        media: {
          audioEnabled: typeof body.audioEnabled === "boolean" ? body.audioEnabled : undefined,
          videoEnabled: typeof body.videoEnabled === "boolean" ? body.videoEnabled : undefined,
          screenSharing: typeof body.screenSharing === "boolean" ? body.screenSharing : undefined,
          handRaised: typeof body.handRaised === "boolean" ? body.handRaised : undefined,
        },
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json({ ok: true });
    }

    if (type === "chat-message") {
      const text = String(body.text ?? "").trim().slice(0, 800);
      if (!text) return NextResponse.json({ ok: false, error: "Message cannot be empty." }, { status: 400 });
      const res = broadcastGroupSignal({
        roomCode,
        fromParticipantId,
        userId: session.user.id,
        includeSelf: true,
        event: {
          type: "chat-message",
          id: randomUUID(),
          text,
          senderName: session.user.name,
          senderRole: access.role,
          sentAt: new Date().toISOString(),
        },
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json({ ok: true });
    }

    if (type === "health-tip") {
      if (access.role !== "host") {
        return NextResponse.json(
          { ok: false, error: "Only the doctor or host can share pinned health suggestions." },
          { status: 403 },
        );
      }
      const text = String(body.text ?? "").trim().slice(0, 600);
      const category = String(body.category ?? "General Health").trim().slice(0, 48) || "General Health";
      if (!text) return NextResponse.json({ ok: false, error: "Suggestion cannot be empty." }, { status: 400 });
      const res = broadcastGroupSignal({
        roomCode,
        fromParticipantId,
        userId: session.user.id,
        includeSelf: true,
        event: {
          type: "health-tip",
          id: randomUUID(),
          category,
          text,
          authorName: session.user.name,
          sentAt: new Date().toISOString(),
        },
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json({ ok: true });
    }

    if (type === "reaction") {
      const emoji = String(body.emoji ?? "").trim().slice(0, 8);
      if (!emoji) return NextResponse.json({ ok: false, error: "Reaction is required." }, { status: 400 });
      const res = broadcastGroupSignal({
        roomCode,
        fromParticipantId,
        userId: session.user.id,
        includeSelf: true,
        event: { type: "reaction", emoji, senderName: session.user.name },
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json({ ok: true });
    }

    if (type === "host-mute-all") {
      const res = hostMuteAllMembers({
        roomCode,
        hostParticipantId: fromParticipantId,
        hostUserId: session.user.id,
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json(res);
    }

    if (type === "host-kick") {
      const targetParticipantId = String(body.targetParticipantId ?? "").trim();
      if (!targetParticipantId) {
        return NextResponse.json({ ok: false, error: "Target participant required." }, { status: 400 });
      }
      const res = hostKickMember({
        roomCode,
        hostParticipantId: fromParticipantId,
        hostUserId: session.user.id,
        targetParticipantId,
      });
      if (!res.ok) return NextResponse.json(res, { status: res.status });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Unsupported signal type." }, { status: 400 });
  } catch (error) {
    console.error("Group live signal failed", error);
    return NextResponse.json({ ok: false, error: "Signal failed." }, { status: 500 });
  }
}
