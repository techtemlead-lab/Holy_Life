import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { optionalWellnessText, requiredWellnessText } from "@/lib/wellness/validation";
import {
  addUtcDays,
  optionalWellnessDate,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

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
      select: { id: true, name: true, status: true, checkInCadenceDays: true, price: true },
    });
    if (!program) throw new Error("Wellness program was not found or is outside your assigned scope.");
    if (program.status === "ARCHIVED") throw new Error("Archived programs cannot receive new assignments.");

    const form = await readForm(request);
    const identifier = requiredWellnessText(form, "identifier", 254);
    const email = identifier.includes("@") ? normalizeEmail(identifier) : null;
    const phone = email ? null : normalizePhone(identifier);
    const user = await db.user.findFirst({
      where: { status: "ACTIVE", isSuperAdmin: false, ...(email ? { email } : { phone }) },
      select: { id: true },
    });
    if (!user) throw new Error("No active member matches that email or phone.");

    const goal = optionalWellnessText(form, "goal", 300);
    const targetDate = optionalWellnessDate(form, "targetDate");
    const startedAt = new Date();
    const nextCheckInAt = addUtcDays(startedAt, program.checkInCadenceDays);

    const enrollment = await db.wellnessEnrollment.upsert({
      where: { programId_userId: { programId, userId: user.id } },
      update: {
        status: "ACTIVE",
        goal,
        targetDate,
        assignedById: session.user.id,
        completedAt: null,
        pausedAt: null,
        nextCheckInAt,
      },
      create: {
        programId,
        userId: user.id,
        goal,
        targetDate,
        assignedById: session.user.id,
        startedAt,
        nextCheckInAt,
      },
    });

    const paymentRequired = Number(program.price) > 0;
    if (paymentRequired) {
      await reconcilePaymentAccountForReference({
        domain: "HEALTHCARE",
        referenceType: "WellnessEnrollment",
        referenceId: enrollment.id,
      });
    }

    await createDashboardNotification({
      userId: user.id,
      dedupeKey: `wellness:${enrollment.id}:enrollment`,
      kind: "SUCCESS",
      department: "HEALTHCARE",
      title: "Program enrollment confirmed",
      message: paymentRequired ? `${program.name} · complete payment to continue.` : `${program.name} · enrollment active.`,
      href: `/dashboard/healthcare/programs/${enrollment.id}`,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessEnrollment",
      targetId: enrollment.id,
      metadata: { programId, userId: user.id, targetDate: targetDate?.toISOString().slice(0, 10) ?? null },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(path, "success", paymentRequired ? "Member assigned. Program payment account is ready." : "Member assigned to the wellness program.");
  } catch (error) {
    console.error("Wellness enrollment failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Member could not be assigned.");
  }
}
