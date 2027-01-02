import { NextRequest, NextResponse } from "next/server";
import type { WellnessProgramStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { encodeProgramDescription, parseProgramDescription } from "@/lib/programs/program-content";
import {
  optionalWellnessText,
  requiredWellnessText,
  wellnessCurrency,
  wellnessInteger,
  wellnessMoney,
  wellnessSlug,
} from "@/lib/wellness/validation";
import {
  optionalWellnessDate,
  requireWellnessInteger,
  scopedWellnessCoachId,
  validateWellnessDateRange,
  wellnessProgramAccessWhere,
} from "@/lib/wellness/operations";

const STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;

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

    const accessible = await db.wellnessProgram.findFirst({
      where: {
        AND: [
          { id: programId },
          wellnessProgramAccessWhere(session.user, "healthcare.wellness.program.manage"),
        ],
      },
      select: { id: true, price: true, currency: true, description: true, _count: { select: { enrollments: true } } },
    });
    if (!accessible) throw new Error("Wellness program was not found or is outside your assigned scope.");

    const form = await readForm(request);
    const statusRaw = String(form.get("status") ?? "DRAFT");
    if (!STATUSES.includes(statusRaw as (typeof STATUSES)[number])) throw new Error("Program status is invalid.");

    const name = requiredWellnessText(form, "name", 140);
    const slug = wellnessSlug(requiredWellnessText(form, "slug", 100));
    if (!slug) throw new Error("A valid slug is required.");

    const requestedCoachUserId = optionalWellnessText(form, "coachUserId", 64);
    const coachUserId = scopedWellnessCoachId(session.user, requestedCoachUserId);
    if (coachUserId) {
      const coach = await db.user.findFirst({
        where: {
          id: coachUserId,
          status: "ACTIVE",
          ...(coachUserId === session.user.id
            ? {}
            : {
                isSuperAdmin: false,
                roles: {
                  some: {
                    role: {
                      status: "ACTIVE",
                      permissions: {
                        some: {
                          allowed: true,
                          permission: { key: "healthcare.wellness.program.manage" },
                        },
                      },
                    },
                  },
                },
              }),
        },
        select: { id: true },
      });
      if (!coach) throw new Error("Selected coach is unavailable.");
    }

    const startDate = optionalWellnessDate(form, "startDate");
    const endDate = optionalWellnessDate(form, "endDate");
    validateWellnessDateRange(startDate, endDate);
    const price = wellnessMoney(form, "price", 0);
    const currency = wellnessCurrency(form);
    if (accessible._count.enrollments > 0 && (Number(accessible.price) !== price || accessible.currency !== currency)) {
      throw new Error("Program price and currency are locked after the first enrollment to preserve payment history.");
    }

    const rawDescInput = optionalWellnessText(form, "description", 5000) ?? "";
    const existingParsed = parseProgramDescription(accessible.description);
    const hasCoverField = form.has("coverImageUrl");
    const submittedCover = hasCoverField ? String(form.get("coverImageUrl") ?? "").trim() : existingParsed.meta.coverImageUrl;
    const submittedParsed = parseProgramDescription(rawDescInput);
    const descriptionToSave = encodeProgramDescription(submittedParsed.body, {
      whyJoin: submittedParsed.meta.whyJoin || existingParsed.meta.whyJoin,
      whoBenefits:
        submittedParsed.meta.whoBenefits.length > 0
          ? submittedParsed.meta.whoBenefits
          : existingParsed.meta.whoBenefits,
      outcomes:
        submittedParsed.meta.outcomes.length > 0
          ? submittedParsed.meta.outcomes
          : existingParsed.meta.outcomes,
      language:
        submittedParsed.meta.language !== "both"
          ? submittedParsed.meta.language
          : existingParsed.meta.language,
      coverImageUrl: submittedCover,
    });

    await db.wellnessProgram.update({
      where: { id: programId },
      data: {
        name,
        nameBn: optionalWellnessText(form, "nameBn", 140),
        slug,
        summary: optionalWellnessText(form, "summary", 500),
        summaryBn: optionalWellnessText(form, "summaryBn", 500),
        description: descriptionToSave || null,
        descriptionBn: optionalWellnessText(form, "descriptionBn", 5000),
        coachUserId,
        durationDays: wellnessInteger(form, "durationDays", 1, 3650, 30),
        startDate,
        endDate,
        checkInCadenceDays: requireWellnessInteger(form, "checkInCadenceDays", 1, 365, 7),
        price,
        currency,
        displayOrder: wellnessInteger(form, "displayOrder", 0, 100000, 0),
        allowSelfEnrollment: String(form.get("allowSelfEnrollment")) === "true",
        status: statusRaw as WellnessProgramStatus,
        updatedById: session.user.id,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "HEALTHCARE",
      targetType: "WellnessProgram",
      targetId: programId,
      metadata: { status: statusRaw, slug, coachUserId, startDate: startDate?.toISOString().slice(0, 10) ?? null, endDate: endDate?.toISOString().slice(0, 10) ?? null },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(path, "success", "Wellness program updated.");
  } catch (error) {
    console.error("Wellness program update failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Program could not be updated.");
  }
}
