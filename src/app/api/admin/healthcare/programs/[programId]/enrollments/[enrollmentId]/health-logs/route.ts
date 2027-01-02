import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import {
  HEALTH_LOG_INCLUDE,
  loadEnrollmentHealthLogs,
  serializeHealthLog,
  syncHealthLogToPatientVital,
} from "@/lib/programs/health-logs-server";
import { parseHealthLogPayload, summarizeHealthLogs } from "@/lib/programs/health-tracking";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ programId: string; enrollmentId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.view"))) {
    return NextResponse.json({ ok: false, error: "Program view permission required." }, { status: 403 });
  }
  const { programId, enrollmentId } = await params;
  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, wellnessProgramAccessWhere(session.user)] },
    select: { id: true },
  });
  if (!program) {
    return NextResponse.json({ ok: false, error: "Program not found." }, { status: 404 });
  }
  const logs = await loadEnrollmentHealthLogs(enrollmentId);
  return NextResponse.json({
    ok: true,
    logs,
    summary: summarizeHealthLogs(logs),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string; enrollmentId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.manage"))) {
      return NextResponse.json({ ok: false, error: "Program manage permission required." }, { status: 403 });
    }
    const { programId, enrollmentId } = await params;
    const program = await db.wellnessProgram.findFirst({
      where: { AND: [{ id: programId }, wellnessProgramAccessWhere(session.user)] },
      select: { id: true, name: true },
    });
    if (!program) {
      return NextResponse.json({ ok: false, error: "Program not found." }, { status: 404 });
    }
    const enrollment = await db.wellnessEnrollment.findFirst({
      where: { id: enrollmentId, programId },
      select: { id: true, userId: true },
    });
    if (!enrollment) {
      return NextResponse.json({ ok: false, error: "Participant not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseHealthLogPayload(body, { allowDoctorNote: true });
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
    }

    let validLiveSessionId: string | null = null;
    if (parsed.data.liveSessionId) {
      const liveSession = await db.wellnessLiveSession.findFirst({
        where: { id: parsed.data.liveSessionId, programId },
        select: { id: true },
      });
      if (liveSession) validLiveSessionId = liveSession.id;
    }

    const created = await db.wellnessHealthLog.create({
      data: {
        programId,
        enrollmentId: enrollment.id,
        userId: enrollment.userId,
        liveSessionId: validLiveSessionId,
        recordedById: session.user.id,
        source: "CLINICAL",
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
        doctorNote: parsed.data.doctorNote,
      },
      include: HEALTH_LOG_INCLUDE,
    });

    await syncHealthLogToPatientVital({
      userId: enrollment.userId,
      recordedById: session.user.id,
      source: "CLINICAL",
      data: parsed.data,
    });

    if (parsed.data.doctorNote) {
      await createDashboardNotification({
        userId: enrollment.userId,
        dedupeKey: `program-health-note:${created.id}`,
        kind: "INFO",
        department: "HEALTHCARE",
        title: `New doctor health feedback · ${program.name}`,
        message: parsed.data.doctorNote.slice(0, 180),
        href: `/dashboard/healthcare/programs/${enrollment.id}#health-tracker`,
      }).catch(() => {});
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessHealthLog",
      targetId: created.id,
      metadata: { programId, enrollmentId: enrollment.id, source: "CLINICAL" },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({
      ok: true,
      message: "Clinical health log saved!",
      log: serializeHealthLog(created),
    });
  } catch (error) {
    console.error("Create clinical wellness health log failed", error);
    return NextResponse.json({ ok: false, error: "Could not save health log." }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string; enrollmentId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.manage"))) {
      return NextResponse.json({ ok: false, error: "Program manage permission required." }, { status: 403 });
    }
    const { programId, enrollmentId } = await params;
    const program = await db.wellnessProgram.findFirst({
      where: { AND: [{ id: programId }, wellnessProgramAccessWhere(session.user)] },
      select: { id: true, name: true },
    });
    if (!program) {
      return NextResponse.json({ ok: false, error: "Program not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const logId = typeof body.logId === "string" ? body.logId.trim() : "";
    const doctorNote = typeof body.doctorNote === "string" ? body.doctorNote.trim().slice(0, 1500) || null : null;
    if (!logId) {
      return NextResponse.json({ ok: false, error: "logId is required." }, { status: 400 });
    }

    const existing = await db.wellnessHealthLog.findFirst({
      where: { id: logId, programId, enrollmentId },
      select: { id: true, userId: true },
    });
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Health log not found." }, { status: 404 });
    }

    const updated = await db.wellnessHealthLog.update({
      where: { id: existing.id },
      data: { doctorNote },
      include: HEALTH_LOG_INCLUDE,
    });

    if (doctorNote) {
      await createDashboardNotification({
        userId: existing.userId,
        dedupeKey: `program-health-advice:${existing.id}:${Date.now()}`,
        kind: "INFO",
        department: "HEALTHCARE",
        title: `Doctor reviewed your health report · ${program.name}`,
        message: doctorNote.slice(0, 180),
        href: `/dashboard/healthcare/programs/${enrollmentId}#health-tracker`,
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      message: "Doctor guidance saved and shared with patient.",
      log: serializeHealthLog(updated),
    });
  } catch (error) {
    console.error("Update wellness health log doctor note failed", error);
    return NextResponse.json({ ok: false, error: "Could not save doctor note." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string; enrollmentId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.manage"))) {
      return NextResponse.json({ ok: false, error: "Program manage permission required." }, { status: 403 });
    }
    const { programId, enrollmentId } = await params;
    const logId = request.nextUrl.searchParams.get("logId")?.trim() ?? "";
    if (!logId) {
      return NextResponse.json({ ok: false, error: "logId is required." }, { status: 400 });
    }
    const existing = await db.wellnessHealthLog.findFirst({
      where: {
        id: logId,
        enrollmentId,
        programId,
        program: { is: wellnessProgramAccessWhere(session.user) },
      },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Health log not found." }, { status: 404 });
    }
    await db.wellnessHealthLog.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, message: "Health log deleted." });
  } catch (error) {
    console.error("Delete clinical wellness health log failed", error);
    return NextResponse.json({ ok: false, error: "Could not delete health log." }, { status: 500 });
  }
}
