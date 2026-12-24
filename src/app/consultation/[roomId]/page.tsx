import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert, VideoOff } from "lucide-react";
import { WebRtcVideoRoom } from "@/components/consultation/webrtc-video-room";
import { getCurrentSession } from "@/lib/auth/session";
import { authorizeConsultationRoom } from "@/lib/consultation/access";

export const dynamic = "force-dynamic";

function StatusCard({
  title,
  message,
  href,
  buttonLabel,
  isForbidden = false,
}: {
  title: string;
  message: string;
  href: string;
  buttonLabel: string;
  isForbidden?: boolean;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f4ef] p-6">
      <div className="w-full max-w-md space-y-5 rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            isForbidden ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"
          }`}
        >
          {isForbidden ? <ShieldAlert className="h-7 w-7" /> : <VideoOff className="h-7 w-7" />}
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-foreground">{title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
        </div>
        <Link
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 !text-sm !font-semibold !text-white transition hover:opacity-95"
          href={href}
          style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{buttonLabel}</span>
        </Link>
      </div>
    </div>
  );
}

export default async function ConsultationRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const session = await getCurrentSession();

  if (!session) {
    redirect(`/login?returnTo=${encodeURIComponent(`/consultation/${roomId}`)}`);
  }

  const access = await authorizeConsultationRoom(roomId, session.user);

  if (access.status === "NOT_FOUND") {
    notFound();
  }

  if (access.status === "FORBIDDEN") {
    return (
      <StatusCard
        buttonLabel="Back to appointments"
        href={access.returnHref}
        isForbidden
        message="Only the assigned doctor and the assigned patient for this appointment are authorized to enter this video consultation room."
        title="Access denied"
      />
    );
  }

  if (access.status === "NOT_ONLINE") {
    return (
      <StatusCard
        buttonLabel="Open appointment"
        href={access.returnHref}
        message={`Appointment ${access.appointmentCode} is scheduled as an in-person chamber visit, not an online video consultation.`}
        title="Not a video consultation"
      />
    );
  }

  if (access.status === "NOT_ACTIVE") {
    return (
      <StatusCard
        buttonLabel="Open appointment"
        href={access.returnHref}
        message={`Appointment ${access.appointmentCode} is currently ${access.appointmentStatus.replaceAll("_", " ")}. Video calls are available for confirmed, checked-in, or active consultations.`}
        title="Consultation room unavailable"
      />
    );
  }

  return (
    <WebRtcVideoRoom
      appointmentCode={access.appointmentCode}
      canRecord={access.canRecord}
      dateLabel={access.dateLabel}
      departmentName={access.departmentName}
      doctorPatientChartHref={access.doctorPatientChartHref}
      peerName={access.peerName}
      peerRole={access.peerRole}
      returnHref={access.returnHref}
      role={access.role}
      roomId={access.roomId}
      selfName={access.selfName}
      selfUserId={access.selfUserId}
      specialty={access.specialty}
      timeLabel={access.timeLabel}
    />
  );
}
