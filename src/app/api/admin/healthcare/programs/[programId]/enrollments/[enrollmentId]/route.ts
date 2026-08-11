import { NextRequest, NextResponse } from "next/server";
import type { WellnessEnrollmentStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { wellnessProgress } from "@/lib/wellness/validation";

const STATUSES = ["ACTIVE", "COMPLETED", "CANCELLED"] as const;

export async function POST(request: NextRequest, { params }: { params: Promise<{ programId: string; enrollmentId: string }> }): Promise<NextResponse> {
  const { programId, enrollmentId } = await params;
  const path = `/admin/healthcare/programs/${programId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.manage")) return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    const form = await readForm(request);
    const statusRaw = String(form.get("status") ?? "ACTIVE");
    if (!STATUSES.includes(statusRaw as (typeof STATUSES)[number])) throw new Error("Enrollment status is invalid.");
    const progressPercent = wellnessProgress(form);
    const status = statusRaw as WellnessEnrollmentStatus;
    const result = await db.wellnessEnrollment.updateMany({
      where: { id: enrollmentId, programId },
      data: { status, progressPercent: status === "COMPLETED" ? 100 : progressPercent, completedAt: status === "COMPLETED" ? new Date() : null },
    });
    if (result.count !== 1) throw new Error("Enrollment was not found.");
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "HEALTHCARE", targetType: "WellnessEnrollment", targetId: enrollmentId, metadata: { programId, status, progressPercent }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return appRedirectWithMessage(path, "success", "Participant progress updated.");
  } catch (error) {
    console.error("Wellness progress update failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Progress could not be updated.");
  }
}
