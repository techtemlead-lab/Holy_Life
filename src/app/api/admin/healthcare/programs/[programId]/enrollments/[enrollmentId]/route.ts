import { NextRequest, NextResponse } from "next/server";
import type { WellnessEnrollmentStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { optionalWellnessText, wellnessProgress } from "@/lib/wellness/validation";
import {
  optionalWellnessDate,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

const LIFECYCLE_STATES = ["ACTIVE", "PAUSED", "COMPLETED", "CANCELLED"] as const;
type WellnessLifecycleState = (typeof LIFECYCLE_STATES)[number];

function persistedStatus(state: WellnessLifecycleState): WellnessEnrollmentStatus {
  return state === "PAUSED" ? "ACTIVE" : state;
}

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
      select: { id: true, status: true },
    });
    if (!program) throw new Error("Wellness program was not found or is outside your assigned scope.");
    if (program.status === "ARCHIVED") throw new Error("Archived wellness programs are read-only.");

    const enrollment = await db.wellnessEnrollment.findFirst({
      where: { id: enrollmentId, programId },
      select: {
        id: true,
        startedAt: true,
        pausedAt: true,
      },
    });
    if (!enrollment) throw new Error("Enrollment was not found.");

    const form = await readForm(request);
    const lifecycleRaw = String(form.get("status") ?? "ACTIVE");
    if (!LIFECYCLE_STATES.includes(lifecycleRaw as WellnessLifecycleState)) throw new Error("Enrollment status is invalid.");
    const lifecycleState = lifecycleRaw as WellnessLifecycleState;
    const status = persistedStatus(lifecycleState);
    const rawProgress = wellnessProgress(form);
    const progressPercent = lifecycleState === "COMPLETED" ? 100 : rawProgress;
    const currentMilestoneId = optionalWellnessText(form, "currentMilestoneId", 64);

    if (currentMilestoneId) {
      const milestone = await db.wellnessMilestone.findFirst({
        where: { id: currentMilestoneId, programId, isActive: true },
        select: { id: true },
      });
      if (!milestone) throw new Error("Selected milestone does not belong to this program or is inactive.");
    }

    const targetDate = optionalWellnessDate(form, "targetDate");
    const requestedNextCheckInAt = optionalWellnessDate(form, "nextCheckInAt");
    const now = new Date();
    const nextCheckInAt = lifecycleState === "ACTIVE" ? requestedNextCheckInAt : null;

    await db.wellnessEnrollment.update({
      where: { id: enrollmentId },
      data: {
        status,
        progressPercent,
        goal: optionalWellnessText(form, "goal", 300),
        notes: optionalWellnessText(form, "notes", 2000),
        currentMilestoneId,
        targetDate,
        nextCheckInAt,
        startedAt: enrollment.startedAt ?? (lifecycleState === "ACTIVE" ? now : null),
        pausedAt: lifecycleState === "PAUSED" ? enrollment.pausedAt ?? now : null,
        completedAt: lifecycleState === "COMPLETED" ? now : null,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "WellnessEnrollment",
      targetId: enrollmentId,
      metadata: { programId, lifecycleState, progressPercent, currentMilestoneId, targetDate: targetDate?.toISOString().slice(0, 10) ?? null, nextCheckInAt: nextCheckInAt?.toISOString().slice(0, 10) ?? null },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(path, "success", "Participant plan updated.");
  } catch (error) {
    console.error("Wellness participant update failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Participant plan could not be updated.");
  }
}
