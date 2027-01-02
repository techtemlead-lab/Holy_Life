import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { loadProgramHealthLogs } from "@/lib/programs/health-logs-server";
import {
  buildCohortBuckets,
  buildProgramPatientHealthRows,
  summarizeHealthLogs,
} from "@/lib/programs/health-tracking";
import { wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ programId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.view"))) {
    return NextResponse.json({ ok: false, error: "Program view permission required." }, { status: 403 });
  }
  const { programId } = await params;
  const program = await db.wellnessProgram.findFirst({
    where: { AND: [{ id: programId }, wellnessProgramAccessWhere(session.user)] },
    select: { id: true, name: true },
  });
  if (!program) {
    return NextResponse.json({ ok: false, error: "Program not found." }, { status: 404 });
  }

  const [logs, enrollments] = await Promise.all([
    loadProgramHealthLogs(programId),
    db.wellnessEnrollment.findMany({
      where: { programId, status: { not: "CANCELLED" } },
      select: {
        id: true,
        userId: true,
        status: true,
        user: { select: { name: true, email: true, phone: true } },
      },
      orderBy: { enrolledAt: "asc" },
      take: 250,
    }),
  ]);

  return NextResponse.json({
    ok: true,
    summary: summarizeHealthLogs(logs),
    byDate: buildCohortBuckets(logs, "date"),
    byClass: buildCohortBuckets(logs, "class"),
    patients: buildProgramPatientHealthRows(enrollments, logs),
    logCount: logs.length,
  });
}
