import { randomBytes } from "node:crypto";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { hasBroadWellnessScope } from "@/lib/wellness/operations";
import type { GroupCallRole } from "@/lib/programs/group-call-realtime";

export function generateLiveRoomCode(): string {
  return `prog-${randomBytes(6).toString("hex")}`;
}

export function validateOptionalHttpsUrl(
  raw: string | null | undefined,
  label = "URL",
): { ok: true; value: string | null } | { ok: false; error: string } {
  const clean = (raw ?? "").trim();
  if (!clean) return { ok: true, value: null };
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return { ok: false, error: `${label} must be a valid URL starting with https://.` };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: `${label} must use https:// or http://.` };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: `${label} must not embed credentials.` };
  }
  return { ok: true, value: parsed.toString().slice(0, 500) };
}

export function canManageProgramLiveSessions(
  user: AuthenticatedUser,
  program: { coachUserId: string | null; createdById: string | null },
): boolean {
  if (user.isSuperAdmin) return true;
  if (!hasPermission(user, "healthcare.wellness.program.manage")) return false;
  if (hasBroadWellnessScope(user, "healthcare.wellness.program.manage")) return true;
  return program.coachUserId === user.id || program.createdById === user.id;
}

export async function isPaidProgramEnrollmentSettled(enrollmentId: string, price: number): Promise<boolean> {
  if (price <= 0) return true;
  const account = await db.paymentAccount.findFirst({
    where: {
      domain: "HEALTHCARE",
      referenceType: "WellnessEnrollment",
      referenceId: enrollmentId,
    },
    select: { status: true },
  });
  return account?.status === "PAID";
}

export async function resolveProgramLiveSessionAccess(
  user: AuthenticatedUser,
  roomCode: string,
): Promise<
  | {
      allowed: true;
      role: GroupCallRole;
      session: {
        id: string;
        programId: string;
        title: string;
        titleBn: string | null;
        description: string | null;
        scheduledAt: Date;
        durationMinutes: number;
        provider: "BUILTIN_GROUP" | "ZOOM" | "GOOGLE_MEET" | "OTHER";
        roomCode: string;
        meetingUrl: string | null;
        recordingUrl: string | null;
        status: "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";
        maxParticipants: number;
        isFreePreview: boolean;
        hostUserId: string | null;
        hostName: string;
        programName: string;
        programSlug: string;
        programPrice: number;
        programCurrency: string;
      };
      enrollmentId: string | null;
    }
  | {
      allowed: false;
      reason: "NOT_FOUND" | "CANCELLED" | "NOT_ENROLLED" | "PAYMENT_REQUIRED";
      message: string;
      programSlug?: string;
    }
> {
  const liveSession = await db.wellnessLiveSession.findUnique({
    where: { roomCode },
    include: {
      program: {
        select: {
          id: true,
          slug: true,
          name: true,
          price: true,
          currency: true,
          coachUserId: true,
          createdById: true,
          status: true,
        },
      },
      host: { select: { name: true } },
    },
  });

  if (!liveSession) {
    return {
      allowed: false,
      reason: "NOT_FOUND",
      message: "Live session not found.",
    };
  }

  const isHost =
    liveSession.hostUserId === user.id ||
    canManageProgramLiveSessions(user, liveSession.program);

  if (liveSession.status === "CANCELLED" && !isHost) {
    return {
      allowed: false,
      reason: "CANCELLED",
      message: "This live class has been cancelled.",
      programSlug: liveSession.program.slug,
    };
  }

  const programPrice = Number(liveSession.program.price);
  const baseSession = {
    id: liveSession.id,
    programId: liveSession.programId,
    title: liveSession.title,
    titleBn: liveSession.titleBn,
    description: liveSession.description,
    scheduledAt: liveSession.scheduledAt,
    durationMinutes: liveSession.durationMinutes,
    provider: liveSession.provider,
    roomCode: liveSession.roomCode,
    meetingUrl: liveSession.meetingUrl,
    recordingUrl: liveSession.recordingUrl,
    status: liveSession.status,
    maxParticipants: liveSession.maxParticipants,
    isFreePreview: liveSession.isFreePreview,
    hostUserId: liveSession.hostUserId,
    hostName: liveSession.host?.name ?? "Program Host",
    programName: liveSession.program.name,
    programSlug: liveSession.program.slug,
    programPrice,
    programCurrency: liveSession.program.currency,
  };

  if (isHost) {
    return { allowed: true, role: "host", session: baseSession, enrollmentId: null };
  }

  const enrollment = await db.wellnessEnrollment.findFirst({
    where: {
      programId: liveSession.programId,
      userId: user.id,
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    select: { id: true },
  });

  if (!enrollment) {
    return {
      allowed: false,
      reason: "NOT_ENROLLED",
      message: "Subscribe to this program to join its live classes.",
      programSlug: liveSession.program.slug,
    };
  }

  const paidOk = await isPaidProgramEnrollmentSettled(enrollment.id, programPrice);
  if (!paidOk) {
    return {
      allowed: false,
      reason: "PAYMENT_REQUIRED",
      message: "Complete your program subscription payment to join live classes.",
      programSlug: liveSession.program.slug,
    };
  }

  return { allowed: true, role: "member", session: baseSession, enrollmentId: enrollment.id };
}

export async function notifyProgramSubscribers(input: {
  programId: string;
  programName: string;
  sessionId: string;
  roomCode: string;
  title: string;
  message: string;
  dedupeSuffix: string;
  kind?: "INFO" | "SUCCESS" | "WARNING" | "ACTION";
}): Promise<number> {
  const enrollments = await db.wellnessEnrollment.findMany({
    where: {
      programId: input.programId,
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    select: { userId: true, id: true },
    take: 500,
  });

  let sent = 0;
  for (const enrollment of enrollments) {
    await createDashboardNotification({
      userId: enrollment.userId,
      dedupeKey: `program-live:${input.sessionId}:${input.dedupeSuffix}:${enrollment.userId}`,
      kind: input.kind ?? "INFO",
      department: "HEALTHCARE",
      title: input.title,
      message: `${input.programName} · ${input.message}`,
      href: `/programs/live/${input.roomCode}`,
    });
    sent += 1;
  }
  return sent;
}
