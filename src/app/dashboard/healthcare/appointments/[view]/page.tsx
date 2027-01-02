import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentPayModal } from "@/components/appointments/appointment-pay-modal";
import { AppointmentStatusBadge, DoctorAvatar } from "@/components/appointments/appointment-ui";
import { DashboardAppointmentList } from "@/components/appointments/dashboard-appointment-list";
import { ConsultationRecordingsCard } from "@/components/consultation/consultation-recordings-card";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { DocumentModalTrigger } from "@/components/finance/document-modal-trigger";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Label } from "@/components/ui/label";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { Textarea } from "@/components/ui/textarea";
import type { AppointmentStatus } from "@/generated/prisma/client";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";
import { meetingPlatformLabel } from "@/lib/appointments/validation";
import { canViewerDeleteRecording } from "@/lib/consultation/recordings";
import {
  isDoctorRecordingAllowed,
  listVisibleAppointmentRecordings,
} from "@/lib/consultation/recordings-service";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getManualPaymentAccounts } from "@/lib/finance/manual-accounts";
import { ensurePaymentAccount } from "@/lib/finance/service";
import { isUncompletedExternalGatewayTx, paymentStatusLabel } from "@/lib/finance/status";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type VisitGuide = {
  headline: string;
  body: string;
  tone: "info" | "success" | "warning" | "neutral";
  activeStage: number;
};

function getVisitGuide(input: {
  status: AppointmentStatus;
  consultationMode: "OFFLINE" | "ONLINE";
  code: string;
  doctorName: string;
  location: string;
  roomLabel: string;
  startTime: string;
  endTime: string;
  serialNumber: number | null;
  meetingUrl: string | null;
}): VisitGuide {
  const time = formatDisplayTime(input.startTime);
  const chamberWindow = `${formatDisplayTime(input.startTime)}–${formatDisplayTime(input.endTime)}`;
  const serial = input.serialNumber ? `#${input.serialNumber}` : "Assigned at booking";
  const isOnline = input.consultationMode === "ONLINE";
  const platform = meetingPlatformLabel(input.meetingUrl);

  switch (input.status) {
    case "PENDING":
      return {
        headline: isOnline
          ? "Step 2: Awaiting doctor confirmation"
          : "Step 2: Awaiting doctor / reception confirmation",
        body: isOnline
          ? `Your online request (${input.code}) for ${time} is queued. Once confirmed, your doctor will activate the built-in video room or share a Zoom, Google Meet, WhatsApp, or other meeting link right here.`
          : `Your offline chamber request (${input.code}, Serial ${serial}) is queued for ${chamberWindow} at ${input.location} (${input.roomLabel}).`,
        tone: "warning",
        activeStage: 1,
      };
    case "CONFIRMED":
      return {
        headline: isOnline
          ? input.meetingUrl
            ? `Your ${platform} link is ready — join at ${time}`
            : `Confirmed for ${time} — your built-in video room is ready`
          : `Offline chamber confirmed — Serial ${serial}`,
        body: isOnline
          ? input.meetingUrl
            ? `Join ${input.doctorName} at ${time} using the ${platform} link below (the built-in video call room is also available as backup).`
            : `Join ${input.doctorName} directly inside Holy Life at ${time} using the Join Video Call button below.`
          : `Visit ${input.location} (${input.roomLabel}) during chamber hours (${chamberWindow}). Your queue serial is ${serial} — present code ${input.code} at reception.`,
        tone: isOnline ? "success" : "info",
        activeStage: 2,
      };
    case "CHECKED_IN":
      return {
        headline: isOnline ? "Ready to join your video consultation" : "You are checked in — wait for your queue serial",
        body: isOnline
          ? input.meetingUrl
            ? `Your doctor has checked your session in for ${time}. Join via the built-in video room or ${platform} below whenever ready.`
            : `Your doctor has checked your session in for ${time}. Open the built-in video consultation room below whenever ready.`
          : `Please wait near ${input.roomLabel} (${input.location}). ${input.doctorName} will call queue serial ${serial}.`,
        tone: "info",
        activeStage: 3,
      };
    case "IN_CONSULTATION":
      return {
        headline: "Consultation currently in progress",
        body: isOnline
          ? `You are in an online consultation with ${input.doctorName}. Once completed, your signed prescription and advice will appear here.`
          : `You are currently in consultation with ${input.doctorName} at ${input.roomLabel}. Once completed, your signed prescription and advice will appear here.`,
        tone: "success",
        activeStage: 3,
      };
    case "COMPLETED":
      return {
        headline: "Consultation completed",
        body: `Your visit with ${input.doctorName} is complete. Review your signed prescriptions, advice, and health records below.`,
        tone: "success",
        activeStage: 4,
      };
    case "CANCELLED":
      return {
        headline: "Appointment cancelled",
        body: "This booking has been cancelled and its slot released. You can book a new consultation anytime.",
        tone: "neutral",
        activeStage: 0,
      };
    case "NO_SHOW":
      return {
        headline: "Visit marked as missed (no-show)",
        body: "You did not check in for this slot. Book a new appointment when you are ready.",
        tone: "neutral",
        activeStage: 0,
      };
  }
}

const OFFLINE_VISIT_STAGES = [
  "1. Request submitted",
  "2. Confirmed",
  "3. Clinic check-in",
  "4. Consultation & Rx",
] as const;

const ONLINE_VISIT_STAGES = [
  "1. Request submitted",
  "2. Confirmed",
  "3. Join video call",
  "4. Consultation & Rx",
] as const;

export default async function AppointmentViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: Promise<{ consultation?: string; success?: string; error?: string }>;
}) {
  const [{ view }, query] = await Promise.all([params, searchParams]);
  const session = await requireAuthenticatedSession(`/dashboard/healthcare/appointments/${view}`);

  if (view === "upcoming" || view === "history") {
    return (
      <DashboardAppointmentList
        consultationFilter={query.consultation}
        error={query.error}
        mode={view}
        success={query.success}
        userId={session.user.id}
      />
    );
  }

  const appointment = await db.appointment.findFirst({
    where: { id: view, userId: session.user.id },
    include: {
      doctor: { include: { department: true } },
      patient: true,
      clinicalEncounter: { select: { diagnosis: true, advice: true, followUpDate: true } },
      prescriptions: {
        where: { status: "SIGNED" },
        orderBy: { version: "desc" },
        select: {
          id: true,
          code: true,
          version: true,
          signedAt: true,
          followUpDate: true,
          _count: { select: { items: true } },
        },
      },
    },
  });

  if (!appointment) notFound();

  const [user, defaultAddress, existingPaymentAccount] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true },
    }),
    db.commerceAddress.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { addressLine1: true, city: true, district: true, postalCode: true },
    }),
    db.paymentAccount.findUnique({
      where: {
        domain_referenceType_referenceId: {
          domain: "HEALTHCARE",
          referenceType: "Appointment",
          referenceId: appointment.id,
        },
      },
      include: {
        transactions: {
          where: { type: "PAYMENT", status: "PENDING" },
          select: { amount: true, method: true, transactionReference: true, note: true },
        },
      },
    }),
  ]);

  let paymentAccount = existingPaymentAccount;
  if (
    !paymentAccount &&
    Number(appointment.fee) > 0 &&
    !["CANCELLED", "NO_SHOW"].includes(appointment.status)
  ) {
    try {
      const created = await ensurePaymentAccount({
        userId: session.user.id,
        domain: "HEALTHCARE",
        referenceType: "Appointment",
        referenceId: appointment.id,
        referenceCode: appointment.code,
        description: `${appointment.doctor.name} consultation`,
        amountDue: appointment.fee,
        currency: "BDT",
      });
      paymentAccount = { ...created, transactions: [] };
    } catch (syncError) {
      console.error("Appointment detail payment account sync failed", syncError);
    }
  }

  const amountDue = paymentAccount ? Number(paymentAccount.amountDue) : Number(appointment.fee);
  const currency = paymentAccount?.currency ?? "BDT";
  const netPaid = paymentAccount
    ? Math.max(0, Number(paymentAccount.paidAmount) - Number(paymentAccount.refundedAmount))
    : 0;
  const outstanding = Math.max(0, amountDue - netPaid);
  const pendingTotal = paymentAccount
    ? paymentAccount.transactions
        .filter((tx) => !isUncompletedExternalGatewayTx(tx))
        .reduce((sum, tx) => sum + Number(tx.amount), 0)
    : 0;
  const availableToPay = Math.max(0, Math.round((outstanding - pendingTotal) * 100) / 100);
  const effectivePaymentStatus = paymentAccount?.status ?? appointment.paymentStatus;
  const paymentPendingVerification =
    appointment.paymentStatus !== "PAID" &&
    (paymentAccount?.status === "PENDING_VERIFICATION" || pendingTotal > 0);
  const canPayOnlineOrManual =
    effectivePaymentStatus !== "PAID" &&
    availableToPay > 0 &&
    !["CANCELLED", "NO_SHOW"].includes(appointment.status) &&
    effectivePaymentStatus !== "REFUNDED";

  const onlineProviders = availablePaymentGatewayProviders();
  const [activeGateways, manualAccounts, doctorRecordingEnabled, visibleRecordings] = await Promise.all([
    listActiveRuntimeGateways({ doctorProfileId: appointment.doctorId }),
    getManualPaymentAccounts(),
    appointment.consultationMode === "ONLINE"
      ? isDoctorRecordingAllowed(appointment.doctorId)
      : Promise.resolve(false),
    appointment.consultationMode === "ONLINE"
      ? listVisibleAppointmentRecordings(appointment.id, {
          userId: session.user.id,
          role: "patient",
        })
      : Promise.resolve([]),
  ]);
  const recordingItems = visibleRecordings.map((item) => ({
    ...item,
    canDelete: canViewerDeleteRecording(item, {
      userId: session.user.id,
      isSuperAdmin: session.user.isSuperAdmin,
    }),
  }));
  const onlineIdentityReady = Boolean(
    user?.email && user.emailVerifiedAt && user.phone && user.phoneVerifiedAt,
  );
  const defaultBilling = {
    addressLine1: defaultAddress?.addressLine1 ?? "Holy Life Clinic Reception",
    city: defaultAddress?.city ?? "Rangpur",
    district: defaultAddress?.district ?? "Rangpur",
    postalCode: defaultAddress?.postalCode ?? "5400",
  };
  const requestKeyNonce = randomUUID().slice(0, 8);

  const cancellable = appointment.status === "PENDING" || appointment.status === "CONFIRMED";
  const isOnline = appointment.consultationMode === "ONLINE";
  const platformLabel = meetingPlatformLabel(appointment.meetingUrl);
  const canJoinMeeting =
    isOnline &&
    Boolean(appointment.meetingUrl) &&
    !["CANCELLED", "NO_SHOW"].includes(appointment.status);
  const location = appointment.doctor.location ?? "Holy Life, Rangpur";
  const roomLabel = appointment.doctor.roomLabel ?? "Reception will guide you";
  const guide = getVisitGuide({
    status: appointment.status,
    consultationMode: appointment.consultationMode,
    code: appointment.code,
    doctorName: appointment.doctor.name,
    location,
    roomLabel,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    serialNumber: appointment.serialNumber,
    meetingUrl: appointment.meetingUrl,
  });
  const visitStages = isOnline ? ONLINE_VISIT_STAGES : OFFLINE_VISIT_STAGES;
  const showClinicalSummary =
    appointment.status === "COMPLETED" &&
    Boolean(appointment.clinicalEncounter?.advice || appointment.clinicalEncounter?.followUpDate);

  const patientInitials =
    appointment.patientName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "PT";

  const consultationItems = [
    { icon: "calendar" as const, label: "Date", value: formatDisplayDate(appointment.appointmentDate) },
    {
      icon: "appointment" as const,
      label: isOnline ? "Booked time" : "Chamber hours",
      value: `${formatDisplayTime(appointment.startTime)}–${formatDisplayTime(appointment.endTime)}`,
    },
    {
      icon: "users" as const,
      label: "Queue serial",
      value: appointment.serialNumber ? `#${appointment.serialNumber}` : "Pending",
    },
    {
      icon: "activity" as const,
      label: "Consultation mode",
      value: isOnline ? "Online (Video)" : "Offline (Chamber)",
    },
    { icon: "home" as const, label: isOnline ? "Platform" : "Location", value: isOnline ? (appointment.meetingUrl ? platformLabel : "Holy Life Video") : location },
    {
      icon: "doctor" as const,
      label: isOnline ? "Room / Access" : "Room",
      value: isOnline
        ? ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(appointment.status)
          ? "Video room ready"
          : appointment.status === "PENDING"
            ? "Pending confirmation"
            : "Closed"
        : roomLabel,
    },
    { icon: "activity" as const, label: "Fee", value: formatMoney(amountDue, currency) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
              href="/dashboard/healthcare/appointments"
            >
              <Icon name="arrow-left" size={14} />
              Back to appointments
            </Link>
            <Link
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "h-9 px-3.5")}
              href="/appointment"
            >
              <Icon name="appointment" size={14} />
              Book another
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Appointments", href: "/dashboard/healthcare/appointments" },
          { label: appointment.code },
        ]}
        description={`${appointment.doctor.name} · ${formatDisplayDate(appointment.appointmentDate)} · ${formatDisplayTime(appointment.startTime)}`}
        eyebrow="Appointment details"
        title={appointment.code}
      />

      {query.error ? (
        <Alert variant="destructive">
          <AlertDescription>{query.error}</AlertDescription>
        </Alert>
      ) : null}
      {query.success ? (
        <Alert variant="success">
          <AlertDescription>{query.success}</AlertDescription>
        </Alert>
      ) : null}

      <MemberStatStrip
        ariaLabel="Appointment snapshot"
        items={[
          {
            label: "Visit schedule",
            value: formatDisplayDate(appointment.appointmentDate),
            helper: `${formatDisplayTime(appointment.startTime)}–${formatDisplayTime(appointment.endTime)}`,
            icon: "calendar",
            tone: "health",
          },
          {
            label: "Queue serial",
            value: appointment.serialNumber ? `#${appointment.serialNumber}` : "Pending",
            helper: roomLabel,
            icon: "users",
            tone: "neutral",
          },
          {
            label: "Consultation fee",
            value: formatMoney(amountDue, currency),
            helper: paymentPendingVerification
              ? "Pending verification"
              : paymentStatusLabel(effectivePaymentStatus),
            icon: "activity",
            tone: effectivePaymentStatus === "PAID" ? "success" : "warning",
          },
          {
            label: "Prescriptions",
            value: String(appointment.prescriptions.length),
            helper: appointment.prescriptions.length > 0 ? "Signed & ready" : "Available after visit",
            icon: "file",
            tone: "learning",
          },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <SectionCard
            action={
              <StatusBadge tone={guide.tone}>
                {guide.activeStage >= 4
                  ? "Complete"
                  : isOnline
                    ? "Online video visit"
                    : "Offline chamber visit"}
              </StatusBadge>
            }
            description={
              isOnline
                ? "Step-by-step instructions to join your online consultation with your doctor."
                : "Step-by-step instructions to visit the chamber with your queue serial."
            }
            title="How to meet your doctor"
          >
            <ol
              aria-label="Consultation progress"
              className="member-visit-steps grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
            >
              {visitStages.map((stageLabel, index) => {
                const stepNumber = index + 1;
                const isDone =
                  guide.activeStage > stepNumber ||
                  (guide.activeStage === 4 && appointment.status === "COMPLETED");
                const isCurrent =
                  guide.activeStage === stepNumber &&
                  !(stepNumber === 4 && appointment.status === "COMPLETED");
                return (
                  <li
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium",
                      isDone
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : isCurrent
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-secondary/40 text-muted-foreground",
                    )}
                    key={stageLabel}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold",
                        isDone
                          ? "border-emerald-500 bg-emerald-600 text-white"
                          : isCurrent
                            ? "border-primary-foreground/30 bg-primary-foreground/15 text-primary-foreground"
                            : "border-border bg-card text-foreground",
                      )}
                    >
                      {isDone ? <Icon name="check" size={12} /> : stepNumber}
                    </span>
                    <span className="leading-snug">{stageLabel}</span>
                  </li>
                );
              })}
            </ol>

            <div
              className={cn(
                "mt-4 rounded-xl border p-4 text-sm",
                guide.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-100"
                  : guide.tone === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
                    : guide.tone === "info"
                      ? "border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-100"
                      : "border-border bg-secondary/40 text-foreground",
              )}
            >
              <strong className="block font-semibold">{guide.headline}</strong>
              <p className="mt-1 text-xs leading-relaxed opacity-90 sm:text-sm">{guide.body}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-medium">
                {isOnline ? (
                  <span className="rounded-md border border-current/20 bg-white/60 px-2.5 py-1 dark:bg-black/20">
                    Mode: Online ({platformLabel})
                  </span>
                ) : (
                  <span className="rounded-md border border-current/20 bg-white/60 px-2.5 py-1 dark:bg-black/20">
                    Serial: {appointment.serialNumber ? `#${appointment.serialNumber}` : "Pending"}
                  </span>
                )}
                <span className="rounded-md border border-current/20 bg-white/60 px-2.5 py-1 dark:bg-black/20">
                  Code: {appointment.code}
                </span>
                <span className="rounded-md border border-current/20 bg-white/60 px-2.5 py-1 dark:bg-black/20">
                  {isOnline
                    ? `Time: ${formatDisplayTime(appointment.startTime)}`
                    : `Room: ${roomLabel}`}
                </span>
              </div>

              {isOnline &&
              ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(appointment.status) ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-white/95 p-3.5 dark:border-emerald-800 dark:bg-zinc-900">
                  <div className="min-w-0 space-y-0.5">
                    <strong className="block text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                      Built-in Free Video Consultation Room
                    </strong>
                    <p className="text-xs text-muted-foreground">
                      Join your doctor directly inside Holy Life with encrypted 1-on-1 audio, video, and screen sharing.
                    </p>
                  </div>
                  <Link
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white shadow-xs transition hover:opacity-95"
                    href={`/consultation/${appointment.id}`}
                    style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                  >
                    Join Video Call
                  </Link>
                </div>
              ) : null}

              {canJoinMeeting && appointment.meetingUrl ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-white/90 p-3.5 dark:border-emerald-800 dark:bg-zinc-900">
                  <div className="min-w-0 space-y-0.5">
                    <strong className="block text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      {platformLabel} consultation link
                    </strong>
                    <p className="truncate font-mono text-xs text-foreground">{appointment.meetingUrl}</p>
                    {appointment.meetingNotes ? (
                      <p className="text-xs text-muted-foreground">{appointment.meetingNotes}</p>
                    ) : null}
                  </div>
                  <a
                    className={cn(buttonVariants({ variant: "default", size: "sm" }), "h-9 px-4")}
                    href={appointment.meetingUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Join {platformLabel}
                  </a>
                </div>
              ) : isOnline && appointment.status === "PENDING" ? (
                <p className="mt-3 text-xs font-medium opacity-85">
                  Your built-in video consultation room will unlock as soon as your doctor confirms this appointment.
                </p>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard
            action={<AppointmentStatusBadge status={appointment.status} />}
            description="Keep this appointment code for reception check-in and support."
            title="Consultation details"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/80 bg-muted/30 p-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <DoctorAvatar imageUrl={appointment.doctor.imageUrl} name={appointment.doctor.name} />
                <div className="min-w-0 space-y-0.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {appointment.doctor.department.name}
                  </span>
                  <h3 className="truncate text-base font-semibold tracking-tight text-foreground">
                    {appointment.doctor.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {appointment.doctor.specialization}
                    {appointment.doctor.qualifications ? ` · ${appointment.doctor.qualifications}` : ""}
                  </p>
                </div>
              </div>
              <Link
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
                href={`/our-expertise/${appointment.doctor.slug}`}
              >
                Doctor profile
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {consultationItems.map((item) => (
                <div
                  className="flex items-start gap-3 rounded-lg border border-border/80 bg-card p-3.5"
                  key={item.label}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground"
                  >
                    <Icon name={item.icon} size={16} />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      {item.label}
                    </span>
                    <strong className="block text-sm font-semibold text-foreground">{item.value}</strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1 rounded-lg border border-border/70 bg-muted/25 p-4">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Reason for visit
              </span>
              <p className="text-sm leading-relaxed text-foreground">
                {appointment.reason ?? "No specific reason provided."}
              </p>
            </div>
          </SectionCard>

          {appointment.prescriptions.length > 0 ? (
            <SectionCard
              description="Signed prescriptions issued for this consultation."
              title="Signed prescriptions"
            >
              <div className="grid gap-3">
                {appointment.prescriptions.map((rx) => (
                  <Card
                    className="flex flex-wrap items-center justify-between gap-3 border-border bg-card p-4"
                    key={rx.id}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        <Icon name="file" size={16} />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="font-mono text-sm font-semibold text-foreground">{rx.code}</strong>
                          <Badge variant="secondary">v{rx.version}</Badge>
                        </div>
                        <span className="block text-xs text-muted-foreground">
                          {rx._count.items} medicine{rx._count.items === 1 ? "" : "s"}
                          {rx.followUpDate ? ` · Follow-up ${formatDisplayDate(rx.followUpDate)}` : ""}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        className={cn(buttonVariants({ variant: "default", size: "sm" }), "h-9 px-3.5")}
                        href={`/dashboard/healthcare/prescriptions/${rx.id}`}
                      >
                        View prescription
                      </Link>
                      <Link
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
                        href={`/dashboard/healthcare/prescriptions/${rx.id}/print`}
                      >
                        <Icon name="file" size={14} />
                        Print / PDF
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </SectionCard>
          ) : null}

          {isOnline && (doctorRecordingEnabled || recordingItems.length > 0) ? (
            <SectionCard
              description="Watch or download recordings from your online video consultation. Your own recordings are private to you."
              title="Consultation video recordings"
            >
              <ConsultationRecordingsCard
                appointmentId={appointment.id}
                recordingEnabled={doctorRecordingEnabled}
                recordings={recordingItems}
                viewerRole="patient"
              />
            </SectionCard>
          ) : null}

          {showClinicalSummary ? (
            <SectionCard
              action={
                <Link
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 px-3.5")}
                  href="/dashboard/healthcare/records"
                >
                  View health records
                </Link>
              }
              description="Doctor guidance saved during your completed visit."
              title="Consultation summary & follow-up"
            >
              <div className="grid gap-3">
                {appointment.clinicalEncounter?.advice ? (
                  <div className="space-y-1 rounded-lg border border-border/70 bg-muted/25 p-4">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Doctor advice
                    </span>
                    <p className="text-sm leading-relaxed text-foreground">
                      {appointment.clinicalEncounter.advice}
                    </p>
                  </div>
                ) : null}
                {appointment.clinicalEncounter?.followUpDate ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-card p-3.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Recommended follow-up date
                    </span>
                    <strong className="text-sm font-semibold text-foreground">
                      {formatDisplayDate(appointment.clinicalEncounter.followUpDate)}
                    </strong>
                  </div>
                ) : null}
              </div>
            </SectionCard>
          ) : null}

          {cancellable ? (
            <SectionCard
              description="Cancellation keeps the record in your history and releases the slot for another patient."
              title="Cancel appointment"
            >
              <form
                action={`/api/dashboard/appointments/${appointment.id}/cancel`}
                className="space-y-4"
                method="post"
              >
                <div className="space-y-2">
                  <Label htmlFor="cancel-reason">Cancellation reason</Label>
                  <Textarea
                    id="cancel-reason"
                    maxLength={500}
                    name="reason"
                    placeholder="Tell Holy Life why you need to cancel."
                    rows={3}
                  />
                </div>
                <Button
                  className="h-9 border-red-200 px-4 !text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:!text-red-300 dark:hover:bg-red-950/40"
                  type="submit"
                  variant="outline"
                >
                  Cancel appointment
                </Button>
              </form>
            </SectionCard>
          ) : null}
        </div>

        <div className="space-y-6 lg:col-span-4">
          <SectionCard title="Status & payment">
            <div className="divide-y divide-border/70 text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                <span className="text-xs font-medium text-muted-foreground">Appointment</span>
                <AppointmentStatusBadge status={appointment.status} />
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-xs font-medium text-muted-foreground">Payment</span>
                <StatusBadge
                  tone={
                    effectivePaymentStatus === "PAID"
                      ? "success"
                      : paymentPendingVerification || effectivePaymentStatus === "PARTIAL"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {paymentPendingVerification
                    ? "Pending verification"
                    : paymentStatusLabel(effectivePaymentStatus)}
                </StatusBadge>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-xs font-medium text-muted-foreground">Total fee</span>
                <strong className="font-semibold tabular-nums text-foreground">
                  {formatMoney(amountDue, currency)}
                </strong>
              </div>
              {netPaid > 0 ? (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-xs font-medium text-muted-foreground">Verified paid</span>
                  <strong className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatMoney(netPaid, currency)}
                  </strong>
                </div>
              ) : null}
              {outstanding > 0 ? (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-xs font-medium text-muted-foreground">Outstanding</span>
                  <strong className="font-semibold tabular-nums text-foreground">
                    {formatMoney(outstanding, currency)}
                  </strong>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                <span className="text-xs font-medium text-muted-foreground">Source</span>
                <Badge variant="info">{appointment.source}</Badge>
              </div>
            </div>

            {paymentPendingVerification ? (
              <Alert className="mt-4 border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertDescription className="col-span-full text-xs text-amber-900 dark:text-amber-200">
                  {availableToPay <= 0
                    ? "Your payment reference covering the full fee has been submitted and is awaiting finance verification. Once verified, the status will update to Paid automatically."
                    : `${formatMoney(pendingTotal, currency)} is submitted and awaiting finance verification. Remaining payable balance: ${formatMoney(availableToPay, currency)}.`}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {canPayOnlineOrManual && paymentAccount ? (
                <AppointmentPayModal
                  accountId={paymentAccount.id}
                  activeGateways={activeGateways}
                  amountDue={amountDue}
                  appointmentCode={appointment.code}
                  currency={currency}
                  defaultBilling={defaultBilling}
                  doctorName={appointment.doctor.name}
                  manualAccounts={manualAccounts}
                  onlineIdentityReady={onlineIdentityReady}
                  onlineProviders={onlineProviders}
                  outstanding={outstanding}
                  pendingTotal={pendingTotal}
                  requestKeyPrefix={`appt-detail:${appointment.id}:${requestKeyNonce}`}
                  returnTo={`/dashboard/healthcare/appointments/${appointment.id}`}
                />
              ) : null}
              {paymentAccount ? (
                <DocumentModalTrigger
                  accountId={paymentAccount.id}
                  fullPageHref={`/dashboard/payments/${paymentAccount.id}/invoice`}
                  kind="invoice"
                  label="Invoice"
                  variant="secondary"
                />
              ) : null}
              <Link
                className={cn(
                  buttonVariants({
                    variant: canPayOnlineOrManual && !paymentAccount ? "default" : "outline",
                    size: "sm",
                  }),
                  "h-9 px-3.5",
                )}
                href="/dashboard/payments"
              >
                {paymentPendingVerification
                  ? "View payment status"
                  : canPayOnlineOrManual && !paymentAccount
                    ? "Pay consultation fee"
                    : "All payments"}
              </Link>
            </div>
          </SectionCard>

          <SectionCard title="Patient">
            <div className="flex items-center gap-3.5">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-sm font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                {patientInitials}
              </span>
              <div className="min-w-0 space-y-1">
                <h3 className="truncate text-sm font-semibold text-foreground">{appointment.patientName}</h3>
                <Badge className="font-mono text-[11px]" variant="secondary">
                  {appointment.patient.patientCode}
                </Badge>
              </div>
            </div>

            <div className="mt-4 divide-y divide-border/70 rounded-lg border border-border/70 bg-muted/25 text-xs">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-muted-foreground">Mobile</span>
                <strong className="font-semibold text-foreground">{appointment.patientPhone}</strong>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-muted-foreground">Email</span>
                <strong className="truncate font-semibold text-foreground">
                  {appointment.patientEmail ?? "Not provided"}
                </strong>
              </div>
            </div>

            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-4 h-9 w-full justify-center")}
              href="/dashboard/healthcare/records"
            >
              View health records
            </Link>
          </SectionCard>

          {appointment.cancellationReason ? (
            <SectionCard title="Cancellation note">
              <Alert variant="destructive">
                <AlertDescription>{appointment.cancellationReason}</AlertDescription>
              </Alert>
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
