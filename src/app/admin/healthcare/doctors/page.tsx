import Link from "next/link";
import { ArrowUpRight, Calendar, CheckCircle2, UserX } from "lucide-react";
import { AppointmentFlash, DoctorAvatar } from "@/components/appointments/appointment-ui";
import { DoctorDirectoryFilters } from "@/components/appointments/doctor-directory-filters";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { doctorAccessWhere } from "@/lib/appointments/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminDoctorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    departmentId?: string;
    schedule?: string;
    success?: string;
    error?: string;
  }>;
}) {
  const session = await requirePermission("healthcare.doctors.doctor.view", "/admin/healthcare/doctors");
  const params = await searchParams;
  const status =
    params.status === "ACTIVE" || params.status === "INACTIVE" || params.status === "ARCHIVED"
      ? params.status
      : undefined;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const departmentId = params.departmentId ?? "";
  const schedule = ["WITH", "WITHOUT"].includes(params.schedule ?? "") ? (params.schedule ?? "") : "";

  const [doctors, counts, departments] = await Promise.all([
    db.doctorProfile.findMany({
      where: {
        AND: [
          doctorAccessWhere(session.user),
          {
            ...(status ? { status } : {}),
            ...(departmentId ? { departmentId } : {}),
            ...(schedule === "WITH"
              ? { schedules: { some: {} } }
              : schedule === "WITHOUT"
                ? { schedules: { none: {} } }
                : {}),
            ...(q
              ? {
                  OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { code: { contains: q, mode: "insensitive" } },
                    { specialization: { contains: q, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
        ],
      },
      include: {
        department: true,
        user: { select: { email: true, status: true } },
        _count: { select: { appointments: true, schedules: true } },
      },
      orderBy: [{ status: "asc" }, { displayOrder: "asc" }, { name: "asc" }],
      take: 200,
    }),
    db.doctorProfile.groupBy({
      where: doctorAccessWhere(session.user),
      by: ["status"],
      _count: { _all: true },
    }),
    db.medicalDepartment.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      take: 200,
    }),
  ]);

  const countFor = (value: string) => counts.find((item) => item.status === value)?._count._all ?? 0;
  const canCreateDoctor = hasPermission(session.user, "healthcare.doctors.doctor.create");

  return (
    <div className="w-full space-y-5 pb-10">
      <PageHeader
        actions={
          canCreateDoctor ? (
            <ButtonLink href="/admin/healthcare/doctors/create" icon="doctor">
              Add doctor
            </ButtonLink>
          ) : undefined
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Healthcare" },
          { label: "Doctors" },
        ]}
        description="Manage public doctor profiles, fees, login access, status, and linked weekly schedules."
        eyebrow="Healthcare team"
        title="Doctor management"
      />

      <AppointmentFlash error={params.error} success={params.success} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          helper="Available publicly"
          icon="doctor"
          label="Active doctors"
          tone="health"
          value={String(countFor("ACTIVE"))}
        />
        <MetricCard
          helper="Hidden temporarily"
          icon="activity"
          label="Inactive"
          tone="warning"
          value={String(countFor("INACTIVE"))}
        />
        <MetricCard
          helper="History preserved"
          icon="file"
          label="Archived"
          value={String(countFor("ARCHIVED"))}
        />
        <MetricCard
          helper="Current result"
          icon="search"
          label="Listed"
          value={String(doctors.length)}
        />
      </section>

      <Card className="rounded-2xl border-border/80 bg-card p-4 shadow-2xs">
        <DoctorDirectoryFilters
          departments={departments}
          initialDepartmentId={departmentId}
          initialQuery={q}
          initialSchedule={schedule}
          initialStatus={status}
        />
      </Card>

      <SectionCard
        description="Every profile connects department, public visibility, login access, weekly schedule, and appointments."
        title="Doctor directory"
      >
        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-xl border border-border/75 lg:block">
          <Table>
            <TableHeader className="bg-slate-50/90 dark:bg-slate-900/60">
              <TableRow className="border-border/80 hover:bg-transparent">
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Doctor
                </TableHead>
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Department
                </TableHead>
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Login access
                </TableHead>
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Fee
                </TableHead>
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Schedule
                </TableHead>
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Visits
                </TableHead>
                <TableHead className="py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.map((doctor) => (
                <TableRow
                  className="border-border/70 transition-colors hover:bg-slate-50/75 dark:hover:bg-slate-900/35"
                  key={doctor.id}
                >
                  <TableCell className="py-3.5">
                    <div className="flex items-center gap-3">
                      <DoctorAvatar imageUrl={doctor.imageUrl} name={doctor.name} size="small" />
                      <div className="min-w-0">
                        <Link
                          className="block truncate text-sm font-semibold text-foreground transition hover:text-emerald-700"
                          href={`/admin/healthcare/doctors/${doctor.id}`}
                        >
                          {doctor.name}
                        </Link>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          <code className="font-mono">{doctor.code}</code> · {doctor.specialization}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-3.5 text-sm text-foreground">
                    {doctor.department.name}
                  </TableCell>
                  <TableCell className="py-3.5">
                    {doctor.user ? (
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <CheckCircle2 className="size-3" />
                          Linked
                        </span>
                        {doctor.user.email ? (
                          <span className="block max-w-[170px] truncate font-mono text-[10px] text-muted-foreground">
                            {doctor.user.email}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                        <UserX className="size-3" />
                        No login
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="py-3.5 text-sm font-semibold tabular-nums text-foreground">
                    ৳{Number(doctor.consultationFee).toLocaleString("en-BD")}
                  </TableCell>
                  <TableCell className="py-3.5">
                    <Badge
                      className="gap-1 border-border/80 bg-secondary/40 text-[11px] font-medium text-foreground"
                      variant="outline"
                    >
                      <Calendar className="size-3 text-emerald-700 dark:text-emerald-400" />
                      {doctor._count.schedules} window{doctor._count.schedules === 1 ? "" : "s"}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-3.5 text-sm font-medium tabular-nums text-muted-foreground">
                    {doctor._count.appointments}
                  </TableCell>
                  <TableCell className="py-3.5">
                    <StatusBadge
                      tone={
                        doctor.status === "ACTIVE"
                          ? "success"
                          : doctor.status === "INACTIVE"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {doctor.status}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="py-3.5 text-right">
                    <Link
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:bg-secondary"
                      href={`/admin/healthcare/doctors/${doctor.id}`}
                    >
                      Manage
                      <ArrowUpRight className="size-3" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {doctors.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No doctor profile matches the current filters.
            </div>
          ) : null}
        </div>

        {/* Mobile Stacked Cards */}
        <div className="doctor-admin-mobile-directory grid grid-cols-1 gap-3 lg:hidden">
          {doctors.map((doctor) => (
            <Card className="space-y-3 rounded-2xl border-border/80 p-4 shadow-2xs" key={doctor.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <DoctorAvatar imageUrl={doctor.imageUrl} name={doctor.name} size="small" />
                  <div className="min-w-0">
                    <strong className="block truncate text-sm font-bold text-foreground">
                      {doctor.name}
                    </strong>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {doctor.code} · {doctor.specialization}
                    </span>
                  </div>
                </div>
                <StatusBadge
                  tone={
                    doctor.status === "ACTIVE"
                      ? "success"
                      : doctor.status === "INACTIVE"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {doctor.status}
                </StatusBadge>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/70 pt-3 text-xs">
                <div>
                  <dt className="text-[10.5px] text-muted-foreground">Department</dt>
                  <dd className="font-medium text-foreground">{doctor.department.name}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] text-muted-foreground">Consultation fee</dt>
                  <dd className="font-semibold tabular-nums text-foreground">
                    ৳{Number(doctor.consultationFee).toLocaleString("en-BD")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] text-muted-foreground">Schedule</dt>
                  <dd className="font-medium text-foreground">
                    {doctor._count.schedules} window{doctor._count.schedules === 1 ? "" : "s"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] text-muted-foreground">Login access</dt>
                  <dd className="font-medium text-foreground">
                    {doctor.user ? "Linked" : "No login"}
                  </dd>
                </div>
              </dl>

              <Link
                className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-border bg-background text-xs font-semibold text-foreground transition hover:bg-secondary"
                href={`/admin/healthcare/doctors/${doctor.id}`}
              >
                Manage doctor
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Card>
          ))}
          {doctors.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No doctor profile matches the current filters.
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
