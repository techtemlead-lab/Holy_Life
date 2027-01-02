import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  HEALTH_LOG_INCLUDE,
  loadEnrollmentHealthLogs,
  serializeHealthLog,
  syncHealthLogToPatientVital,
} from "@/lib/programs/health-logs-server";
import { parseHealthLogPayload, summarizeHealthLogs } from "@/lib/programs/health-tracking";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  const { enrollmentId } = await params;
  const enrollment = await db.wellnessEnrollment.findFirst({
    where: { id: enrollmentId, userId: session.user.id, status: { not: "CANCELLED" } },
    select: { id: true, programId: true },
  });
  if (!enrollment) {
    return NextResponse.json({ ok: false, error: "Enrollment not found." }, { status: 404 });
  }

  const logs = await loadEnrollmentHealthLogs(enrollment.id);
  return NextResponse.json({
    ok: true,
    logs,
    summary: summarizeHealthLogs(logs),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const { enrollmentId } = await params;
    const enrollment = await db.wellnessEnrollment.findFirst({
      where: { id: enrollmentId, userId: session.user.id, status: { not: "CANCELLED" } },
      select: { id: true, programId: true, userId: true },
    });
    if (!enrollment) {
      return NextResponse.json({ ok: false, error: "Enrollment not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseHealthLogPayload(body, { allowDoctorNote: false });
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
    }

    let validLiveSessionId: string | null = null;
    if (parsed.data.liveSessionId) {
      const liveSession = await db.wellnessLiveSession.findFirst({
        where: { id: parsed.data.liveSessionId, programId: enrollment.programId },
        select: { id: true },
      });
      if (!liveSession) {
        return NextResponse.json({ ok: false, error: "Selected live class does not belong to this program." }, { status: 400 });
      }
      validLiveSessionId = liveSession.id;
    }

    const created = await db.wellnessHealthLog.create({
      data: {
        programId: enrollment.programId,
        enrollmentId: enrollment.id,
        userId: enrollment.userId,
        liveSessionId: validLiveSessionId,
        recordedById: session.user.id,
        source: "MEMBER_SELF",
        recordedAt: parsed.data.recordedAt,
        heightCm: parsed.data.heightCm,
        weightKg: parsed.data.weightKg,
        bmi: parsed.data.bmi,
        waistCm: parsed.data.waistCm,
        hipCm: parsed.data.hipCm,
        whRatio: parsed.data.whRatio,
        bodyFatPercent: parsed.data.bodyFatPercent,
        systolicMmHg: parsed.data.systolicMmHg,
        diastolicMmHg: parsed.data.diastolicMmHg,
        pulseBpm: parsed.data.pulseBpm,
        oxygenSaturation: parsed.data.oxygenSaturation,
        bloodGlucoseMgDl: parsed.data.bloodGlucoseMgDl,
        glucoseContext: parsed.data.glucoseContext,
        hba1cPercent: parsed.data.hba1cPercent,
        sleepHours: parsed.data.sleepHours,
        waterLiters: parsed.data.waterLiters,
        patientNote: parsed.data.patientNote,
      },
      include: HEALTH_LOG_INCLUDE,
    });

    await syncHealthLogToPatientVital({
      userId: enrollment.userId,
      recordedById: session.user.id,
      source: "MEMBER_SELF",
      data: parsed.data,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessHealthLog",
      targetId: created.id,
      metadata: {
        programId: enrollment.programId,
        enrollmentId: enrollment.id,
        source: "MEMBER_SELF",
        liveSessionId: validLiveSessionId,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({
      ok: true,
      message: "Health check saved! Your charts and doctor report have been updated.",
      log: serializeHealthLog(created),
    });
  } catch (error) {
    console.error("Create member wellness health log failed", error);
    return NextResponse.json({ ok: false, error: "Could not save health check." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const { enrollmentId } = await params;
    const logId = request.nextUrl.searchParams.get("logId")?.trim() ?? "";
    if (!logId) {
      return NextResponse.json({ ok: false, error: "logId is required." }, { status: 400 });
    }

    const existing = await db.wellnessHealthLog.findFirst({
      where: {
        id: logId,
        enrollmentId,
        userId: session.user.id,
        source: "MEMBER_SELF",
      },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Self-reported health log not found." },
        { status: 404 },
      );
    }

    await db.wellnessHealthLog.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, message: "Health log deleted." });
  } catch (error) {
    console.error("Delete member wellness health log failed", error);
    return NextResponse.json({ ok: false, error: "Could not delete health log." }, { status: 500 });
  }
}
