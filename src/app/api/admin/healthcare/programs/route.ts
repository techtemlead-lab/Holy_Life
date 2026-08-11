import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { optionalWellnessText, requiredWellnessText, wellnessInteger, wellnessSlug } from "@/lib/wellness/validation";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/healthcare/programs";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.manage")) return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    const form = await readForm(request);
    const name = requiredWellnessText(form, "name", 140);
    const slug = wellnessSlug(optionalWellnessText(form, "slug", 100) ?? name);
    if (!slug) throw new Error("A valid slug is required.");
    const coachUserId = optionalWellnessText(form, "coachUserId", 64);
    if (coachUserId) {
      const coach = await db.user.findFirst({ where: { id: coachUserId, status: "ACTIVE", isSuperAdmin: false }, select: { id: true } });
      if (!coach) throw new Error("Selected coach is unavailable.");
    }
    const program = await db.wellnessProgram.create({
      data: {
        name,
        nameBn: optionalWellnessText(form, "nameBn", 140),
        slug,
        summary: optionalWellnessText(form, "summary", 500),
        summaryBn: optionalWellnessText(form, "summaryBn", 500),
        coachUserId,
        durationDays: wellnessInteger(form, "durationDays", 1, 3650, 30),
        allowSelfEnrollment: String(form.get("allowSelfEnrollment")) === "true",
        createdById: session.user.id,
        updatedById: session.user.id,
      },
    });
    await writeAuditLog({ actorId: session.user.id, action: "CREATE", department: "HEALTHCARE", targetType: "WellnessProgram", targetId: program.id, metadata: { slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return appRedirectWithMessage(`/admin/healthcare/programs/${program.id}`, "success", "Wellness program created.");
  } catch (error) {
    console.error("Wellness program creation failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Program could not be created.");
  }
}
