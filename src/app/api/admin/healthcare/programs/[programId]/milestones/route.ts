import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { optionalWellnessText, requiredWellnessText } from "@/lib/wellness/validation";
import { optionalWellnessInteger, wellnessProgramAccessWhere } from "@/lib/wellness/operations";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ programId: string }> },
): Promise<NextResponse> {
  const { programId } = await params;
  const path = `/admin/healthcare/programs/${programId}`;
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

    const form = await readForm(request);
    const milestone = await db.wellnessMilestone.create({
      data: {
        programId,
        title: requiredWellnessText(form, "title", 160),
        titleBn: optionalWellnessText(form, "titleBn", 160),
        description: optionalWellnessText(form, "description", 1000),
        targetDay: optionalWellnessInteger(form, "targetDay", 0, 3650),
        displayOrder: optionalWellnessInteger(form, "displayOrder", 0, 100000) ?? 0,
        createdById: session.user.id,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessMilestone",
      targetId: milestone.id,
      metadata: { programId, targetDay: milestone.targetDay },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(path, "success", "Wellness milestone added.");
  } catch (error) {
    console.error("Wellness milestone creation failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Milestone could not be added.");
  }
}
