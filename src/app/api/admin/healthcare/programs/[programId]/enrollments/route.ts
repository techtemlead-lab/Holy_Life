import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { optionalWellnessText, requiredWellnessText } from "@/lib/wellness/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ programId: string }> }): Promise<NextResponse> {
  const { programId } = await params;
  const path = `/admin/healthcare/programs/${programId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.manage")) return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    const form = await readForm(request);
    const identifier = requiredWellnessText(form, "identifier", 254);
    const email = identifier.includes("@") ? normalizeEmail(identifier) : null;
    const phone = email ? null : normalizePhone(identifier);
    const user = await db.user.findFirst({
      where: { status: "ACTIVE", isSuperAdmin: false, ...(email ? { email } : { phone }) },
      select: { id: true },
    });
    if (!user) throw new Error("No active member matches that email or phone.");
    const enrollment = await db.wellnessEnrollment.upsert({
      where: { programId_userId: { programId, userId: user.id } },
      update: { status: "ACTIVE", goal: optionalWellnessText(form, "goal", 300), assignedById: session.user.id, completedAt: null },
      create: { programId, userId: user.id, goal: optionalWellnessText(form, "goal", 300), assignedById: session.user.id, startedAt: new Date() },
    });
    await writeAuditLog({ actorId: session.user.id, action: "CREATE", department: "HEALTHCARE", targetType: "WellnessEnrollment", targetId: enrollment.id, metadata: { programId, userId: user.id }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return appRedirectWithMessage(path, "success", "Member assigned to the wellness program.");
  } catch (error) {
    console.error("Wellness enrollment failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Member could not be assigned.");
  }
}
