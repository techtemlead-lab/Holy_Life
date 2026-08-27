import Link from "next/link";
import { AppointmentStatus, Prisma } from "@/generated/prisma/client";
import { AppointmentDirectoryFilters } from "@/components/appointments/appointment-directory-filters";
import { AppointmentFlash, AppointmentStatusBadge } from "@/components/appointments/appointment-ui";
import { ManagementModeTabs, MetricCard, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { appointmentAccessWhere, doctorAccessWhere } from "@/lib/appointments/access";
import { dateInputToUtc, formatDisplayDate, formatDisplayTime, todayInDhaka } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import type { AuthSession } from "@/lib/auth/session";

export type AppointmentListSearch = {
  status?: string;
  doctorId?: string;
  date?: string;
  q?: string;
  success?: string;
  error?: string;
};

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
  const status = statusValues.includes(params.status as (typeof statusValues)[number])
    ? (params.status as (typeof statusValues)[number])
    : preset === "pending"
      ? AppointmentStatus.PENDING
      : undefined;
  const selectedDate = params.date || (preset === "today" ? today : "");
  const q = params.q?.trim().slice(0, 100) ?? "";
  const filters: Prisma.AppointmentWhereInput = {};
  if (status) filters.status = status;
  if (params.doctorId) filters.doctorId = params.doctorId;
  if (selectedDate) filters.appointmentDate = dateInputToUtc(selectedDate);
  if (q) {
    filters.OR = [
      { code: { contains: q, mode: "insensitive" } },
      { patientName: { contains: q, mode: "insensitive" } },
      { patientPhone: { contains: q } },
    ];
  }
  const scopeWhere = appointmentAccessWhere(session.user);
  const where: Prisma.AppointmentWhereInput = { AND: [scopeWhere, filters] };
  const [appointments, doctors, todayCounts] = await Promise.all([
    db.appointment.findMany({ where, include: { doctor: true, department: true }, orderBy: [{ appointmentDate: "desc" }, { startTime: "asc" }], take: 300 }),
    db.doctorProfile.findMany({ where: { AND: [doctorAccessWhere(session.user, "healthcare.appointments.appointment.view"), { status: { not: "ARCHIVED" } }] }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.appointment.groupBy({ where: { AND: [scopeWhere, { appointmentDate: dateInputToUtc(today) }] }, by: ["status"], _count: { _all: true } }),
  ]);
  const count = (value: string) => todayCounts.find((item) => item.status === value)?._count._all ?? 0;
  const activeQueue = count("PENDING") + count("CONFIRMED") + count("CHECKED_IN") + count("IN_CONSULTATION");

  return (
    <>
      <PageHeader breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Healthcare" }, { label: "Appointments" }]} description="Manage live appointment requests, confirmation, check-in, consultation flow, completion, cancellation, and rescheduling." eyebrow="Appointment operations" title="Appointment management" />
      <ManagementModeTabs addHref="/admin/healthcare/appointments/create" addLabel="Add appointment" baseHref="/admin/healthcare/appointments" dataLabel="Appointments" mode="data" />
      <AppointmentFlash error={params.error} success={params.success} />
      <section className="metric-grid metric-grid-four"><MetricCard helper={`${count("PENDING")} pending`} icon="appointment" label="Today's queue" tone="health" value={String(activeQueue)} /><MetricCard helper="Ready for reception" icon="calendar" label="Confirmed" tone="success" value={String(count("CONFIRMED"))} /><MetricCard helper="Patient arrived" icon="users" label="Checked in" tone="warning" value={String(count("CHECKED_IN"))} /><MetricCard helper="Finished today" icon="activity" label="Completed" value={String(count("COMPLETED"))} /></section>
      <section className="filter-panel healthcare-filter-panel">
        <AppointmentDirectoryFilters
          doctors={doctors}
          initialDate={params.date ?? ""}
          initialDoctorId={params.doctorId ?? ""}
          initialQuery={q}
          initialStatus={params.status ?? ""}
        />
      </section>
      <SectionCard description={`${appointments.length} appointment${appointments.length === 1 ? "" : "s"} in the current result.`} title="Appointment queue">
        <div className="data-table-wrap healthcare-desktop-table appointment-admin-table-wrap">
          <table className="data-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Doctor</th><th>Date & time</th><th>Queue serial</th><th>Status</th><th /></tr></thead><tbody>{appointments.map((appointment) => <tr key={appointment.id}><td><strong>{appointment.code}</strong><span>{appointment.serviceType} · {appointment.source}</span></td><td><strong>{appointment.patientName}</strong><span>{appointment.patientPhone}</span></td><td><strong>{appointment.doctor.name}</strong><span>{appointment.department.name}</span></td><td><strong>{formatDisplayDate(appointment.appointmentDate)}</strong><span>{formatDisplayTime(appointment.startTime)}–{formatDisplayTime(appointment.endTime)}</span></td><td>{appointment.serialNumber ? `#${appointment.serialNumber}` : "—"}</td><td><AppointmentStatusBadge status={appointment.status} /></td><td><Link className="table-action-link" href={`/admin/healthcare/appointments/${appointment.id}`}>Open</Link></td></tr>)}</tbody></table>
          {appointments.length === 0 ? <div className="table-empty">No appointment matches the current filters.</div> : null}
        </div>

        <div className="healthcare-mobile-directory appointment-admin-mobile-directory">
          {appointments.map((appointment) => (
            <article className="healthcare-mobile-record" key={appointment.id}>
              <div className="healthcare-mobile-record-head">
                <div><strong>{appointment.code}</strong><span>{appointment.serviceType} · {appointment.source}</span></div>
                <AppointmentStatusBadge status={appointment.status} />
              </div>
              <dl className="healthcare-mobile-record-grid">
                <div><dt>Patient</dt><dd>{appointment.patientName}<small>{appointment.patientPhone}</small></dd></div>
                <div><dt>Doctor</dt><dd>{appointment.doctor.name}<small>{appointment.department.name}</small></dd></div>
                <div><dt>Date & time</dt><dd>{formatDisplayDate(appointment.appointmentDate)}<small>{formatDisplayTime(appointment.startTime)}–{formatDisplayTime(appointment.endTime)}</small></dd></div>
                <div><dt>Queue serial</dt><dd>{appointment.serialNumber ? `#${appointment.serialNumber}` : "—"}</dd></div>
              </dl>
              <Link className="ui-button ui-button-secondary healthcare-mobile-record-action" href={`/admin/healthcare/appointments/${appointment.id}`}>Open appointment</Link>
            </article>
          ))}
          {appointments.length === 0 ? <div className="table-empty">No appointment matches the current filters.</div> : null}
        </div>
      </SectionCard>
    </>
  );
}
