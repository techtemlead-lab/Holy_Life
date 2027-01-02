import { NextRequest, NextResponse } from "next/server";
import type { WellnessLiveSessionProvider } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getAllGroupRoomCounts } from "@/lib/programs/group-call-realtime";
import {
  canManageProgramLiveSessions,
  generateLiveRoomCode,
  notifyProgramSubscribers,
  validateOptionalHttpsUrl,
} from "@/lib/programs/live-sessions";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";

const PROVIDERS = new Set<WellnessLiveSessionProvider>([
  "BUILTIN_GROUP",
  "ZOOM",
  "GOOGLE_MEET",
  "OTHER",
]);

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ programId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.view"))) {
    return NextResponse.json({ ok: false, error: "Program view access required." }, { status: 403 });
  }
  const { programId } = await params;
  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, wellnessProgramAccessWhere(session.user)] },
    select: { id: true },
  });
  if (!program) {
    return NextResponse.json({ ok: false, error: "Program not found." }, { status: 404 });
  }
  const liveSessions = await db.wellnessLiveSession.findMany({
    where: { programId },
    include: { host: { select: { id: true, name: true } } },
    orderBy: [{ scheduledAt: "asc" }],
    take: 100,
  });
  const roomCounts = getAllGroupRoomCounts();
  return NextResponse.json({
    ok: true,
    sessions: liveSessions.map((item) => ({
      ...item,
      scheduledAt: item.scheduledAt.toISOString(),
      startedAt: item.startedAt?.toISOString() ?? null,
      endedAt: item.endedAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      activeCount: roomCounts[item.roomCode] ?? 0,
    })),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const { programId } = await params;
    const program = await db.wellnessProgram.findUnique({
      where: { id: programId },
      select: { id: true, name: true, coachUserId: true, createdById: true },
    });
    if (!program) {
      return NextResponse.json({ ok: false, error: "Program not found." }, { status: 404 });
    }
    if (!canManageProgramLiveSessions(session.user, program)) {
      return NextResponse.json({ ok: false, error: "Program manage permission required." }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const title = String(body.title ?? "").trim().slice(0, 160);
    const titleBn = String(body.titleBn ?? "").trim().slice(0, 160) || null;
    const description = String(body.description ?? "").trim().slice(0, 1000) || null;
    const scheduledRaw = String(body.scheduledAt ?? "").trim();
    const scheduledAt = scheduledRaw ? new Date(scheduledRaw) : new Date(Date.now() + 60 * 60_000);
    const durationNum = Number.parseInt(String(body.durationMinutes ?? "60"), 10);
    const durationMinutes = Number.isFinite(durationNum) ? Math.min(360, Math.max(15, durationNum)) : 60;
    const maxNum = Number.parseInt(String(body.maxParticipants ?? "50"), 10);
    const maxParticipants = Number.isFinite(maxNum) ? Math.min(50, Math.max(2, maxNum)) : 50;
    const providerRaw = String(body.provider ?? "BUILTIN_GROUP").toUpperCase() as WellnessLiveSessionProvider;
    const provider = PROVIDERS.has(providerRaw) ? providerRaw : "BUILTIN_GROUP";
    const isFreePreview = false;
    const startImmediately = body.startNow === true;
    const hostUserId = String(body.hostUserId ?? "").trim() || program.coachUserId || session.user.id;

    if (title.length < 3) {
      return NextResponse.json({ ok: false, error: "Enter a session title (at least 3 characters)." }, { status: 400 });
    }
    if (Number.isNaN(scheduledAt.getTime())) {
      return NextResponse.json({ ok: false, error: "Enter a valid session date and time." }, { status: 400 });
    }

    const meetingCheck = validateOptionalHttpsUrl(
      typeof body.meetingUrl === "string" ? body.meetingUrl : "",
      "Meeting link",
    );
    if (!meetingCheck.ok) {
      return NextResponse.json({ ok: false, error: meetingCheck.error }, { status: 400 });
    }
    if (provider !== "BUILTIN_GROUP" && !meetingCheck.value) {
      return NextResponse.json(
        { ok: false, error: "Provide the Zoom / Google Meet / external meeting link, or choose Built-in Group Call." },
        { status: 400 },
      );
    }

    const created = await db.wellnessLiveSession.create({
      data: {
        programId: program.id,
        title,
        titleBn,
        description,
        hostUserId,
        scheduledAt,
        durationMinutes,
        provider,
        roomCode: generateLiveRoomCode(),
        meetingUrl: provider === "BUILTIN_GROUP" ? null : meetingCheck.value,
        status: startImmediately ? "LIVE" : "SCHEDULED",
        startedAt: startImmediately ? new Date() : null,
        maxParticipants,
        isFreePreview,
        createdById: session.user.id,
      },
      include: { host: { select: { id: true, name: true } } },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessLiveSession",
      targetId: created.id,
      metadata: {
        programId: program.id,
        provider: created.provider,
        status: created.status,
        roomCode: created.roomCode,
        isFreePreview: created.isFreePreview,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    const notified = await notifyProgramSubscribers({
      programId: program.id,
      programName: program.name,
      sessionId: created.id,
      roomCode: created.roomCode,
      title: startImmediately ? `Live now: ${created.title}` : `New live class scheduled: ${created.title}`,
      message: startImmediately
        ? "Join the live group class right now."
        : `Scheduled for ${created.scheduledAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}.`,
      dedupeSuffix: startImmediately ? "live" : "scheduled",
      kind: startImmediately ? "ACTION" : "INFO",
    }).catch(() => 0);

    return NextResponse.json({
      ok: true,
      message: startImmediately
        ? `Live session started! ${notified > 0 ? `Notified ${notified} subscriber(s).` : ""}`.trim()
        : `Live class scheduled! ${notified > 0 ? `Notified ${notified} subscriber(s).` : ""}`.trim(),
      session: {
        ...created,
        scheduledAt: created.scheduledAt.toISOString(),
        startedAt: created.startedAt?.toISOString() ?? null,
        endedAt: created.endedAt?.toISOString() ?? null,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
        activeCount: 0,
      },
    });
  } catch (error) {
    console.error("Create program live session failed", error);
    return NextResponse.json({ ok: false, error: "Could not create live session." }, { status: 500 });
  }
}
