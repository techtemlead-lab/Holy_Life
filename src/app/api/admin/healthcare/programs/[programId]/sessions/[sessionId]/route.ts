import { NextRequest, NextResponse } from "next/server";
import type { WellnessLiveSessionProvider, WellnessLiveSessionStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { broadcastGroupSessionEnded, getGroupRoomParticipantCount } from "@/lib/programs/group-call-realtime";
import {
  canManageProgramLiveSessions,
  notifyProgramSubscribers,
  validateOptionalHttpsUrl,
} from "@/lib/programs/live-sessions";

const ALLOWED_STATUSES = new Set<WellnessLiveSessionStatus>(["SCHEDULED", "LIVE", "ENDED", "CANCELLED"]);
const ALLOWED_PROVIDERS = new Set<WellnessLiveSessionProvider>(["BUILTIN_GROUP", "ZOOM", "GOOGLE_MEET", "OTHER"]);

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string; sessionId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const { programId, sessionId } = await params;
    const existing = await db.wellnessLiveSession.findFirst({
      where: { id: sessionId, programId },
      include: {
        program: { select: { id: true, name: true, coachUserId: true, createdById: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Live session not found." }, { status: 404 });
    }
    if (!canManageProgramLiveSessions(session.user, existing.program)) {
      return NextResponse.json({ ok: false, error: "Program manage permission required." }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const data: Record<string, unknown> = {};

    if (typeof body.title === "string") {
      const t = body.title.trim().slice(0, 160);
      if (t.length < 3) {
        return NextResponse.json({ ok: false, error: "Title must be at least 3 characters." }, { status: 400 });
      }
      data.title = t;
    }
    if (typeof body.titleBn === "string") {
      data.titleBn = body.titleBn.trim().slice(0, 160) || null;
    }
    if (typeof body.description === "string") {
      data.description = body.description.trim().slice(0, 1000) || null;
    }
    if (typeof body.scheduledAt === "string" && body.scheduledAt.trim()) {
      const d = new Date(body.scheduledAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ ok: false, error: "Invalid scheduled date." }, { status: 400 });
      }
      data.scheduledAt = d;
    }
    if (body.durationMinutes !== undefined) {
      const dur = Number.parseInt(String(body.durationMinutes), 10);
      if (Number.isFinite(dur)) data.durationMinutes = Math.min(360, Math.max(15, dur));
    }
    if (body.maxParticipants !== undefined) {
      const mp = Number.parseInt(String(body.maxParticipants), 10);
      if (Number.isFinite(mp)) data.maxParticipants = Math.min(50, Math.max(2, mp));
    }
    if (typeof body.isFreePreview === "boolean") {
      data.isFreePreview = body.isFreePreview;
    }
    if (typeof body.provider === "string") {
      const p = body.provider.toUpperCase() as WellnessLiveSessionProvider;
      if (ALLOWED_PROVIDERS.has(p)) data.provider = p;
    }
    if (body.meetingUrl !== undefined) {
      const check = validateOptionalHttpsUrl(String(body.meetingUrl ?? ""), "Meeting link");
      if (!check.ok) return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
      data.meetingUrl = check.value;
    }
    if (body.recordingUrl !== undefined) {
      const check = validateOptionalHttpsUrl(String(body.recordingUrl ?? ""), "Recording URL");
      if (!check.ok) return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
      data.recordingUrl = check.value;
    }

    let nextStatus: WellnessLiveSessionStatus | undefined;
    if (typeof body.status === "string") {
      const st = body.status.toUpperCase() as WellnessLiveSessionStatus;
      if (!ALLOWED_STATUSES.has(st)) {
        return NextResponse.json({ ok: false, error: "Invalid session status." }, { status: 400 });
      }
      nextStatus = st;
      data.status = st;
      if (st === "LIVE" && !existing.startedAt) data.startedAt = new Date();
      if (st === "ENDED" || st === "CANCELLED") data.endedAt = new Date();
    }

    const updated = await db.wellnessLiveSession.update({
      where: { id: existing.id },
      data,
      include: { host: { select: { id: true, name: true } } },
    });

    if (nextStatus === "ENDED" || nextStatus === "CANCELLED") {
      broadcastGroupSessionEnded(existing.roomCode, session.user.name);
    }

    if (nextStatus === "LIVE" && existing.status !== "LIVE") {
      await notifyProgramSubscribers({
        programId: existing.programId,
        programName: existing.program.name,
        sessionId: updated.id,
        roomCode: updated.roomCode,
        title: `Live now: ${updated.title}`,
        message: "The host has started the live group class. Join now!",
        dedupeSuffix: "went-live",
        kind: "ACTION",
      }).catch(() => 0);
    } else if (body.recordingUrl && updated.recordingUrl && !existing.recordingUrl) {
      await notifyProgramSubscribers({
        programId: existing.programId,
        programName: existing.program.name,
        sessionId: updated.id,
        roomCode: updated.roomCode,
        title: `Replay ready: ${updated.title}`,
        message: "The class recording is now available to watch.",
        dedupeSuffix: "recording-ready",
        kind: "SUCCESS",
      }).catch(() => 0);
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: nextStatus && nextStatus !== existing.status ? "STATUS_CHANGE" : "UPDATE",
      department: "HEALTHCARE",
      targetType: "WellnessLiveSession",
      targetId: updated.id,
      metadata: {
        programId,
        from: existing.status,
        to: updated.status,
        hasRecording: Boolean(updated.recordingUrl),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({
      ok: true,
      message:
        nextStatus === "LIVE"
          ? "Live class is now LIVE and subscribers were notified!"
          : nextStatus === "ENDED"
            ? "Live session ended."
            : nextStatus === "CANCELLED"
              ? "Live session cancelled."
              : "Live session updated.",
      session: {
        ...updated,
        scheduledAt: updated.scheduledAt.toISOString(),
        startedAt: updated.startedAt?.toISOString() ?? null,
        endedAt: updated.endedAt?.toISOString() ?? null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
        activeCount: getGroupRoomParticipantCount(updated.roomCode),
      },
    });
  } catch (error) {
    console.error("Update program live session failed", error);
    return NextResponse.json({ ok: false, error: "Could not update live session." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string; sessionId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const { programId, sessionId } = await params;
    const existing = await db.wellnessLiveSession.findFirst({
      where: { id: sessionId, programId },
      include: { program: { select: { coachUserId: true, createdById: true } } },
    });
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Live session not found." }, { status: 404 });
    }
    if (!canManageProgramLiveSessions(session.user, existing.program)) {
      return NextResponse.json({ ok: false, error: "Program manage permission required." }, { status: 403 });
    }
    broadcastGroupSessionEnded(existing.roomCode, session.user.name);
    await db.wellnessLiveSession.delete({ where: { id: existing.id } });
    await writeAuditLog({
      actorId: session.user.id,
      action: "DELETE",
      department: "HEALTHCARE",
      targetType: "WellnessLiveSession",
      targetId: existing.id,
      metadata: { programId, title: existing.title },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return NextResponse.json({ ok: true, message: "Live session deleted." });
  } catch (error) {
    console.error("Delete program live session failed", error);
    return NextResponse.json({ ok: false, error: "Could not delete live session." }, { status: 500 });
  }
}
