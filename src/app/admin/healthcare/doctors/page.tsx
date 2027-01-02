import Link from "next/link";
import { ArrowUpDown, Calendar, CheckCircle2, ChevronLeft, ChevronRight, Star, UserX } from "lucide-react";
import { AppointmentFlash, DoctorAvatar } from "@/components/appointments/appointment-ui";
import {
  DoctorIndexControl,
  DoctorRowActions,
} from "@/components/appointments/doctor-directory-actions";
import { DoctorDirectoryFilters } from "@/components/appointments/doctor-directory-filters";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  MetricCard,
  PageHeader,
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
import type { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { doctorAccessWhere } from "@/lib/appointments/access";
import {
  buildPageWindow,
  computePaginationMeta,
  parsePageNumber,
} from "@/lib/commerce/pagination";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type DoctorSortKey = "index" | "name" | "fee_asc" | "fee_desc" | "visits";

function resolveSortKey(raw?: string): DoctorSortKey {
  if (raw === "name" || raw === "fee_asc" || raw === "fee_desc" || raw === "visits") {
    return raw;
  }
  return "index";
}

function resolvePageSize(raw?: string): 10 | 20 | 50 {
  if (raw === "20") return 20;
  if (raw === "50") return 50;
  return 10;
}

function buildDoctorOrderBy(sort: DoctorSortKey): Prisma.DoctorProfileOrderByWithRelationInput[] {
  switch (sort) {
    case "name":
      return [{ name: "asc" }];
    case "fee_asc":
      return [{ consultationFee: "asc" }, { displayOrder: "asc" }];
    case "fee_desc":
      return [{ consultationFee: "desc" }, { displayOrder: "asc" }];
    case "visits":
      return [{ appointments: { _count: "desc" } }, { displayOrder: "asc" }];
    case "index":
    default:
      return [{ displayOrder: "asc" }, { isFeatured: "desc" }, { name: "asc" }];
  }
}

export default async function AdminDoctorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    departmentId?: string;
    schedule?: string;
    sort?: string;
    page?: string;
    pageSize?: string;
    success?: string;
    error?: string;
  }>;
}) {
  const session = await requirePermission(
    "healthcare.doctors.doctor.view",
    "/admin/healthcare/doctors",
  );
  const params = await searchParams;
  const status =
    params.status === "ACTIVE" || params.status === "INACTIVE" || params.status === "ARCHIVED"
      ? params.status
      : undefined;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const departmentId = params.departmentId ?? "";
  const schedule = ["WITH", "WITHOUT"].includes(params.schedule ?? "")
    ? (params.schedule ?? "")
    : "";
  const sort = resolveSortKey(params.sort);
  const pageSize = resolvePageSize(params.pageSize);
  const requestedPage = parsePageNumber(params.page);

  const where: Prisma.DoctorProfileWhereInput = {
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
  };

  const [totalItems, counts, departments] = await Promise.all([
    db.doctorProfile.count({ where }),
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

  const pagination = computePaginationMeta({
    totalItems,
    page: requestedPage,
    pageSize,
  });

  const doctors = await db.doctorProfile.findMany({
    where,
    include: {
      department: true,
      user: { select: { email: true, status: true } },
      _count: {
        select: {
          appointments: true,
          schedules: true,
          clinicalEncounters: true,
          prescriptions: true,
          payouts: true,
        },
      },
    },
    orderBy: buildDoctorOrderBy(sort),
    skip: pagination.skip,
    take: pagination.pageSize,
  });

  const pageWindow = buildPageWindow(pagination.page, pagination.totalPages);
  const countFor = (value: string) =>
    counts.find((item) => item.status === value)?._count._all ?? 0;

  const canCreateDoctor = hasPermission(session.user, "healthcare.doctors.doctor.create");
  const canEditDoctor = hasPermission(session.user, "healthcare.doctors.doctor.edit");
  const canDeleteDoctor =
    hasPermission(session.user, "healthcare.doctors.doctor.archive") || session.user.isSuperAdmin;

  const buildPageHref = (targetPage: number) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (status) query.set("status", status);
    if (departmentId) query.set("departmentId", departmentId);
    if (schedule) query.set("schedule", schedule);
    if (sort !== "index") query.set("sort", sort);
    if (pageSize !== 10) query.set("pageSize", String(pageSize));
    if (targetPage > 1) query.set("page", String(targetPage));
    const suffix = query.toString();
    return suffix ? `/admin/healthcare/doctors?${suffix}` : "/admin/healthcare/doctors";
  };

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
        description="Manage doctor profiles, display order on the Appointment page, availability status, and linked schedules."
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
          helper="Matching filters"
          icon="search"
          label="Matching"
          value={String(pagination.totalItems)}
        />
      </section>

      <Card className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-8px_rgb(15_23_42/6%)]">
        {/* Single-line Doctor Directory heading + search + filters + sort + page size */}
        <div className="border-b border-border/75 bg-card px-5 py-4">
          <DoctorDirectoryFilters
            departments={departments}
            initialDepartmentId={departmentId}
            initialPageSize={pageSize}
            initialQuery={q}
            initialSchedule={schedule}
            initialSort={sort}
            initialStatus={status}
            totalCount={pagination.totalItems}
          />
        </div>

        {/* Helpful indexing hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-slate-50/70 px-5 py-2 text-[12.5px] text-muted-foreground dark:bg-slate-900/40">
          <span className="inline-flex items-center gap-1.5">
            <ArrowUpDown className="size-3.5 text-emerald-700 dark:text-emerald-400" />
            Lower <strong className="font-semibold text-foreground">Index</strong> (0, 1, 2…)
            appears first on the public{" "}
            <Link
              className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              href="/appointment"
              target="_blank"
            >
              Appointment
            </Link>{" "}
            &amp; Doctors pages.
          </span>
          <span className="font-mono text-[12px] tabular-nums">
            Showing {pagination.startItem}–{pagination.endItem} of {pagination.totalItems}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <Table>
            <TableHeader className="bg-slate-50/90 dark:bg-slate-900/60">
              <TableRow className="border-border/80 hover:bg-transparent">
                <TableHead className="w-[110px] py-3 pl-5 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Index
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Doctor
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Department
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Login access
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Fee
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Schedule
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Visits
                </TableHead>
                <TableHead className="py-3 text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="py-3 pr-5 text-right text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.map((doctor) => {
                const linkedRecordsCount =
                  doctor._count.appointments +
                  doctor._count.clinicalEncounters +
                  doctor._count.prescriptions +
                  doctor._count.payouts;
                return (
                  <TableRow
                    className="border-border/70 transition-colors hover:bg-slate-50/75 dark:hover:bg-slate-900/35"
                    key={doctor.id}
                  >
                    <TableCell className="py-3.5 pl-5">
                      <DoctorIndexControl
                        canEdit={canEditDoctor}
                        doctorId={doctor.id}
                        doctorName={doctor.name}
                        initialOrder={doctor.displayOrder}
                      />
                    </TableCell>
                    <TableCell className="py-3.5">
                      <div className="flex items-center gap-3">
                        <DoctorAvatar imageUrl={doctor.imageUrl} name={doctor.name} size="small" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Link
                              className="block truncate text-[14px] font-semibold text-foreground transition hover:text-emerald-700"
                              href={`/admin/healthcare/doctors/${doctor.id}`}
                            >
                              {doctor.name}
                            </Link>
                            {doctor.isFeatured ? (
                              <span
                                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                title="Featured doctor"
                              >
                                <Star className="size-2.5 fill-current" />
                                Featured
                              </span>
                            ) : null}
                          </div>
                          <span className="block truncate text-[12px] text-muted-foreground">
                            <code className="font-mono text-[11.5px]">{doctor.code}</code> ·{" "}
                            {doctor.specialization}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3.5 text-[13.5px] text-foreground">
                      {doctor.department.name}
                    </TableCell>
                    <TableCell className="py-3.5">
                      {doctor.user ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" />
                            Linked
                          </span>
                          {doctor.user.email ? (
                            <span className="block max-w-[165px] truncate font-mono text-[11px] text-muted-foreground">
                              {doctor.user.email}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          <UserX className="size-3" />
                          No login
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="py-3.5 text-[14px] font-semibold tabular-nums text-foreground">
                      ৳{Number(doctor.consultationFee).toLocaleString("en-BD")}
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Link
                        className="inline-flex transition hover:opacity-85"
                        href={`/admin/healthcare/schedules?doctorId=${doctor.id}`}
                        title="Manage weekly schedules"
                      >
                        <Badge
                          className="gap-1 border-border/80 bg-secondary/40 text-[11.5px] font-medium text-foreground"
                          variant="outline"
                        >
                          <Calendar className="size-3 text-emerald-700 dark:text-emerald-400" />
                          {doctor._count.schedules} window{doctor._count.schedules === 1 ? "" : "s"}
                        </Badge>
                      </Link>
                    </TableCell>
                    <TableCell className="py-3.5 text-[13.5px] font-medium tabular-nums text-muted-foreground">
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
                    <TableCell className="py-3.5 pr-5 text-right">
                      <DoctorRowActions
                        canDelete={canDeleteDoctor}
                        canEdit={canEditDoctor}
                        doctor={{
                          id: doctor.id,
                          name: doctor.name,
                          code: doctor.code,
                          status: doctor.status,
                          linkedRecordsCount,
                          counts: {
                            appointments: doctor._count.appointments,
                            clinicalEncounters: doctor._count.clinicalEncounters,
                            prescriptions: doctor._count.prescriptions,
                            payouts: doctor._count.payouts,
                          },
                        }}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {doctors.length === 0 ? (
            <div className="p-12 text-center text-[14px] text-muted-foreground">
              No doctor profile matches the current filters.
            </div>
          ) : null}
        </div>

        {/* Mobile Stacked Cards */}
        <div className="doctor-admin-mobile-directory grid grid-cols-1 gap-3 p-4 lg:hidden">
          {doctors.map((doctor) => {
            const linkedRecordsCount =
              doctor._count.appointments +
              doctor._count.clinicalEncounters +
              doctor._count.prescriptions +
              doctor._count.payouts;
            return (
              <Card
                className="space-y-3 rounded-2xl border-border/80 p-4 shadow-2xs"
                key={doctor.id}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <DoctorAvatar imageUrl={doctor.imageUrl} name={doctor.name} size="small" />
                    <div className="min-w-0">
                      <strong className="block truncate text-[14.5px] font-bold text-foreground">
                        {doctor.name}
                      </strong>
                      <span className="block truncate text-[12px] text-muted-foreground">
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

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-border/70 pt-3 text-[12.5px]">
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Department</dt>
                    <dd className="font-medium text-foreground">{doctor.department.name}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Consultation fee</dt>
                    <dd className="font-semibold tabular-nums text-foreground">
                      ৳{Number(doctor.consultationFee).toLocaleString("en-BD")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Schedule</dt>
                    <dd className="font-medium text-foreground">
                      {doctor._count.schedules} window{doctor._count.schedules === 1 ? "" : "s"}
                    </dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-[11px] text-muted-foreground">Display index</dt>
                    <dd>
                      <DoctorIndexControl
                        canEdit={canEditDoctor}
                        doctorId={doctor.id}
                        doctorName={doctor.name}
                        initialOrder={doctor.displayOrder}
                      />
                    </dd>
                  </div>
                </dl>

                <DoctorRowActions
                  canDelete={canDeleteDoctor}
                  canEdit={canEditDoctor}
                  compact
                  doctor={{
                    id: doctor.id,
                    name: doctor.name,
                    code: doctor.code,
                    status: doctor.status,
                    linkedRecordsCount,
                    counts: {
                      appointments: doctor._count.appointments,
                      clinicalEncounters: doctor._count.clinicalEncounters,
                      prescriptions: doctor._count.prescriptions,
                      payouts: doctor._count.payouts,
                    },
                  }}
                />
              </Card>
            );
          })}
          {doctors.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-muted-foreground">
              No doctor profile matches the current filters.
            </div>
          ) : null}
        </div>

        {/* Pagination Footer */}
        <nav
          aria-label="Doctors pagination"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border/75 bg-slate-50/50 px-5 py-3.5 text-[13px] text-muted-foreground dark:bg-slate-900/30"
        >
          <span>
            Showing{" "}
            <strong className="font-semibold text-foreground">
              {pagination.startItem}–{pagination.endItem}
            </strong>{" "}
            of <strong className="font-semibold text-foreground">{pagination.totalItems}</strong>{" "}
            doctor{pagination.totalItems === 1 ? "" : "s"} · Page{" "}
            <strong className="font-semibold text-foreground">{pagination.page}</strong> of{" "}
            <strong className="font-semibold text-foreground">{pagination.totalPages}</strong>
          </span>

          {pagination.totalPages > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {pagination.hasPreviousPage ? (
                <Link
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-foreground transition hover:bg-secondary"
                  href={buildPageHref(pagination.page - 1)}
                >
                  <ChevronLeft className="size-3.5" />
                  Previous
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-border/50 bg-card/50 px-3 text-[12.5px] font-semibold text-muted-foreground/60">
                  <ChevronLeft className="size-3.5" />
                  Previous
                </span>
              )}

              {pageWindow.map((entry, idx) =>
                entry === "ellipsis" ? (
                  <span
                    className="inline-flex h-8 min-w-6 items-center justify-center font-mono text-[12.5px] text-muted-foreground"
                    key={`ellipsis-${idx}`}
                  >
                    …
                  </span>
                ) : entry === pagination.page ? (
                  <span
                    aria-current="page"
                    className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-[#0C2E28] px-2.5 font-mono text-[12.5px] font-semibold text-white dark:bg-emerald-600"
                    key={entry}
                  >
                    {entry}
                  </span>
                ) : (
                  <Link
                    className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-border bg-card px-2.5 font-mono text-[12.5px] font-semibold text-foreground transition hover:bg-secondary"
                    href={buildPageHref(entry)}
                    key={entry}
                  >
                    {entry}
                  </Link>
                ),
              )}

              {pagination.hasNextPage ? (
                <Link
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-foreground transition hover:bg-secondary"
                  href={buildPageHref(pagination.page + 1)}
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-border/50 bg-card/50 px-3 text-[12.5px] font-semibold text-muted-foreground/60">
                  Next
                  <ChevronRight className="size-3.5" />
                </span>
              )}
            </div>
          ) : null}
        </nav>
      </Card>
    </div>
  );
}
