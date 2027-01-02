import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, ArrowLeft, CreditCard } from "lucide-react";
import { GroupLiveRoom } from "@/components/programs/group-live-room";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { resolveProgramLiveSessionAccess } from "@/lib/programs/live-sessions";

export const dynamic = "force-dynamic";

export default async function ProgramLiveClassroomPage({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await params;
  const session = await requireAuthenticatedSession(`/programs/live/${roomCode}`);
  const access = await resolveProgramLiveSessionAccess(session.user, roomCode);

  if (!access.allowed) {
    if (access.reason === "NOT_FOUND") notFound();

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
        <div className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-slate-900 p-7 text-center shadow-2xl">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
            {access.reason === "PAYMENT_REQUIRED" ? (
              <CreditCard className="size-7" />
            ) : (
              <Lock className="size-7" />
            )}
          </span>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold">
              {access.reason === "PAYMENT_REQUIRED"
                ? "Payment required"
                : access.reason === "CANCELLED"
                  ? "Live class cancelled"
                  : "Subscription required"}
            </h1>
            <p className="text-sm text-slate-300">{access.message}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            {access.reason === "PAYMENT_REQUIRED" ? (
              <Link
                className="inline-flex h-10 items-center justify-center rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white transition hover:bg-emerald-500"
                href="/dashboard/payments"
              >
                Complete Payment
              </Link>
            ) : access.programSlug ? (
              <Link
                className="inline-flex h-10 items-center justify-center rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white transition hover:bg-emerald-500"
                href={`/programs/${access.programSlug}`}
              >
                View Program &amp; Subscribe
              </Link>
            ) : null}
            <Link
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-200 hover:bg-white/10"
              href={access.programSlug ? `/programs/${access.programSlug}` : "/programs"}
            >
              <ArrowLeft className="size-3.5" />
              Back
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const backHref =
    access.role === "host"
      ? `/admin/healthcare/programs/${access.session.programId}`
      : access.enrollmentId
        ? `/dashboard/healthcare/programs/${access.enrollmentId}`
        : `/programs/${access.session.programSlug}`;

  return (
    <GroupLiveRoom
      backHref={backHref}
      currentUser={{ id: session.user.id, name: session.user.name }}
      role={access.role}
      session={{
        id: access.session.id,
        programId: access.session.programId,
        programName: access.session.programName,
        programSlug: access.session.programSlug,
        title: access.session.title,
        description: access.session.description,
        hostName: access.session.hostName,
        provider: access.session.provider,
        roomCode: access.session.roomCode,
        meetingUrl: access.session.meetingUrl,
        recordingUrl: access.session.recordingUrl,
        status: access.session.status,
        maxParticipants: access.session.maxParticipants,
        scheduledAtIso: access.session.scheduledAt.toISOString(),
        durationMinutes: access.session.durationMinutes,
      }}
    />
  );
}
