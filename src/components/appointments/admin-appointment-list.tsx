import Link from "next/link";
import { AppointmentStatus, Prisma } from "@/generated/prisma/client";
import { AppointmentDirectoryFilters } from "@/components/appointments/appointment-directory-filters";
import { AppointmentFlash, AppointmentStatusBadge } from "@/components/appointments/appointment-ui";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { Icon } from "@/components/ui/icon";
import { ManagementModeTabs, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { appointmentAccessWhere, doctorAccessWhere } from "@/lib/appointments/access";
import { dateInputToUtc, formatDisplayDate, formatDisplayTime, todayInDhaka } from "@/lib/appointments/time";
import { hasPermission, type AuthSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

export type AppointmentListSearch = {
  status?: string;
  mode?: string;
  doctorId?: string;
  date?: string;
  q?: string;
  success?: string;
  error?: string;
};

const ACTIVE_QUEUE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_CONSULTATION,
];

const COMPLETABLE_STATUSES = new Set<AppointmentStatus>([
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.CHECKED_IN,
  AppointmentStatus.IN_CONSULTATION,
]);

export async function AdminAppointmentList({
  params,
  preset,
  session,
}: {
  params: AppointmentListSearch;
  preset?: "all" | "pending" | "today";
  session: AuthSession;
}) {
  const today = todayInDhaka();
  const statusValues = ["PENDING", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;
  const rawStatus = params.status?.trim().toUpperCase() ?? "";
  const showAllHistory = rawStatus === "ALL";
  const status = statusValues.includes(rawStatus as (typeof statusValues)[number])
    ? (rawStatus as (typeof statusValues)[number])
    : preset === "pending"
      ? AppointmentStatus.PENDING
      : undefined;
  const selectedDate = params.date || (preset === "today" ? today : "");
  const modeParam = params.mode?.trim().toUpperCase();
  const consultationMode =
    modeParam === "ONLINE" || modeParam === "OFFLINE" ? modeParam : undefined;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const filters: Prisma.AppointmentWhereInput = {};
  if (status) {
    filters.status = status;
  } else if (!showAllHistory) {
    // Active queue automatically excludes completed, cancelled, and no-show appointments once processed.
    filters.status = { in: ACTIVE_QUEUE_STATUSES };
  }
  if (consultationMode) filters.consultationMode = consultationMode;
  if (params.doctorId) filters.doctorId = params.doctorId;
  if (selectedDate) filters.appointmentDate = dateInputToUtc(selectedDate);
  if (q) {
    filters.OR = [
      { code: { contains: q, mode: "insensitive" } },
      { patientName: { contains: q, mode: "insensitive" } },
      { patientPhone: { contains: q } },
    ];
  }

  const canComplete = hasPermission(session.user, "healthcare.appointments.appointment.complete");
  const basePath =
    preset === "all"
      ? "/admin/healthcare/appointments/all"
      : preset === "today"
        ? "/admin/healthcare/appointments/schedule"
        : preset === "pending"
          ? "/admin/healthcare/appointments/pending"
          : "/admin/healthcare/appointments";
  const returnQuery = new URLSearchParams();
  if (rawStatus) returnQuery.set("status", rawStatus);
  if (consultationMode) returnQuery.set("mode", consultationMode);
  if (params.doctorId) returnQuery.set("doctorId", params.doctorId);
  if (params.date) returnQuery.set("date", params.date);
  if (q) returnQuery.set("q", q);
  const queueReturnTo = returnQuery.toString() ? `${basePath}?${returnQuery.toString()}` : basePath;

  const scopeWhere = appointmentAccessWhere(session.user);
  const where: Prisma.AppointmentWhereInput = { AND: [scopeWhere, filters] };
  const [appointments, doctors, todayCounts] = await Promise.all([
    db.appointment.findMany({ where, include: { doctor: true, department: true }, orderBy: [{ appointmentDate: "desc" }, { startTime: "asc" }], take: 300 }),
    db.doctorProfile.findMany({ where: { AND: [doctorAccessWhere(session.user, "healthcare.appointments.appointment.view"), { status: { not: "ARCHIVED" } }] }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.appointment.groupBy({ where: { AND: [scopeWhere, { appointmentDate: dateInputToUtc(today) }] }, by: ["status"], _count: { _all: true } }),
  ]);
  const count = (value: string) => todayCounts.find((item) => item.status === value)?._count._all ?? 0;
  const activeQueue = count("PENDING") + count("CONFIRMED") + count("CHECKED_IN") + count("IN_CONSULTATION");

  const queueHeading =
    status === "COMPLETED"
      ? "Completed appointments"
      : showAllHistory || status === "CANCELLED" || status === "NO_SHOW"
        ? "Appointment history"
        : "Active appointment queue";

  return (
    <div className="doctor-workspace-page">
      <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Appointments" }]} description="Manage active appointment requests, check-ins, and mark seen patients done to clear them from the active queue." eyebrow="Appointment operations" title="Appointment management" />
      <ManagementModeTabs addHref="/admin/healthcare/appointments/create" addLabel="Add appointment" baseHref="/admin/healthcare/appointments" dataLabel="Appointments" mode="data" />
      <AppointmentFlash error={params.error} success={params.success} />
      <ClinicalStatStrip
        ariaLabel="Appointment summary"
        items={[
          {
            label: "Today's queue",
            value: String(activeQueue),
            helper: `${count("PENDING")} pending`,
            icon: "appointment",
            tone: "health",
            href: "/admin/healthcare/appointments/schedule",
          },
          {
            label: "Confirmed",
            value: String(count("CONFIRMED")),
            helper: "Ready for visit",
            icon: "calendar",
            tone: "success",
            href: "/admin/healthcare/appointments?status=CONFIRMED",
          },
          {
            label: "Checked in",
            value: String(count("CHECKED_IN")),
            helper: "Patient arrived",
            icon: "users",
            tone: "warning",
            href: "/admin/healthcare/appointments?status=CHECKED_IN",
          },
          {
            label: "Completed",
            value: String(count("COMPLETED")),
            helper: "Finished today (click to view)",
            icon: "activity",
            tone: "info",
            href: "/admin/healthcare/appointments?status=COMPLETED",
          },
        ]}
      />
      <section className="filter-panel healthcare-filter-panel">
        <AppointmentDirectoryFilters
          doctors={doctors}
          initialDate={params.date ?? ""}
          initialDoctorId={params.doctorId ?? ""}
          initialMode={consultationMode ?? ""}
          initialQuery={q}
          initialStatus={showAllHistory ? "ALL" : (params.status ?? "")}
        />
      </section>
      <SectionCard description={`${appointments.length} appointment${appointments.length === 1 ? "" : "s"} in the current view.`} title={queueHeading}>
        <div className="data-table-wrap healthcare-desktop-table appointment-admin-table-wrap">
          <table className="data-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Doctor</th><th>Date & time</th><th>Queue serial</th><th>Status</th><th>Action</th></tr></thead><tbody>{appointments.map((appointment) => <tr key={appointment.id}><td><strong>{appointment.code}</strong><span>{appointment.consultationMode === "ONLINE" ? "Online Video" : "Offline Chamber"} · {appointment.serviceType}{appointment.consultationMode === "ONLINE" && appointment.meetingUrl ? " · Link ready" : ""}</span></td><td><strong>{appointment.patientName}</strong><span>{appointment.patientPhone}</span></td><td><strong>{appointment.doctor.name}</strong><span>{appointment.department.name}</span></td><td><strong>{formatDisplayDate(appointment.appointmentDate)}</strong><span>{formatDisplayTime(appointment.startTime)}–{formatDisplayTime(appointment.endTime)}</span></td><td>{appointment.serialNumber ? `#${appointment.serialNumber}` : "—"}</td><td><AppointmentStatusBadge status={appointment.status} /></td><td><div className="flex items-center gap-1.5 whitespace-nowrap">{canComplete && COMPLETABLE_STATUSES.has(appointment.status) ? <form action={`/api/admin/healthcare/appointments/${appointment.id}/status`} method="post"><input name="status" type="hidden" value="COMPLETED" /><input name="returnTo" type="hidden" value={queueReturnTo} /><button className="ui-button ui-button-primary whitespace-nowrap" type="submit"><Icon name="check" size={14} />Mark done</button></form> : null}<Link className="ui-button ui-button-secondary whitespace-nowrap" href={`/admin/healthcare/appointments/${appointment.id}`}>Open</Link></div></td></tr>)}</tbody></table>
          {appointments.length === 0 ? <div className="table-empty">No appointment matches the current filters.</div> : null}
        </div>

        <div className="healthcare-mobile-directory appointment-admin-mobile-directory">
          {appointments.map((appointment) => (
            <article className="healthcare-mobile-record" key={appointment.id}>
              <div className="healthcare-mobile-record-head">
                <div><strong>{appointment.code}</strong><span>{appointment.consultationMode === "ONLINE" ? "Online Video" : "Offline Chamber"} · {appointment.serviceType}</span></div>
                <AppointmentStatusBadge status={appointment.status} />
              </div>
              <dl className="healthcare-mobile-record-grid">
                <div><dt>Patient</dt><dd>{appointment.patientName}<small>{appointment.patientPhone}</small></dd></div>
                <div><dt>Doctor</dt><dd>{appointment.doctor.name}<small>{appointment.department.name}</small></dd></div>
                <div><dt>Date & time</dt><dd>{formatDisplayDate(appointment.appointmentDate)}<small>{formatDisplayTime(appointment.startTime)}–{formatDisplayTime(appointment.endTime)}</small></dd></div>
                <div><dt>Queue serial</dt><dd>{appointment.serialNumber ? `#${appointment.serialNumber}` : "—"}</dd></div>
              </dl>
              <div className="flex flex-wrap items-center gap-2">
                {canComplete && COMPLETABLE_STATUSES.has(appointment.status) ? (
                  <form action={`/api/admin/healthcare/appointments/${appointment.id}/status`} method="post">
                    <input name="status" type="hidden" value="COMPLETED" />
                    <input name="returnTo" type="hidden" value={queueReturnTo} />
                    <button className="ui-button ui-button-primary" type="submit">
                      <Icon name="check" size={14} />
                      Mark done
                    </button>
                  </form>
                ) : null}
                <Link className="ui-button ui-button-secondary healthcare-mobile-record-action" href={`/admin/healthcare/appointments/${appointment.id}`}>Open appointment</Link>
              </div>
            </article>
          ))}
          {appointments.length === 0 ? <div className="table-empty">No appointment matches the current filters.</div> : null}
        </div>
      </SectionCard>
    </div>
  );
}
