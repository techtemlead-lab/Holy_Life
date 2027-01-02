import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Video } from "lucide-react";
import { AppointmentPayModal } from "@/components/appointments/appointment-pay-modal";
import { AppointmentFlash, AppointmentStatusBadge, DoctorAvatar } from "@/components/appointments/appointment-ui";
import { DocumentModalTrigger } from "@/components/finance/document-modal-trigger";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { dashboardAppointments } from "@/lib/appointments/queries";
import { formatDisplayDate, formatDisplayTime } from "@/lib/appointments/time";
import { meetingPlatformLabel } from "@/lib/appointments/validation";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";
import { getManualPaymentAccounts } from "@/lib/finance/manual-accounts";
import { ensurePaymentAccount } from "@/lib/finance/service";
import { isUncompletedExternalGatewayTx, paymentStatusLabel } from "@/lib/finance/status";
import { availablePaymentGatewayProviders } from "@/lib/payments/gateway/config";
import { listActiveRuntimeGateways } from "@/lib/payments/gateway/runtime";
import { cn } from "@/lib/utils";

function paymentTone(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === "PAID") return "success";
  if (status === "PENDING_VERIFICATION" || status === "PARTIAL") return "warning";
  if (status === "REFUNDED") return "info";
  return "neutral";
}

export async function DashboardAppointmentList({
  userId,
  mode,
  consultationFilter,
  success,
  error,
}: {
  userId: string;
  mode: "all" | "upcoming" | "history";
  consultationFilter?: string | null;
  success?: string | null;
  error?: string | null;
}) {
  const activePath = mode === "all" ? "/dashboard/healthcare/appointments" : `/dashboard/healthcare/appointments/${mode}`;
  const normalizedFilter =
    consultationFilter?.trim().toUpperCase() === "ONLINE"
      ? "ONLINE"
      : consultationFilter?.trim().toUpperCase() === "OFFLINE"
        ? "OFFLINE"
        : "ALL";

  const appointments = await dashboardAppointments(userId, mode);
  const filteredAppointments = (
    normalizedFilter === "ALL"
      ? appointments
      : appointments.filter((item) => item.consultationMode === normalizedFilter)
  )
    .slice()
    .sort((a, b) => b.appointmentDate.getTime() - a.appointmentDate.getTime());

  const appointmentIds = appointments.map((item) => item.id);
  const onlineProviders = availablePaymentGatewayProviders();
  const uniqueDoctorIds = [...new Set(appointments.map((item) => item.doctorId))];
  const doctorGatewayPairs = await Promise.all(
    uniqueDoctorIds.map(async (doctorProfileId) => [
      doctorProfileId,
      await listActiveRuntimeGateways({ doctorProfileId }),
    ] as const),
  );
  const gatewaysByDoctorId = new Map(doctorGatewayPairs);

  const [user, defaultAddress, existingAccounts, manualAccounts] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true },
    }),
    db.commerceAddress.findFirst({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { addressLine1: true, city: true, district: true, postalCode: true },
    }),
    appointmentIds.length
      ? db.paymentAccount.findMany({
          where: {
            userId,
            domain: "HEALTHCARE",
            referenceType: "Appointment",
            referenceId: { in: appointmentIds },
          },
          include: {
            transactions: {
              where: { type: "PAYMENT", status: "PENDING" },
              select: { amount: true, method: true, transactionReference: true, note: true },
            },
          },
        })
      : Promise.resolve([]),
    getManualPaymentAccounts(),
  ]);

  const accountByAppointmentId = new Map(
    existingAccounts.map((account) => [account.referenceId, account]),
  );

  for (const appointment of appointments) {
    if (
      !accountByAppointmentId.has(appointment.id) &&
      Number(appointment.fee) > 0 &&
      !["CANCELLED", "NO_SHOW"].includes(appointment.status)
    ) {
      try {
        const created = await ensurePaymentAccount({
          userId,
          domain: "HEALTHCARE",
          referenceType: "Appointment",
          referenceId: appointment.id,
          referenceCode: appointment.code,
          description: `${appointment.doctor.name} consultation`,
          amountDue: appointment.fee,
          currency: "BDT",
        });
        accountByAppointmentId.set(appointment.id, { ...created, transactions: [] });
      } catch (syncError) {
        console.error("Dashboard appointment payment account sync failed", syncError);
      }
    }
  }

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

  const confirmedCount = appointments.filter((item) =>
    ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(item.status),
  ).length;
  const onlineAppointments = appointments.filter((item) => item.consultationMode === "ONLINE");
  const offlineCount = appointments.length - onlineAppointments.length;
  const onlineLinksReadyCount = onlineAppointments.filter((item) =>
    ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(item.status),
  ).length;
  const completedCount = appointments.filter((item) => item.status === "COMPLETED").length;

  const sectionTitle =
    mode === "upcoming"
      ? "Upcoming appointments"
      : mode === "history"
        ? "Appointment history"
        : "All appointments";

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        actions={
          <ButtonLink href="/appointment" icon="appointment">
            Book appointment
          </ButtonLink>
        }
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Healthcare" },
          { label: "Appointments" },
        ]}
        description="Track offline chamber serials, join built-in online video consultations, and settle fees in one place."
        eyebrow="My healthcare"
        title="My appointments"
      />

      <MemberStatStrip
        ariaLabel="Appointments summary"
        items={[
          {
            label: "Appointments in view",
            value: String(appointments.length),
            helper: mode === "all" ? "Full consultation history" : `${mode} filter`,
            icon: "calendar",
            tone: "health",
          },
          {
            label: "Active / confirmed",
            value: String(confirmedCount),
            helper: "Ready or in queue",
            icon: "appointment",
            tone: "neutral",
          },
          {
            label: "Online video",
            value: String(onlineAppointments.length),
            helper: onlineLinksReadyCount > 0 ? `${onlineLinksReadyCount} video room ready` : "Built-in Video Call",
            icon: "activity",
            tone: "learning",
          },
          {
            label: "Completed visits",
            value: String(completedCount),
            helper: "With clinical follow-up",
            icon: "check",
            tone: "success",
          },
        ]}
      />

      <AppointmentFlash error={error} success={success} />

      <SectionCard
        action={
          <div
            aria-label="Filter by consultation mode"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-secondary/50 p-1"
            role="group"
          >
            <Link
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                normalizedFilter === "ALL"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              href={activePath}
            >
              All ({appointments.length})
            </Link>
            <Link
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                normalizedFilter === "ONLINE"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              href={`${activePath}?consultation=ONLINE`}
            >
              Online ({onlineAppointments.length})
            </Link>
            <Link
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                normalizedFilter === "OFFLINE"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              href={`${activePath}?consultation=OFFLINE`}
            >
              Offline ({offlineCount})
            </Link>
          </div>
        }
        description={`${filteredAppointments.length} appointment${filteredAppointments.length === 1 ? "" : "s"} shown.`}
        title={sectionTitle}
      >
        {filteredAppointments.length ? (
          <div className="grid gap-3.5">
            {filteredAppointments.map((appointment) => {
              const account = accountByAppointmentId.get(appointment.id) ?? null;
              const amountDue = account ? Number(account.amountDue) : Number(appointment.fee);
              const netPaid = account
                ? Math.max(0, Number(account.paidAmount) - Number(account.refundedAmount))
                : 0;
              const outstanding = Math.max(0, amountDue - netPaid);
              const pendingTotal = account
                ? account.transactions
                    .filter((tx) => !isUncompletedExternalGatewayTx(tx))
                    .reduce((sum, tx) => sum + Number(tx.amount), 0)
                : 0;
              const availableToPay = Math.max(0, Math.round((outstanding - pendingTotal) * 100) / 100);
              const effectivePaymentStatus = account?.status ?? appointment.paymentStatus;
              const hasFullPendingVerification =
                Boolean(account) &&
                outstanding > 0 &&
                availableToPay <= 0 &&
                pendingTotal > 0 &&
                !["CANCELLED", "NO_SHOW"].includes(appointment.status) &&
                effectivePaymentStatus !== "REFUNDED";
              const canPay =
                Boolean(account) &&
                availableToPay > 0 &&
                !["CANCELLED", "NO_SHOW"].includes(appointment.status) &&
                effectivePaymentStatus !== "REFUNDED";

              const isOnline = appointment.consultationMode === "ONLINE";
              const platformLabel = meetingPlatformLabel(appointment.meetingUrl);
              const canJoinBuiltInVideo =
                isOnline &&
                ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(appointment.status);
              const canJoinMeeting =
                isOnline &&
                Boolean(appointment.meetingUrl) &&
                !["CANCELLED", "NO_SHOW", "COMPLETED"].includes(appointment.status);

              return (
                <Card
                  className="overflow-hidden border-border/90 p-0 transition-all duration-150 hover:border-zinc-400 hover:shadow-xs dark:hover:border-zinc-600"
                  key={appointment.id}
                >
                  {/* Tier 1: Core identity, mode, status & schedule */}
                  <div className="flex flex-col gap-3.5 p-4 sm:flex-row sm:items-start sm:justify-between sm:px-5 sm:py-4">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <DoctorAvatar
                        imageUrl={appointment.doctor.imageUrl}
                        name={appointment.doctor.name}
                        size="small"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold tracking-wide text-muted-foreground">
                            {appointment.code}
                          </span>
                          <Badge
                            className={cn(
                              "px-2 py-0 text-[11px] font-medium",
                              isOnline
                                ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
                            )}
                            variant="outline"
                          >
                            {isOnline
                              ? "Online Video"
                              : `Offline${appointment.serialNumber ? ` · Serial #${appointment.serialNumber}` : ""}`}
                          </Badge>
                        </div>
                        <h3 className="truncate text-base font-semibold tracking-tight text-foreground">
                          {appointment.doctor.name}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {appointment.doctor.specialization} · {appointment.serviceType}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      <AppointmentStatusBadge status={appointment.status} />
                      <div className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-secondary/50 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-foreground">
                        <Icon className="text-muted-foreground" name="calendar" size={13} />
                        <span>{formatDisplayDate(appointment.appointmentDate)}</span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          ·
                        </span>
                        <span className="text-muted-foreground">
                          {isOnline
                            ? formatDisplayTime(appointment.startTime)
                            : `${formatDisplayTime(appointment.startTime)}–${formatDisplayTime(appointment.endTime)}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tier 2: Footer strip — payment / video / chamber context on left, clean actions on right */}
                  <div className="flex flex-col gap-3 border-t border-border/70 bg-muted/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge tone={paymentTone(effectivePaymentStatus)}>
                        {hasFullPendingVerification ? "Awaiting verification" : paymentStatusLabel(effectivePaymentStatus)} · {formatMoney(amountDue, account?.currency ?? "BDT")}
                      </StatusBadge>
                      {canJoinMeeting && appointment.meetingUrl ? (
                        <a
                          className={cn(
                            buttonVariants({ variant: "default", size: "sm" }),
                            "h-8 bg-emerald-700 px-3 text-xs font-semibold !text-white hover:bg-emerald-800",
                          )}
                          href={appointment.meetingUrl}
                          rel="noopener noreferrer"
                          style={{ backgroundColor: "#047857", color: "#ffffff" }}
                          target="_blank"
                        >
                          <Video className="size-3.5 shrink-0" />
                          Join {platformLabel}
                        </a>
                      ) : null}
                      {canJoinBuiltInVideo ? (
                        <Link
                          className={cn(
                            buttonVariants({
                              variant: canJoinMeeting && appointment.meetingUrl ? "outline" : "default",
                              size: "sm",
                            }),
                            canJoinMeeting && appointment.meetingUrl
                              ? "h-8 px-3 text-xs font-semibold"
                              : "h-8 px-3 !text-xs !font-semibold !text-white hover:opacity-95",
                          )}
                          href={`/consultation/${appointment.id}`}
                          style={
                            canJoinMeeting && appointment.meetingUrl
                              ? undefined
                              : { backgroundColor: "#0C2E28", color: "#ffffff" }
                          }
                        >
                          <Video className="size-3.5 shrink-0" />
                          Join Video Call
                        </Link>
                      ) : null}
                      {!canJoinMeeting && isOnline && appointment.status === "PENDING" ? (
                        <span className="text-xs text-muted-foreground">
                          Awaiting doctor confirmation
                        </span>
                      ) : !canJoinMeeting && appointment.doctor.roomLabel ? (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Icon name="home" size={12} />
                          {appointment.doctor.roomLabel}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canPay && account ? (
                        <AppointmentPayModal
                          accountId={account.id}
                          activeGateways={gatewaysByDoctorId.get(appointment.doctorId) ?? []}
                          amountDue={amountDue}
                          appointmentCode={appointment.code}
                          currency={account.currency}
                          defaultBilling={defaultBilling}
                          doctorName={appointment.doctor.name}
                          manualAccounts={manualAccounts}
                          onlineIdentityReady={onlineIdentityReady}
                          onlineProviders={onlineProviders}
                          outstanding={outstanding}
                          pendingTotal={pendingTotal}
                          requestKeyPrefix={`${appointment.id}:${requestKeyNonce}`}
                          returnTo={activePath}
                        />
                      ) : hasFullPendingVerification ? null : null}
                      {account ? (
                        <DocumentModalTrigger
                          accountId={account.id}
                          fullPageHref={`/dashboard/payments/${account.id}/invoice`}
                          kind="invoice"
                          label="Invoice"
                          variant="secondary"
                        />
                      ) : null}
                      <Link
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-xs font-semibold")}
                        href={`/dashboard/healthcare/appointments/${appointment.id}`}
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            action={
              normalizedFilter !== "ALL" ? (
                <ButtonLink href={activePath}>Show all appointments</ButtonLink>
              ) : (
                <ButtonLink href="/appointment">Browse doctors</ButtonLink>
              )
            }
            description={
              normalizedFilter !== "ALL"
                ? `No ${normalizedFilter.toLowerCase()} appointments match this filter.`
                : "Book a doctor consultation to start your patient history."
            }
            icon="appointment"
            title="No appointments in this view"
          />
        )}
      </SectionCard>
      <span className="sr-only">Active path: {activePath}</span>
    </div>
  );
}
