import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { optionalWellnessText, wellnessProgress } from "@/lib/wellness/validation";
import {
  addUtcDays,
  optionalWellnessInteger,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string; enrollmentId: string }> },
): Promise<NextResponse> {
  const { programId, enrollmentId } = await params;
  const path = `/admin/healthcare/programs/${programId}/participants/${enrollmentId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.manage")) {
      return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    }

    const program = await db.wellnessProgram.findFirst({
      where: {
        AND: [
          { id: programId },
          wellnessProgramAccessWhere(session.user, "healthcare.wellness.program.manage"),
        ],
      },
      select: { id: true, status: true, checkInCadenceDays: true },
    });
    if (!program) throw new Error("Wellness program was not found or is outside your assigned scope.");
    if (program.status === "ARCHIVED") throw new Error("Archived wellness programs are read-only.");

    const enrollment = await db.wellnessEnrollment.findFirst({
      where: { id: enrollmentId, programId },
      select: { id: true, status: true, pausedAt: true },
    });
    if (!enrollment) throw new Error("Enrollment was not found.");
    if (enrollment.status === "COMPLETED" || enrollment.status === "CANCELLED") {
      throw new Error("Completed or cancelled enrollments cannot receive new check-ins.");
    }

    const form = await readForm(request);
    const progressPercent = wellnessProgress(form);
    const adherencePercent = optionalWellnessInteger(form, "adherencePercent", 0, 100);
    const energyScore = optionalWellnessInteger(form, "energyScore", 1, 5);
    const note = optionalWellnessText(form, "note", 1000);
    const coachFeedback = optionalWellnessText(form, "coachFeedback", 1500);
    const doctorFeedback = optionalWellnessText(form, "doctorFeedback", 1500);
    const recordedAt = new Date();
    const nextCheckInAt = enrollment.status === "ACTIVE" && !enrollment.pausedAt
      ? addUtcDays(recordedAt, program.checkInCadenceDays)
      : null;

    const [checkIn] = await db.$transaction([
      db.wellnessCheckIn.create({
        data: {
          enrollmentId,
          recordedById: session.user.id,
          progressPercent,
          adherencePercent,
          energyScore,
          note,
          coachFeedback,
          doctorFeedback,
        },
      }),
      db.wellnessEnrollment.update({
        where: { id: enrollmentId },
        data: {
          progressPercent,
          lastCheckInAt: recordedAt,
          nextCheckInAt,
        },
      }),
    ]);

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessCheckIn",
      targetId: checkIn.id,
      metadata: {
        programId,
        enrollmentId,
        progressPercent,
        adherencePercent,
        energyScore,
        hasCoachFeedback: Boolean(coachFeedback),
        hasDoctorFeedback: Boolean(doctorFeedback),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(path, "success", "Wellness check-in recorded.");
  } catch (error) {
    console.error("Wellness check-in failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Check-in could not be recorded.");
  }
}
