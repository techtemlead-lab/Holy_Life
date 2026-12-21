import Link from "next/link";
import type { AppointmentStatus } from "@/generated/prisma/client";
import { AppointmentStatusBadge } from "@/components/appointments/appointment-ui";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { ButtonLink, SectionCard } from "@/components/ui/panel-ui";
import { cn } from "@/lib/utils";

export type ClinicalStatTone = "health" | "success" | "warning" | "info" | "neutral";

export type ClinicalStatItem = {
  label: string;
  value: string;
  helper?: string;
  icon: IconName;
  tone?: ClinicalStatTone;
  href?: string;
};

const clinicalToneStyles: Record<ClinicalStatTone, string> = {
  health: "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  success: "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  warning: "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300",
  info: "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300",
  neutral: "border-border bg-secondary text-foreground",
};

export function ClinicalStatStrip({
  items,
  ariaLabel = "Clinical summary",
}: {
  items: ClinicalStatItem[];
  ariaLabel?: string;
}) {
  if (items.length === 0) return null;

  const colsClass =
    items.length === 1
      ? "grid-cols-1"
      : items.length === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : items.length === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section
      aria-label={ariaLabel}
      className={cn("clinical-stat-strip grid gap-3", colsClass)}
    >
      {items.map((item) => {
        const tone = item.tone ?? "neutral";
        const body = (
          <Card
            className={cn(
              "flex min-w-0 items-center gap-3.5 p-4 transition-all duration-150",
              item.href && "hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-sm dark:hover:border-zinc-600",
            )}
          >
            <span
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                clinicalToneStyles[tone],
              )}
              aria-hidden="true"
            >
              <Icon name={item.icon} size={18} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <span className="block truncate text-xs font-medium text-muted-foreground">{item.label}</span>
              <strong className="block text-xl font-bold tracking-tight text-foreground tabular-nums">
                {item.value}
              </strong>
              {item.helper ? (
                <small className="block truncate text-[11px] text-muted-foreground">{item.helper}</small>
              ) : null}
            </div>
          </Card>
        );

        return item.href ? (
          <Link className="block focus:outline-none" href={item.href} key={`${item.label}-${item.href}`}>
            {body}
          </Link>
        ) : (
          <div key={item.label}>{body}</div>
        );
      })}
    </section>
  );
}

export type DoctorQuickLink = {
  label: string;
  helper: string;
  href: string;
  icon: IconName;
  tone: ClinicalStatTone;
};

export function DoctorHeroBanner({
  doctorName,
  todayLabel,
  todayQueueCount,
  pendingCount,
  activePatientsCount,
  signedPrescriptionsCount,
  draftPrescriptionsCount,
  quickLinks,
}: {
  doctorName: string;
  todayLabel: string;
  todayQueueCount: number;
  pendingCount: number;
  activePatientsCount: number;
  signedPrescriptionsCount: number;
  draftPrescriptionsCount: number;
  quickLinks: DoctorQuickLink[];
}) {
  return (
    <Card
      aria-label="Doctor clinical summary"
      className="doctor-hero-banner grid gap-5 border-border bg-card p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-1.5" variant="outline">
              <Icon name="calendar" size={13} />
              {todayLabel}
            </Badge>
            <Badge className="gap-1.5" variant="success">
              <Icon name="activity" size={13} />
              {todayQueueCount} scheduled today · {pendingCount} pending
            </Badge>
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Welcome back, {doctorName}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Assigned queue, clinical encounters, signed prescriptions, and authored drafts in one workspace.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5" aria-label="Clinical totals">
          {[
            { label: "Assigned patients", value: activePatientsCount },
            { label: "Signed Rx", value: signedPrescriptionsCount },
            { label: "Draft Rx", value: draftPrescriptionsCount },
          ].map((stat) => (
            <div
              className="rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 text-left"
              key={stat.label}
            >
              <span className="block text-[11px] font-medium text-muted-foreground">{stat.label}</span>
              <strong className="mt-0.5 block text-lg font-bold tracking-tight text-foreground tabular-nums">
                {stat.value}
              </strong>
            </div>
          ))}
        </div>
      </div>

      {quickLinks.length > 0 ? (
        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          role="navigation"
          aria-label="Doctor quick actions"
        >
          {quickLinks.map((tile) => (
            <Link className="group block focus:outline-none" href={tile.href} key={tile.href}>
              <Card className="flex items-center gap-3 p-3.5 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-zinc-400 group-hover:shadow-sm dark:group-hover:border-zinc-600">
                <span
                  className={cn(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                    clinicalToneStyles[tile.tone],
                  )}
                  aria-hidden="true"
                >
                  <Icon name={tile.icon} size={17} />
                </span>
                <span className="min-w-0">
                  <strong className="block truncate text-sm font-semibold text-foreground">{tile.label}</strong>
                  <small className="block truncate text-xs text-muted-foreground">{tile.helper}</small>
                </span>
              </Card>
            </Link>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

export type DoctorQueueItem = {
  id: string;
  code: string;
  patientName: string;
  patientPhone: string;
  serviceType: string;
  dateLabel: string;
  timeLabel: string;
  serialNumber: number | null;
  status: AppointmentStatus;
  isToday: boolean;
};

export function DoctorTodayQueueCard({ appointments }: { appointments: DoctorQueueItem[] }) {
  return (
    <SectionCard
      action={
        <ButtonLink href="/admin/healthcare/appointments/schedule" variant="secondary">
          Today&apos;s schedule
        </ButtonLink>
      }
      className="doctor-today-queue-card"
      description="Live upcoming consultations assigned to your doctor profile."
      title="Upcoming consultation queue"
    >
      {appointments.length > 0 ? (
        <div className="grid gap-3">
          {appointments.map((item) => (
            <Card
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              key={item.id}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-4">
                <div className="min-w-28 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs">
                  <strong className="block font-semibold text-foreground">
                    {item.isToday ? "Today" : item.dateLabel}
                  </strong>
                  <span className="block text-muted-foreground">{item.timeLabel}</span>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-semibold text-foreground">{item.patientName}</strong>
                    {item.serialNumber ? (
                      <Badge variant="secondary">Serial #{item.serialNumber}</Badge>
                    ) : null}
                  </div>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.code} · {item.serviceType} · {item.patientPhone}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <AppointmentStatusBadge status={item.status} />
                <Link
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ui-button ui-button-secondary")}
                  href={`/admin/healthcare/appointments/${item.id}`}
                >
                  Open consultation
                </Link>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3 py-2">
          <p className="text-sm text-muted-foreground">No pending or scheduled consultations in your upcoming queue.</p>
          <ButtonLink href="/admin/healthcare/appointments/all" variant="secondary">
            View all appointments
          </ButtonLink>
        </div>
      )}
    </SectionCard>
  );
}
