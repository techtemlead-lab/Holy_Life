import { NextRequest, NextResponse } from "next/server";
import type { WellnessProgramStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { optionalWellnessText, requiredWellnessText, wellnessInteger, wellnessSlug } from "@/lib/wellness/validation";

const STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;

export async function POST(request: NextRequest, { params }: { params: Promise<{ programId: string }> }): Promise<NextResponse> {
  const { programId } = await params;
  const path = `/admin/healthcare/programs/${programId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "healthcare.wellness.program.manage")) return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    const form = await readForm(request);
    const statusRaw = String(form.get("status") ?? "DRAFT");
    if (!STATUSES.includes(statusRaw as (typeof STATUSES)[number])) throw new Error("Program status is invalid.");
    const name = requiredWellnessText(form, "name", 140);
    const slug = wellnessSlug(requiredWellnessText(form, "slug", 100));
    if (!slug) throw new Error("A valid slug is required.");
    const coachUserId = optionalWellnessText(form, "coachUserId", 64);
    if (coachUserId) {
      const coach = await db.user.findFirst({ where: { id: coachUserId, status: "ACTIVE", isSuperAdmin: false }, select: { id: true } });
      if (!coach) throw new Error("Selected coach is unavailable.");
    }
    await db.wellnessProgram.update({
      where: { id: programId },
      data: {
        name,
        nameBn: optionalWellnessText(form, "nameBn", 140),
        slug,
        summary: optionalWellnessText(form, "summary", 500),
        summaryBn: optionalWellnessText(form, "summaryBn", 500),
        description: optionalWellnessText(form, "description", 5000),
        descriptionBn: optionalWellnessText(form, "descriptionBn", 5000),
        coachUserId,
        durationDays: wellnessInteger(form, "durationDays", 1, 3650, 30),
        displayOrder: wellnessInteger(form, "displayOrder", 0, 100000, 0),
        allowSelfEnrollment: String(form.get("allowSelfEnrollment")) === "true",
        status: statusRaw as WellnessProgramStatus,
        updatedById: session.user.id,
      },
    });
    await writeAuditLog({ actorId: session.user.id, action: "UPDATE", department: "HEALTHCARE", targetType: "WellnessProgram", targetId: programId, metadata: { status: statusRaw, slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return appRedirectWithMessage(path, "success", "Wellness program updated.");
  } catch (error) {
    console.error("Wellness program update failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Program could not be updated.");
  }
}
