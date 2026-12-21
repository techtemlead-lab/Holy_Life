"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileDown,
  FilePlus2,
  FileText,
  GitCompare,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import { PatientAvatar } from "@/components/clinical/patient-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type PrescriptionWorkspaceItem = {
  id: string;
  code: string;
  version: number;
  status: "DRAFT" | "SIGNED" | "VOIDED";
  diagnosis: string | null;
  followUpLabel: string | null;
  visitDateLabel: string;
  appointmentCode: string;
  doctorId: string;
  doctorName: string;
  medicineCount: number;
  medicinePreviews: string[];
  canSignRow: boolean;
  patient: {
    id: string;
    name: string;
    patientCode: string;
    phone: string;
    photoUrl: string | null;
    portalLinked: boolean;
  };
};

export type PrescriptionsWorkspaceProps = {
  filters: {
    q: string;
    status: string;
    doctorId: string;
  };
  doctors: Array<{ id: string; name: string }>;
  stats: {
    total: number;
    signed: number;
    drafts: number;
    listed: number;
  };
  canManageLibrary: boolean;
  canCreatePrescription: boolean;
  flash?: { success?: string; error?: string };
  prescriptions: PrescriptionWorkspaceItem[];
};

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "SIGNED", label: "Published / Signed" },
  { value: "DRAFT", label: "Drafts" },
  { value: "VOIDED", label: "Voided" },
] as const;

export function PrescriptionsWorkspace({
  filters,
  doctors,
  stats,
  canManageLibrary,
  canCreatePrescription,
  flash,
  prescriptions,
}: PrescriptionsWorkspaceProps) {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(filters.q);
  const debounceRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const navigateWith = (patch: Partial<PrescriptionsWorkspaceProps["filters"]>) => {
    const next = {
      q: patch.q !== undefined ? patch.q : searchValue,
      status: patch.status !== undefined ? patch.status : filters.status,
      doctorId: patch.doctorId !== undefined ? patch.doctorId : filters.doctorId,
    };
    const qs = new URLSearchParams();
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.status) qs.set("status", next.status);
    if (next.doctorId) qs.set("doctorId", next.doctorId);
    const target = qs.toString()
      ? `/admin/healthcare/prescriptions?${qs.toString()}`
      : "/admin/healthcare/prescriptions";
    router.replace(target, { scroll: false });
  };

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      if (searchValue !== filters.q) {
        navigateWith({ q: searchValue });
      }
    }, 320);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchValue]);

  const hasFilters = Boolean(filters.q || filters.status || filters.doctorId);

  return (
    <div className="w-full space-y-5 px-0 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link className="hover:text-foreground" href="/admin">
              Admin
            </Link>
            <span>/</span>
            <span>Healthcare</span>
            <span>/</span>
            <span className="font-medium text-foreground">Prescriptions</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Prescriptions
          </h1>
          <p className="text-sm text-muted-foreground">
            Write prescriptions on the A4 Pad, download pad-formatted PDFs, and publish directly to patient dashboards.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
            href="/admin/healthcare/prescriptions/compare"
          >
            <GitCompare className="size-3.5 text-muted-foreground" />
            Compare history
          </Link>
          {canManageLibrary ? (
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
              href="/admin/healthcare/prescriptions/library/manage"
            >
              <BookOpen className="size-3.5 text-muted-foreground" />
              Medicine &amp; templates
            </Link>
          ) : null}
          {canCreatePrescription || canManageLibrary ? (
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
              href="/admin/healthcare/prescriptions/library"
              style={{ color: "#ffffff" }}
            >
              <FilePlus2 className="size-4" />
              Write prescription
            </Link>
          ) : null}
        </div>
      </div>

      {/* Flash Alerts */}
      {flash?.success ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-700" />
          <AlertDescription>{flash.success}</AlertDescription>
        </Alert>
      ) : null}
      {flash?.error ? (
        <Alert className="border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertCircle className="size-4 text-rose-700" />
          <AlertDescription>{flash.error}</AlertDescription>
        </Alert>
      ) : null}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Total prescriptions</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.total}</p>
            <p className="truncate text-[11px] text-muted-foreground">Accessible records</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <ShieldCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Published to patient</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.signed}</p>
            <p className="truncate text-[11px] text-muted-foreground">Signed &amp; visible live</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Editable drafts</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.drafts}</p>
            <p className="truncate text-[11px] text-muted-foreground">Review &amp; publish to share</p>
          </div>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-secondary/70 p-1" role="tablist" aria-label="Prescription status filter">
            {STATUS_TABS.map((tab) => {
              const active = filters.status === tab.value;
              return (
                <button
                  aria-selected={active}
                  className={
                    active
                      ? "cursor-pointer rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold !text-white shadow-xs"
                      : "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                  }
                  key={tab.value || "all"}
                  onClick={() => navigateWith({ status: tab.value })}
                  role="tab"
                  style={active ? { color: "#ffffff" } : undefined}
                  type="button"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className="relative w-full min-w-[240px] sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search prescriptions"
                className="h-9 pl-9"
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Search Rx, patient, or diagnosis..."
                value={searchValue}
              />
            </div>

            {doctors.length > 1 ? (
              <select
                aria-label="Filter by doctor"
                className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                onChange={(event) => navigateWith({ doctorId: event.target.value })}
                value={filters.doctorId}
              >
                <option value="">All doctors</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
              </select>
            ) : null}

            {hasFilters ? (
              <Button
                className="h-9 text-xs"
                onClick={() => {
                  setSearchValue("");
                  router.replace("/admin/healthcare/prescriptions", { scroll: false });
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Desktop shadcn Table */}
      <Card className="hidden overflow-hidden lg:block">
        {prescriptions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <FileText className="size-8 text-muted-foreground" />
            <p className="text-sm font-semibold text-foreground">No prescriptions found</p>
            <p className="text-xs text-muted-foreground">
              Write a new prescription on the A4 Pad to publish it to the patient dashboard.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prescription</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Diagnosis &amp; medicines</TableHead>
                <TableHead>Visit &amp; doctor</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prescriptions.map((rx) => (
                <TableRow key={rx.id}>
                  <TableCell>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          className="font-mono text-xs font-bold text-foreground hover:text-emerald-700"
                          href={`/admin/healthcare/prescriptions/${rx.id}`}
                        >
                          {rx.code}
                        </Link>
                        <Badge className="h-4 px-1.5 text-[10px]" variant="secondary">
                          v{rx.version}
                        </Badge>
                      </div>
                      <div>
                        {rx.status === "SIGNED" ? (
                          <Badge className="border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-800" variant="outline">
                            <ShieldCheck className="mr-1 size-3" />
                            Published · Patient visible
                          </Badge>
                        ) : rx.status === "DRAFT" ? (
                          <Badge className="border-amber-200 bg-amber-50 text-[10px] font-semibold text-amber-800" variant="outline">
                            <Clock className="mr-1 size-3" />
                            Draft · Doctor only
                          </Badge>
                        ) : (
                          <Badge className="border-border bg-secondary text-[10px] text-muted-foreground" variant="outline">
                            Voided
                          </Badge>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <PatientAvatar
                        linked={rx.patient.portalLinked}
                        name={rx.patient.name}
                        photoUrl={rx.patient.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <Link
                          className="block truncate text-sm font-semibold text-foreground hover:text-emerald-700"
                          href={`/admin/healthcare/patients/${rx.patient.id}`}
                        >
                          {rx.patient.name}
                        </Link>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {rx.patient.patientCode} · {rx.patient.phone}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1.5">
                      <p className="max-w-[260px] truncate text-xs font-semibold text-foreground">
                        {rx.diagnosis || <span className="font-normal italic text-muted-foreground">No diagnosis recorded</span>}
                      </p>
                      <div className="flex flex-wrap items-center gap-1">
                        {rx.medicinePreviews.map((med, i) => (
                          <span
                            className="rounded border border-border bg-secondary/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                            key={`${rx.id}-m-${i}`}
                          >
                            {med.replace(/\s+0+(?:\.0+)?\s*(?:mg|g|ml|mcg|iu)\b/i, "").trim()}
                          </span>
                        ))}
                        {rx.medicineCount > rx.medicinePreviews.length ? (
                          <span className="text-[10px] text-muted-foreground">
                            +{rx.medicineCount - rx.medicinePreviews.length} more
                          </span>
                        ) : null}
                      </div>
                      {rx.followUpLabel ? (
                        <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Calendar className="size-3" />
                          Follow-up: {rx.followUpLabel}
                        </p>
                      ) : null}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-0.5 text-xs">
                      <p className="font-semibold text-foreground">{rx.visitDateLabel}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{rx.appointmentCode}</p>
                      <p className="text-[11px] text-muted-foreground">{rx.doctorName}</p>
                    </div>
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      {rx.status === "DRAFT" && rx.canSignRow && rx.medicineCount > 0 ? (
                        <Link
                          className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-700 px-2.5 text-xs font-semibold !text-white transition hover:bg-emerald-800"
                          href={`/admin/healthcare/prescriptions/${rx.id}`}
                          style={{ color: "#ffffff" }}
                        >
                          <Send className="size-3" />
                          Review &amp; Publish
                        </Link>
                      ) : null}
                      <Link
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition hover:bg-secondary"
                        href={`/api/admin/healthcare/prescriptions/${rx.id}/pdf`}
                      >
                        <FileDown className="size-3.5" />
                        PDF
                      </Link>
                      <Link
                        aria-label={`Open prescription ${rx.code}`}
                        className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-secondary"
                        href={`/admin/healthcare/prescriptions/${rx.id}`}
                      >
                        Open
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 gap-3 lg:hidden">
        {prescriptions.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No prescriptions found.
          </Card>
        ) : (
          prescriptions.map((rx) => (
            <Card className="space-y-3 p-4" key={`m-${rx.id}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold">{rx.code}</span>
                    <Badge className="h-4 px-1.5 text-[10px]" variant="secondary">
                      v{rx.version}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-foreground">{rx.patient.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {rx.visitDateLabel} · {rx.doctorName}
                  </p>
                </div>
                {rx.status === "SIGNED" ? (
                  <Badge className="border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-800" variant="outline">
                    Published
                  </Badge>
                ) : rx.status === "DRAFT" ? (
                  <Badge className="border-amber-200 bg-amber-50 text-[10px] font-semibold text-amber-800" variant="outline">
                    Draft
                  </Badge>
                ) : (
                  <Badge variant="outline">Voided</Badge>
                )}
              </div>

              {rx.diagnosis ? (
                <p className="text-xs font-medium text-foreground">{rx.diagnosis}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
                {rx.status === "DRAFT" && rx.canSignRow && rx.medicineCount > 0 ? (
                  <Link
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-700 px-3 text-xs font-semibold !text-white"
                    href={`/admin/healthcare/prescriptions/${rx.id}`}
                    style={{ color: "#ffffff" }}
                  >
                    <Send className="size-3" />
                    Review &amp; Publish
                  </Link>
                ) : null}
                <Link
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium"
                  href={`/api/admin/healthcare/prescriptions/${rx.id}/pdf`}
                >
                  <FileDown className="size-3" />
                  PDF
                </Link>
                <Link
                  aria-label={`Open prescription ${rx.code}`}
                  className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold"
                  href={`/admin/healthcare/prescriptions/${rx.id}`}
                >
                  Open
                </Link>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
