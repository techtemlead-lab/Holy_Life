"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  FilePlus2,
  FileText,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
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

export type PatientWorkspaceItem = {
  id: string;
  name: string;
  patientCode: string;
  phone: string;
  email: string | null;
  status: "ACTIVE" | "ARCHIVED";
  photoUrl: string | null;
  portalLinked: boolean;
  portalVerified: boolean;
  ageLabel: string | null;
  genderLabel: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  hasAllergyAlert: boolean;
  diabetesStatus: string;
  hypertensionStatus: string;
  lastVisitLabel: string | null;
  lastVisitMode: "ONLINE" | "OFFLINE" | null;
  latestBp: string | null;
  latestWeightKg: number | null;
  appointmentCount: number;
  prescriptionCount: number;
  writeRxHref: string;
};

export type PatientsWorkspaceProps = {
  filters: {
    q: string;
    status: string;
    account: string;
  };
  stats: {
    totalActive: number;
    linkedActive: number;
    alertCount: number;
    totalPrescriptions: number;
  };
  canViewClinical: boolean;
  canCreatePrescription: boolean;
  canCreateAppointment: boolean;
  flash?: { success?: string; error?: string };
  patients: PatientWorkspaceItem[];
};

const ACCOUNT_TABS = [
  { value: "", label: "All accounts" },
  { value: "LINKED", label: "Portal linked" },
  { value: "UNLINKED", label: "Walk-in only" },
] as const;

export function PatientsWorkspace({
  filters,
  stats,
  canViewClinical,
  canCreatePrescription,
  canCreateAppointment,
  flash,
  patients,
}: PatientsWorkspaceProps) {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(filters.q);
  const debounceRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const navigateWith = (patch: Partial<PatientsWorkspaceProps["filters"]>) => {
    const next = {
      q: patch.q !== undefined ? patch.q : searchValue,
      status: patch.status !== undefined ? patch.status : filters.status,
      account: patch.account !== undefined ? patch.account : filters.account,
    };
    const qs = new URLSearchParams();
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.status) qs.set("status", next.status);
    if (next.account) qs.set("account", next.account);
    const target = qs.toString()
      ? `/admin/healthcare/patients?${qs.toString()}`
      : "/admin/healthcare/patients";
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

  const hasFilters = Boolean(filters.q || filters.status || filters.account);

  return (
    <div className="w-full space-y-5 px-0 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link className="hover:text-foreground" href="/admin">
              Admin
            </Link>
            <span>/</span>
            <span>Healthcare</span>
            <span>/</span>
            <span className="font-medium text-foreground">Patients</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Patient management
          </h1>
          <p className="text-sm text-muted-foreground">
            Patient directory with clinical alerts, latest vitals, visit history, and quick prescription access.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
            href="/admin/healthcare/patients/history"
          >
            <Activity className="size-3.5 text-muted-foreground" />
            Visit history
          </Link>
          {canCreateAppointment ? (
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
              href="/admin/healthcare/appointments/create"
              style={{ color: "#ffffff" }}
            >
              <CalendarPlus className="size-4" />
              New appointment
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
            <Users className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Active patients</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.totalActive}</p>
            <p className="truncate text-[11px] text-muted-foreground">In your clinical scope</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <UserCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Portal linked</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.linkedActive}</p>
            <p className="truncate text-[11px] text-muted-foreground">Receives live Rx</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertTriangle className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Clinical alerts</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.alertCount}</p>
            <p className="truncate text-[11px] text-muted-foreground">Allergy / DM / HTN</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Prescriptions</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.totalPrescriptions}</p>
            <p className="truncate text-[11px] text-muted-foreground">Issued across list</p>
          </div>
        </Card>
      </div>

      {/* Auto-Filter Toolbar */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search patients"
              className="h-9 pl-9"
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search patient name, code, or phone..."
              value={searchValue}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-secondary/70 p-1">
              {ACCOUNT_TABS.map((tab) => {
                const active = filters.account === tab.value;
                return (
                  <button
                    className={
                      active
                        ? "cursor-pointer rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold !text-white shadow-xs"
                        : "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                    }
                    key={tab.value || "all"}
                    onClick={() => navigateWith({ account: tab.value })}
                    style={active ? { color: "#ffffff" } : undefined}
                    type="button"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Filter by status"
              className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              onChange={(event) => navigateWith({ status: event.target.value })}
              value={filters.status}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            {hasFilters ? (
              <Button
                className="h-9 text-xs"
                onClick={() => {
                  setSearchValue("");
                  router.replace("/admin/healthcare/patients", { scroll: false });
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
        {patients.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <Users className="size-8 text-muted-foreground" />
            <p className="text-sm font-semibold text-foreground">No patients matched your filters</p>
            <p className="text-xs text-muted-foreground">Try searching with another name, phone, or patient ID.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Contact &amp; account</TableHead>
                <TableHead>Last clinical visit</TableHead>
                <TableHead>Records</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <PatientAvatar
                        linked={patient.portalLinked}
                        name={patient.name}
                        photoUrl={patient.photoUrl}
                        size="md"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold text-foreground">
                            {patient.name}
                          </span>
                          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {patient.patientCode}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          {patient.ageLabel ? <span>{patient.ageLabel}</span> : null}
                          {patient.genderLabel ? <span>· {patient.genderLabel}</span> : null}
                          {patient.bloodGroup ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                              {patient.bloodGroup}
                            </span>
                          ) : null}
                          {patient.hasAllergyAlert ? (
                            <Badge className="h-4 border-rose-200 bg-rose-50 px-1.5 text-[10px] text-rose-800" variant="outline">
                              Allergy
                            </Badge>
                          ) : null}
                          {patient.diabetesStatus === "YES" || patient.diabetesStatus === "CONTROLLED" ? (
                            <Badge className="h-4 border-amber-200 bg-amber-50 px-1.5 text-[10px] text-amber-800" variant="outline">
                              DM
                            </Badge>
                          ) : null}
                          {patient.hypertensionStatus === "YES" || patient.hypertensionStatus === "CONTROLLED" ? (
                            <Badge className="h-4 border-sky-200 bg-sky-50 px-1.5 text-[10px] text-sky-800" variant="outline">
                              HTN
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                        <Phone className="size-3 text-muted-foreground" />
                        <span>{patient.phone}</span>
                      </div>
                      {patient.email ? (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Mail className="size-3" />
                          <span className="max-w-[180px] truncate">{patient.email}</span>
                        </div>
                      ) : null}
                      <div>
                        {patient.portalLinked ? (
                          <Badge className="border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-800" variant="outline">
                            <ShieldCheck className="mr-1 size-3" />
                            {patient.portalVerified ? "Portal verified" : "Portal linked"}
                          </Badge>
                        ) : (
                          <Badge className="border-border bg-secondary text-[10px] text-muted-foreground" variant="outline">
                            Walk-in profile
                          </Badge>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    {patient.lastVisitLabel ? (
                      <div className="space-y-0.5 text-xs">
                        <p className="font-semibold text-foreground">{patient.lastVisitLabel}</p>
                        {patient.lastVisitMode ? (
                          <p className="text-[11px] text-muted-foreground">
                            {patient.lastVisitMode === "ONLINE" ? "Online Video" : "Offline Chamber"}
                          </p>
                        ) : null}
                        {patient.latestBp || patient.latestWeightKg ? (
                          <p className="text-[11px] text-muted-foreground">
                            {[
                              patient.latestBp ? `BP ${patient.latestBp}` : null,
                              patient.latestWeightKg ? `${patient.latestWeightKg} kg` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-xs italic text-muted-foreground">No attended visit yet</span>
                    )}
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-md border border-border bg-secondary/50 px-2 py-0.5 font-medium tabular-nums">
                        {patient.appointmentCount} visits
                      </span>
                      <span className="rounded-md border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 font-medium tabular-nums text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                        {patient.prescriptionCount} Rx
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge
                      className={
                        patient.status === "ACTIVE"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-border bg-secondary text-muted-foreground"
                      }
                      variant="outline"
                    >
                      {patient.status === "ACTIVE" ? "Active" : "Archived"}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {canCreatePrescription ? (
                        <Link
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                          href={patient.writeRxHref}
                        >
                          <FilePlus2 className="size-3.5" />
                          Write Rx
                        </Link>
                      ) : null}
                      {canViewClinical ? (
                        <Link
                          aria-label={`Open ${patient.name}`}
                          className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-secondary"
                          href={`/admin/healthcare/patients/${patient.id}`}
                        >
                          Open
                        </Link>
                      ) : null}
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
        {patients.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No patients matched your filters.
          </Card>
        ) : (
          patients.map((patient) => (
            <Card className="space-y-3 p-4" key={`m-${patient.id}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <PatientAvatar
                    linked={patient.portalLinked}
                    name={patient.name}
                    photoUrl={patient.photoUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">{patient.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{patient.patientCode}</p>
                  </div>
                </div>
                <Badge
                  className={
                    patient.status === "ACTIVE"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-border bg-secondary text-muted-foreground"
                  }
                  variant="outline"
                >
                  {patient.status === "ACTIVE" ? "Active" : "Archived"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Phone className="size-3" />
                  {patient.phone}
                </span>
                {patient.ageLabel ? <span>· {patient.ageLabel}</span> : null}
                {patient.bloodGroup ? (
                  <span className="font-semibold text-rose-700">{patient.bloodGroup}</span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                <span className="text-xs text-muted-foreground">
                  {patient.lastVisitLabel
                    ? `Last visit: ${patient.lastVisitLabel}`
                    : "No attended visit yet"}
                </span>
                <div className="flex items-center gap-1.5">
                  {canCreatePrescription ? (
                    <Link
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-900"
                      href={patient.writeRxHref}
                    >
                      <FilePlus2 className="size-3" />
                      Write Rx
                    </Link>
                  ) : null}
                  {canViewClinical ? (
                    <Link
                      aria-label={`Open ${patient.name}`}
                      className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground"
                      href={`/admin/healthcare/patients/${patient.id}`}
                    >
                      Open
                    </Link>
                  ) : null}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
