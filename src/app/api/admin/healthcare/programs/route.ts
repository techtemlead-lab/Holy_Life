import { NextRequest, NextResponse } from "next/server";
import type { WellnessLiveSessionProvider, WellnessProgramStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { generateLiveRoomCode, validateOptionalHttpsUrl } from "@/lib/programs/live-sessions";
import { encodeProgramDescription } from "@/lib/programs/program-content";
import {
  optionalWellnessDate,
  requireWellnessInteger,
  scopedWellnessCoachId,
  validateWellnessDateRange,
} from "@/lib/wellness/operations";
import {
  optionalWellnessText,
  requiredWellnessText,
  wellnessCurrency,
  wellnessInteger,
  wellnessMoney,
  wellnessSlug,
} from "@/lib/wellness/validation";

async function validateCoachUserId(
  requestedCoachUserId: string | null,
  sessionUser: NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>["user"],
): Promise<string | null> {
  const coachUserId = scopedWellnessCoachId(sessionUser, requestedCoachUserId);
  if (!coachUserId) return null;
  if (sessionUser.isSuperAdmin || coachUserId === sessionUser.id) {
    const exists = await db.user.findFirst({
      where: { id: coachUserId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!exists) throw new Error("Selected doctor / coach is unavailable.");
    return coachUserId;
  }
  const coach = await db.user.findFirst({
    where: {
      id: coachUserId,
      status: "ACTIVE",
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
    },
    select: { id: true },
  });
  if (!coach) throw new Error("Selected coach is unavailable.");
  return coachUserId;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/healthcare/programs";
  const isJson = request.headers.get("content-type")?.includes("application/json");
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.manage"))) {
      if (isJson) {
        return NextResponse.json({ ok: false, error: "Program management permission is required." }, { status: 403 });
      }
      return appRedirectWithMessage(path, "error", "Wellness management permission is required.");
    }

    if (isJson) {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const name = String(body.name ?? "").trim().slice(0, 140);
      if (name.length < 3) {
        return NextResponse.json({ ok: false, error: "Program title must be at least 3 characters." }, { status: 400 });
      }
      const slug = wellnessSlug(String(body.slug ?? "").trim() || name);
      if (!slug) {
        return NextResponse.json({ ok: false, error: "Enter a valid URL slug." }, { status: 400 });
      }
      const existing = await db.wellnessProgram.findUnique({ where: { slug }, select: { id: true } });
      if (existing) {
        return NextResponse.json({ ok: false, error: `Slug "${slug}" is already used by another program.` }, { status: 409 });
      }

      const requestedCoach = String(body.coachUserId ?? "").trim() || null;
      const coachUserId = await validateCoachUserId(requestedCoach, session.user);

      const isFree = body.pricingMode === "FREE" || Number(body.price ?? 0) <= 0;
      const priceNum = isFree ? 0 : Math.max(0, Number(body.price ?? 0));
      if (!Number.isFinite(priceNum)) {
        return NextResponse.json({ ok: false, error: "Enter a valid program fee." }, { status: 400 });
      }
      const durationNum = Number.parseInt(String(body.durationDays ?? "30"), 10);
      const durationDays = Number.isFinite(durationNum) ? Math.min(3650, Math.max(1, durationNum)) : 30;
      const cadenceNum = Number.parseInt(String(body.checkInCadenceDays ?? "7"), 10);
      const checkInCadenceDays = Number.isFinite(cadenceNum) ? Math.min(365, Math.max(1, cadenceNum)) : 7;
      const statusRaw = String(body.status ?? "ACTIVE").toUpperCase();
      const status: WellnessProgramStatus = statusRaw === "DRAFT" ? "DRAFT" : "ACTIVE";
      const currency = String(body.currency ?? "BDT").trim().toUpperCase().slice(0, 3) || "BDT";
      const allowSelfEnrollment = body.allowSelfEnrollment !== false;

      const descriptionEncoded = encodeProgramDescription(
        String(body.description ?? "").trim(),
        {
          whyJoin: String(body.whyJoin ?? "").trim(),
          whoBenefits: Array.isArray(body.whoBenefits) ? body.whoBenefits : [],
          outcomes: Array.isArray(body.outcomes) ? body.outcomes : [],
          language:
            body.language === "en" || body.language === "bn" || body.language === "both"
              ? body.language
              : "both",
          coverImageUrl: String(body.coverImageUrl ?? "").trim(),
        },
      );

      const firstSession =
        body.firstSession && typeof body.firstSession === "object"
          ? (body.firstSession as Record<string, unknown>)
          : null;

      let firstSessionData: {
        title: string;
        scheduledAt: Date;
        durationMinutes: number;
        maxParticipants: number;
        provider: WellnessLiveSessionProvider;
        meetingUrl: string | null;
        isFreePreview: boolean;
      } | null = null;

      if (firstSession && firstSession.enabled === true) {
        const sTitle = String(firstSession.title ?? "").trim().slice(0, 160);
        const sDate = firstSession.scheduledAt ? new Date(String(firstSession.scheduledAt)) : new Date(Date.now() + 86_400_000);
        if (sTitle.length < 3) {
          return NextResponse.json({ ok: false, error: "First live class title must be at least 3 characters." }, { status: 400 });
        }
        if (Number.isNaN(sDate.getTime())) {
          return NextResponse.json({ ok: false, error: "Enter a valid date and time for the first live class." }, { status: 400 });
        }
        const rawProvider = String(firstSession.provider ?? "BUILTIN_GROUP").toUpperCase();
        const provider: WellnessLiveSessionProvider =
          rawProvider === "ZOOM" || rawProvider === "GOOGLE_MEET" || rawProvider === "OTHER"
            ? rawProvider
            : "BUILTIN_GROUP";
        const urlCheck = validateOptionalHttpsUrl(String(firstSession.meetingUrl ?? ""), "Meeting link");
        if (!urlCheck.ok) {
          return NextResponse.json({ ok: false, error: urlCheck.error }, { status: 400 });
        }
        if (provider !== "BUILTIN_GROUP" && !urlCheck.value) {
          return NextResponse.json({ ok: false, error: "Enter the meeting link for Zoom / Google Meet." }, { status: 400 });
        }
        firstSessionData = {
          title: sTitle,
          scheduledAt: sDate,
          durationMinutes: Math.min(360, Math.max(15, Number.parseInt(String(firstSession.durationMinutes ?? "60"), 10) || 60)),
          maxParticipants: Math.min(50, Math.max(2, Number.parseInt(String(firstSession.maxParticipants ?? "50"), 10) || 50)),
          provider,
          meetingUrl: provider === "BUILTIN_GROUP" ? null : urlCheck.value,
          isFreePreview: firstSession.isFreePreview === true,
        };
      }

      const program = await db.wellnessProgram.create({
        data: {
          name,
          nameBn: String(body.nameBn ?? "").trim().slice(0, 140) || null,
          slug,
          summary: String(body.summary ?? "").trim().slice(0, 500) || null,
          summaryBn: String(body.summaryBn ?? "").trim().slice(0, 500) || null,
          description: descriptionEncoded || null,
          descriptionBn: String(body.descriptionBn ?? "").trim().slice(0, 5000) || null,
          coachUserId,
          durationDays,
          checkInCadenceDays,
          price: priceNum,
          currency,
          allowSelfEnrollment,
          status,
          createdById: session.user.id,
          updatedById: session.user.id,
          ...(firstSessionData
            ? {
                liveSessions: {
                  create: {
                    title: firstSessionData.title,
                    hostUserId: coachUserId ?? session.user.id,
                    scheduledAt: firstSessionData.scheduledAt,
                    durationMinutes: firstSessionData.durationMinutes,
                    provider: firstSessionData.provider,
                    roomCode: generateLiveRoomCode(),
                    meetingUrl: firstSessionData.meetingUrl,
                    status: "SCHEDULED",
                    maxParticipants: firstSessionData.maxParticipants,
                    isFreePreview: firstSessionData.isFreePreview,
                    createdById: session.user.id,
                  },
                },
              }
            : {}),
        },
      });

      await writeAuditLog({
        actorId: session.user.id,
        action: "CREATE",
        department: "HEALTHCARE",
        targetType: "WellnessProgram",
        targetId: program.id,
        metadata: { slug, coachUserId, price: priceNum, status, withFirstLiveSession: Boolean(firstSessionData) },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });

      return NextResponse.json({
        ok: true,
        message: `Program "${program.name}" created${firstSessionData ? " with your first live group class!" : "!"}`,
        programId: program.id,
        slug: program.slug,
      });
    }

    const form = await readForm(request);
    const name = requiredWellnessText(form, "name", 140);
    const slug = wellnessSlug(optionalWellnessText(form, "slug", 100) ?? name);
    if (!slug) throw new Error("A valid slug is required.");

    const requestedCoachUserId = optionalWellnessText(form, "coachUserId", 64);
    const coachUserId = await validateCoachUserId(requestedCoachUserId, session.user);

    const startDate = optionalWellnessDate(form, "startDate");
    const endDate = optionalWellnessDate(form, "endDate");
    validateWellnessDateRange(startDate, endDate);

    const program = await db.wellnessProgram.create({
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
        startDate,
        endDate,
        checkInCadenceDays: requireWellnessInteger(form, "checkInCadenceDays", 1, 365, 7),
        price: wellnessMoney(form, "price", 0),
        currency: wellnessCurrency(form),
        allowSelfEnrollment: String(form.get("allowSelfEnrollment")) === "true",
        createdById: session.user.id,
        updatedById: session.user.id,
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessProgram",
      targetId: program.id,
      metadata: { slug, coachUserId, startDate: startDate?.toISOString().slice(0, 10) ?? null, endDate: endDate?.toISOString().slice(0, 10) ?? null },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return appRedirectWithMessage(`/admin/healthcare/programs/${program.id}`, "success", "Wellness program created.");
  } catch (error) {
    console.error("Wellness program creation failed", error);
    if (isJson) {
      return NextResponse.json(
        { ok: false, error: error instanceof Error ? error.message : "Program could not be created." },
        { status: 400 },
      );
    }
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Program could not be created.");
  }
}
