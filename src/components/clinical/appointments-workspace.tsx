"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileDown,
  FilePlus2,
  FileText,
  History,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Video,
  X,
} from "lucide-react";
import { PatientAvatar } from "@/components/clinical/patient-avatar";
import type { LiveNotificationWindowDetail } from "@/components/layout/notification-bell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type AppointmentWorkspacePatientHistory = {
  id: string;
  name: string;
  patientCode: string;
  phone: string;
  photoUrl: string | null;
  portalLinked: boolean;
  ageLabel: string | null;
  genderLabel: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  hasAllergyAlert: boolean;
  diabetesStatus: string;
  hypertensionStatus: string;
  chronicConditions: string | null;
  currentMedications: string | null;
  totalVisits: number;
  totalPrescriptions: number;
  latestVitals: {
    recordedAtLabel: string;
    bp: string | null;
    pulseBpm: number | null;
    temperatureC: number | null;
    weightKg: number | null;
    bmi: number | null;
    oxygenSaturation: number | null;
    bloodGlucoseMgDl: number | null;
  } | null;
  recentPrescriptions: Array<{
    id: string;
    code: string;
    version: number;
    status: "DRAFT" | "SIGNED" | "VOIDED";
    dateLabel: string;
    doctorName: string;
    diagnosis: string | null;
    medicinePreviews: string[];
    medicineCount: number;
  }>;
};

export type AppointmentWorkspaceItem = {
  id: string;
  code: string;
  status:
    | "PENDING"
    | "CONFIRMED"
    | "CHECKED_IN"
    | "IN_CONSULTATION"
    | "COMPLETED"
    | "CANCELLED"
    | "NO_SHOW";
  consultationMode: "ONLINE" | "OFFLINE";
  serialNumber: number | null;
  dateLabel: string;
  timeLabel: string;
  serviceType: string;
  reason: string | null;
  symptoms: string | null;
  doctorId: string;
  doctorName: string;
  departmentName: string;
  meetingUrl: string | null;
  payment: {
    fee: number;
    amountPaid: number;
    balanceDue: number;
    status: "UNPAID" | "PARTIAL" | "PAID" | "REFUNDED";
    pendingVerification: boolean;
  };
  prescription: {
    id: string;
    code: string;
    status: "DRAFT" | "SIGNED" | "VOIDED";
    version: number;
  } | null;
  patient: AppointmentWorkspacePatientHistory;
};

export type AppointmentsWorkspaceProps = {
  basePath: string;
  queueHeading: string;
  queueReturnTo: string;
  preset?: "all" | "pending" | "today";
  filters: {
    status: string;
    mode: string;
    doctorId: string;
    date: string;
    q: string;
  };
  doctors: Array<{ id: string; name: string }>;
  stats: {
    todayQueue: number;
    pendingCount: number;
    paidCount: number;
    completedToday: number;
    pendingVerificationCount: number;
  };
  permissions: {
    canConfirm: boolean;
    canComplete: boolean;
    canCreateAppointment: boolean;
    canCreatePrescription: boolean;
    canViewClinical: boolean;
  };
  flash?: { success?: string; error?: string };
  appointments: AppointmentWorkspaceItem[];
};

const STATUS_TABS = [
  { value: "", label: "Active Queue" },
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "CHECKED_IN", label: "Checked In" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ALL", label: "All History" },
] as const;

const MODE_TABS = [
  { value: "", label: "All" },
  { value: "ONLINE", label: "Online Video" },
  { value: "OFFLINE", label: "Offline Chamber" },
] as const;

function formatBdt(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 0 })}`;
}

function statusBadgeStyle(status: AppointmentWorkspaceItem["status"]): {
  label: string;
  className: string;
} {
  switch (status) {
    case "PENDING":
      return {
        label: "Pending",
        className:
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
      };
    case "CONFIRMED":
      return {
        label: "Confirmed",
        className:
          "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200",
      };
    case "CHECKED_IN":
      return {
        label: "Checked In",
        className:
          "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-200",
      };
    case "IN_CONSULTATION":
      return {
        label: "In Visit",
        className:
          "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200",
      };
    case "COMPLETED":
      return {
        label: "Completed",
        className:
          "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        className:
          "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200",
      };
    case "NO_SHOW":
      return {
        label: "No Show",
        className:
          "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
      };
  }
}

function paymentBadgeInfo(payment: AppointmentWorkspaceItem["payment"]): {
  label: string;
  className: string;
} {
  if (payment.status === "PAID") {
    return {
      label: `Paid · ${formatBdt(payment.amountPaid || payment.fee)}`,
      className:
        "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200",
    };
  }
  if (payment.status === "PARTIAL") {
    return {
      label: `Partial · ${formatBdt(payment.amountPaid)} / ${formatBdt(payment.fee)}`,
      className:
        "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
    };
  }
  if (payment.status === "REFUNDED") {
    return {
      label: `Refunded · ${formatBdt(payment.fee)}`,
      className:
        "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
    };
  }
  return {
    label: payment.fee > 0 ? `Unpaid · ${formatBdt(payment.balanceDue || payment.fee)}` : "No fee",
    className:
      payment.fee > 0
        ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  };
}

function isCompletableStatus(status: AppointmentWorkspaceItem["status"]): boolean {
  return status === "CONFIRMED" || status === "CHECKED_IN" || status === "IN_CONSULTATION";
}

export function AppointmentsWorkspace({
  basePath,
  queueHeading,
  queueReturnTo,
  preset,
  filters,
  doctors,
  stats,
  permissions,
  flash,
  appointments,
}: AppointmentsWorkspaceProps) {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(filters.q);
  const [liveAlert, setLiveAlert] = useState<{
    title: string;
    message: string | null;
    href: string | null;
  } | null>(null);
  const [historyItem, setHistoryItem] = useState<AppointmentWorkspaceItem | null>(null);
  const [confirmOnlineItem, setConfirmOnlineItem] = useState<AppointmentWorkspaceItem | null>(null);
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingNotes, setMeetingNotes] = useState("");
  const debounceRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const navigateWith = (patch: Partial<AppointmentsWorkspaceProps["filters"]>) => {
    const next = {
      status: patch.status !== undefined ? patch.status : filters.status,
      mode: patch.mode !== undefined ? patch.mode : filters.mode,
      doctorId: patch.doctorId !== undefined ? patch.doctorId : filters.doctorId,
      date: patch.date !== undefined ? patch.date : filters.date,
      q: patch.q !== undefined ? patch.q : searchValue,
    };
    const qs = new URLSearchParams();
    if (next.status) qs.set("status", next.status);
    if (next.mode) qs.set("mode", next.mode);
    if (next.doctorId) qs.set("doctorId", next.doctorId);
    if (next.date) qs.set("date", next.date);
    if (next.q.trim()) qs.set("q", next.q.trim());
    const target = qs.toString() ? `${basePath}?${qs.toString()}` : basePath;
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

  // Real-time doctor notification listener (SSE broadcast from NotificationBell)
  useEffect(() => {
    const onNotification = (event: Event) => {
      const detail = (event as CustomEvent<LiveNotificationWindowDetail>).detail;
      if (!detail || detail.type !== "notification") return;
      const item = detail.notification;
      if (item.department !== "HEALTHCARE") return;
      setLiveAlert({
        title: item.title,
        message: item.message ?? null,
        href: item.href ?? null,
      });
      router.refresh();
    };
    window.addEventListener("holylife:notifications", onNotification);
    return () => window.removeEventListener("holylife:notifications", onNotification);
  }, [router]);

  const hasActiveFilters = Boolean(
    filters.status || filters.mode || filters.doctorId || filters.date || filters.q,
  );

  const openConfirmOnline = (item: AppointmentWorkspaceItem) => {
    setMeetingUrl(item.meetingUrl ?? "");
    setMeetingNotes("");
    setConfirmOnlineItem(item);
  };

  return (
    <div className="w-full space-y-5 px-0 pb-10">
      {/* Real-Time New Appointment / Payment Notification Banner */}
      {liveAlert ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950 shadow-sm dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-100"
          data-realtime-appointment-alert="true"
          role="status"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <BellRing className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{liveAlert.title}</p>
              {liveAlert.message ? (
                <p className="truncate text-xs text-emerald-800 dark:text-emerald-200">
                  {liveAlert.message}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {liveAlert.href ? (
              <Link
                className="inline-flex h-8 items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold !text-white transition hover:bg-emerald-800"
                href={liveAlert.href}
                style={{ color: "#ffffff" }}
              >
                Open appointment
              </Link>
            ) : null}
            <Button
              aria-label="Dismiss live alert"
              className="size-8 p-0 text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200"
              onClick={() => setLiveAlert(null)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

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
            <span className="font-medium text-foreground">Appointments</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Appointment management
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <span className="size-1.5 rounded-full bg-emerald-600" />
              Live queue
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Review patient requirements, payment status, and clinical history before confirming or prescribing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
            href="/admin/healthcare/schedules"
          >
            <Calendar className="size-3.5 text-muted-foreground" />
            Schedules
          </Link>
          {preset !== "pending" && permissions.canCreateAppointment ? (
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
              href="/admin/healthcare/appointments/create"
              style={{ color: "#ffffff" }}
            >
              <Plus className="size-4" />
              Add appointment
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
            <Calendar className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Today&apos;s queue</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.todayQueue}</p>
            <p className="truncate text-[11px] text-muted-foreground">Active bookings today</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Pending review</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.pendingCount}</p>
            <p className="truncate text-[11px] text-muted-foreground">Awaiting confirmation</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CreditCard className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Paid &amp; verified</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.paidCount}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {stats.pendingVerificationCount > 0
                ? `${stats.pendingVerificationCount} pending review`
                : "In current list"}
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
            <CheckCircle2 className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Completed today</p>
            <p className="text-xl font-bold tabular-nums text-foreground">{stats.completedToday}</p>
            <p className="truncate text-[11px] text-muted-foreground">Cleared visits</p>
          </div>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-secondary/70 p-1" role="tablist" aria-label="Appointment status filter">
            {STATUS_TABS.map((tab) => {
              const active =
                tab.value === ""
                  ? !filters.status && preset !== "pending"
                  : tab.value === "PENDING" && preset === "pending" && !filters.status
                    ? true
                    : filters.status === tab.value;
              return (
                <button
                  className={
                    active
                      ? "cursor-pointer rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold !text-white shadow-xs"
                      : "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                  }
                  key={tab.value || "active"}
                  onClick={() => navigateWith({ status: tab.value })}
                  role="tab"
                  aria-selected={active}
                  style={active ? { color: "#ffffff" } : undefined}
                  type="button"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1" aria-label="Filter appointments by consultation mode">
            {MODE_TABS.map((tab) => {
              const active = filters.mode === tab.value;
              return (
                <button
                  className={
                    active
                      ? "cursor-pointer rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold !text-white"
                      : "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                  }
                  key={tab.value || "all"}
                  onClick={() => navigateWith({ mode: tab.value })}
                  style={active ? { color: "#ffffff" } : undefined}
                  type="button"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search appointments"
              className="h-9 pl-9"
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search appointment code, patient name, or phone..."
              value={searchValue}
            />
          </div>

          <div className="lg:col-span-3">
            <Input
              aria-label="Filter by date"
              className="h-9"
              onChange={(event) => navigateWith({ date: event.target.value })}
              type="date"
              value={filters.date}
            />
          </div>

          {doctors.length > 1 ? (
            <div className="lg:col-span-3">
              <select
                aria-label="Filter by doctor"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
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
            </div>
          ) : null}

          <div className={`flex items-center justify-end ${doctors.length > 1 ? "lg:col-span-1" : "lg:col-span-4"}`}>
            {hasActiveFilters ? (
              <Button
                className="h-9 text-xs"
                onClick={() => {
                  setSearchValue("");
                  router.replace(basePath, { scroll: false });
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

      {/* Queue Heading */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-foreground">{queueHeading}</h2>
          <Badge className="tabular-nums" variant="secondary">
            {appointments.length}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground">
          Showing payment status, requirement &amp; history
        </span>
      </div>

      {/* Appointments Row View (Desktop Table + Mobile Cards) */}
      {appointments.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Calendar className="size-6" />
          </span>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">No appointments found</h3>
            <p className="max-w-md text-xs text-muted-foreground">
              {hasActiveFilters
                ? "Try clearing your active filters to see more appointments."
                : "New patient bookings will appear here instantly in real time."}
            </p>
          </div>
        </Card>
      ) : (
        <>
          {/* Desktop Full-Width Row Table */}
          <Card className="hidden overflow-hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[210px]">Appointment &amp; slot</TableHead>
                  <TableHead className="w-[250px]">Patient</TableHead>
                  <TableHead>Requirement</TableHead>
                  <TableHead className="w-[180px]">Status &amp; payment</TableHead>
                  <TableHead className="w-[250px] text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((item) => {
                  const st = statusBadgeStyle(item.status);
                  const pay = paymentBadgeInfo(item.payment);
                  const canWriteRx =
                    permissions.canCreatePrescription &&
                    ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(item.status);
                  const canMarkDone = permissions.canComplete && isCompletableStatus(item.status);
                  const canConfirmRow = permissions.canConfirm && item.status === "PENDING";

                  return (
                    <TableRow data-appointment-card={item.code} key={item.id}>
                      <TableCell className="align-top">
                        <div className="space-y-1.5">
                          <span className="block font-mono text-xs font-bold text-foreground">
                            {item.code}
                          </span>
                          <Badge
                            className={
                              item.consultationMode === "ONLINE"
                                ? "border-sky-200 bg-sky-50 text-[10px] font-semibold text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200"
                                : "border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                            }
                            variant="outline"
                          >
                            {item.consultationMode === "ONLINE" ? (
                              <Video className="mr-1 size-3" />
                            ) : (
                              <MapPin className="mr-1 size-3" />
                            )}
                            {item.consultationMode === "ONLINE"
                              ? "Online Video"
                              : `Queue serial #${item.serialNumber ?? "-"}`}
                          </Badge>
                          <div className="space-y-0.5 text-[11px] text-muted-foreground">
                            <p className="font-medium text-foreground">{item.dateLabel}</p>
                            <p>{item.timeLabel}</p>
                          </div>
                          {item.meetingUrl ? (
                            <a
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-300"
                              href={item.meetingUrl}
                              rel="noreferrer"
                              target="_blank"
                            >
                              <Video className="size-3" />
                              Join video call
                              <ExternalLink className="size-2.5" />
                            </a>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex items-start gap-2.5">
                          <PatientAvatar
                            linked={item.patient.portalLinked}
                            name={item.patient.name}
                            photoUrl={item.patient.photoUrl}
                            size="sm"
                          />
                          <div className="min-w-0 space-y-1">
                            <Link
                              className="block truncate text-sm font-semibold text-foreground hover:text-emerald-700"
                              href={`/admin/healthcare/patients/${item.patient.id}`}
                            >
                              {item.patient.name}
                            </Link>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {item.patient.patientCode}
                            </p>
                            <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Phone className="size-3" />
                              {item.patient.phone}
                            </p>
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {item.patient.ageLabel ? (
                                <span className="text-[10px] text-muted-foreground">
                                  {item.patient.ageLabel}
                                </span>
                              ) : null}
                              {item.patient.genderLabel ? (
                                <span className="text-[10px] text-muted-foreground">
                                  · {item.patient.genderLabel}
                                </span>
                              ) : null}
                              {item.patient.bloodGroup ? (
                                <span className="rounded bg-rose-50 px-1 py-0.5 text-[10px] font-semibold text-rose-700">
                                  {item.patient.bloodGroup}
                                </span>
                              ) : null}
                              {item.patient.hasAllergyAlert ? (
                                <Badge className="h-4 border-rose-200 bg-rose-50 px-1 text-[9px] text-rose-800" variant="outline">
                                  Allergy
                                </Badge>
                              ) : null}
                              {item.patient.diabetesStatus === "YES" || item.patient.diabetesStatus === "CONTROLLED" ? (
                                <Badge className="h-4 border-amber-200 bg-amber-50 px-1 text-[9px] text-amber-800" variant="outline">
                                  DM
                                </Badge>
                              ) : null}
                              {item.patient.hypertensionStatus === "YES" || item.patient.hypertensionStatus === "CONTROLLED" ? (
                                <Badge className="h-4 border-sky-200 bg-sky-50 px-1 text-[9px] text-sky-800" variant="outline">
                                  HTN
                                </Badge>
                              ) : null}
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                              {item.patient.totalVisits} visits · {item.patient.totalPrescriptions} Rx
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="max-w-[360px] space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                              <Stethoscope className="size-3 text-emerald-700" />
                              {item.serviceType}
                            </span>
                            <span className="text-muted-foreground">· {item.doctorName}</span>
                          </div>
                          <p className="line-clamp-2 text-xs leading-relaxed text-foreground">
                            {item.reason?.trim() || item.symptoms?.trim() || (
                              <span className="italic text-muted-foreground">No notes provided</span>
                            )}
                          </p>
                          {item.symptoms?.trim() && item.reason?.trim() && item.symptoms.trim() !== item.reason.trim() ? (
                            <p className="line-clamp-1 text-[11px] text-muted-foreground">
                              <strong className="text-foreground">Symptoms:</strong> {item.symptoms}
                            </p>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge className={`text-[10px] font-semibold ${st.className}`} variant="outline">
                            {st.label}
                          </Badge>
                          <Badge className={`text-[10px] font-semibold tabular-nums ${pay.className}`} variant="outline">
                            <CreditCard className="mr-1 size-3" />
                            {pay.label}
                          </Badge>
                          {item.payment.pendingVerification ? (
                            <Badge className="border-amber-300 bg-amber-100 text-[10px] font-semibold text-amber-900" variant="outline">
                              Payment review
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="align-top text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {canConfirmRow ? (
                              item.consultationMode === "ONLINE" ? (
                                <Button
                                  className="h-7 gap-1 bg-emerald-700 px-2.5 text-[11px] font-semibold !text-white hover:bg-emerald-800"
                                  onClick={() => openConfirmOnline(item)}
                                  size="sm"
                                  style={{ color: "#ffffff" }}
                                  type="button"
                                >
                                  <Check className="size-3" />
                                  Confirm online
                                </Button>
                              ) : (
                                <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                                  <input name="status" type="hidden" value="CONFIRMED" />
                                  <input name="returnTo" type="hidden" value={queueReturnTo} />
                                  <button
                                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md bg-emerald-700 px-2.5 text-[11px] font-semibold !text-white transition hover:bg-emerald-800"
                                    style={{ color: "#ffffff" }}
                                    type="submit"
                                  >
                                    <Check className="size-3" />
                                    Confirm
                                  </button>
                                </form>
                              )
                            ) : null}

                            {item.prescription ? (
                              <>
                                <Link
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                                  href={`/admin/healthcare/prescriptions/${item.prescription.id}`}
                                >
                                  <FileText className="size-3" />
                                  {item.prescription.status === "SIGNED" ? "Open Rx" : "Edit Draft"}
                                </Link>
                                <Link
                                  aria-label={`Download PDF ${item.prescription.code}`}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-medium text-foreground transition hover:bg-secondary"
                                  href={`/api/admin/healthcare/prescriptions/${item.prescription.id}/pdf`}
                                >
                                  <FileDown className="size-3" />
                                  PDF
                                </Link>
                              </>
                            ) : canWriteRx ? (
                              <Link
                                className="inline-flex h-7 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-[11px] font-semibold !text-white transition hover:bg-teal-800"
                                href={`/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(item.id)}`}
                                style={{ color: "#ffffff" }}
                              >
                                <FilePlus2 className="size-3" />
                                Write Rx
                              </Link>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <Button
                              className="h-7 gap-1 px-2 text-[11px]"
                              onClick={() => setHistoryItem(item)}
                              size="sm"
                              type="button"
                              variant="outline"
                            >
                              <History className="size-3" />
                              Review history
                            </Button>
                            {canMarkDone ? (
                              <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                                <input name="status" type="hidden" value="COMPLETED" />
                                <input name="returnTo" type="hidden" value={queueReturnTo} />
                                <button
                                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-semibold text-foreground transition hover:bg-emerald-50 hover:text-emerald-800"
                                  type="submit"
                                >
                                  <CheckCircle2 className="size-3 text-emerald-700" />
                                  Mark done
                                </button>
                              </form>
                            ) : null}
                            <Link
                              className="inline-flex h-7 items-center rounded-md px-2 text-[11px] font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                              href={`/admin/healthcare/appointments/${item.id}`}
                            >
                              Details
                            </Link>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Stacked Cards */}
          <div className="grid grid-cols-1 gap-3 lg:hidden">
            {appointments.map((item) => {
              const st = statusBadgeStyle(item.status);
              const pay = paymentBadgeInfo(item.payment);
              const canWriteRx =
                permissions.canCreatePrescription &&
                ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(item.status);
              const canMarkDone = permissions.canComplete && isCompletableStatus(item.status);
              const canConfirmRow = permissions.canConfirm && item.status === "PENDING";

              return (
                <Card
                  className="flex flex-col justify-between overflow-hidden border-border bg-card"
                  key={`m-${item.id}`}
                >
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-foreground">{item.code}</span>
                        <Badge
                          className={
                            item.consultationMode === "ONLINE"
                              ? "border-sky-200 bg-sky-50 text-[10px] font-semibold text-sky-800"
                              : "border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-800"
                          }
                          variant="outline"
                        >
                          {item.consultationMode === "ONLINE"
                            ? "Online Video"
                            : `Queue serial #${item.serialNumber ?? "-"}`}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge className={`text-[10px] font-semibold ${st.className}`} variant="outline">
                          {st.label}
                        </Badge>
                        <Badge className={`text-[10px] font-semibold tabular-nums ${pay.className}`} variant="outline">
                          {pay.label}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <PatientAvatar
                        linked={item.patient.portalLinked}
                        name={item.patient.name}
                        photoUrl={item.patient.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">{item.patient.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.dateLabel} · {item.timeLabel}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-secondary/35 p-2.5 text-xs">
                      <p className="font-semibold text-foreground">{item.serviceType}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {item.reason?.trim() || item.symptoms?.trim() || "No requirement note provided."}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-secondary/20 px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        className="h-7 gap-1 px-2.5 text-[11px]"
                        onClick={() => setHistoryItem(item)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <History className="size-3" />
                        History
                      </Button>
                      <Link
                        className="inline-flex h-7 items-center rounded-md border border-border bg-card px-2 text-[11px] font-medium"
                        href={`/admin/healthcare/appointments/${item.id}`}
                      >
                        Details
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canConfirmRow ? (
                        item.consultationMode === "ONLINE" ? (
                          <Button
                            className="h-7 gap-1 bg-emerald-700 px-2.5 text-[11px] font-semibold !text-white"
                            onClick={() => openConfirmOnline(item)}
                            size="sm"
                            style={{ color: "#ffffff" }}
                            type="button"
                          >
                            Confirm online
                          </Button>
                        ) : (
                          <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                            <input name="status" type="hidden" value="CONFIRMED" />
                            <input name="returnTo" type="hidden" value={queueReturnTo} />
                            <button
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md bg-emerald-700 px-2.5 text-[11px] font-semibold !text-white"
                              style={{ color: "#ffffff" }}
                              type="submit"
                            >
                              Confirm
                            </button>
                          </form>
                        )
                      ) : null}
                      {item.prescription ? (
                        <Link
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-900"
                          href={`/admin/healthcare/prescriptions/${item.prescription.id}`}
                        >
                          {item.prescription.status === "SIGNED" ? "Open Rx" : "Edit Draft"}
                        </Link>
                      ) : canWriteRx ? (
                        <Link
                          className="inline-flex h-7 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-[11px] font-semibold !text-white"
                          href={`/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(item.id)}`}
                          style={{ color: "#ffffff" }}
                        >
                          Write Rx
                        </Link>
                      ) : null}
                      {canMarkDone ? (
                        <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                          <input name="status" type="hidden" value="COMPLETED" />
                          <input name="returnTo" type="hidden" value={queueReturnTo} />
                          <button
                            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-semibold"
                            type="submit"
                          >
                            Mark done
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Patient Requirement, Payment & History Review Dialog */}
      <Dialog onOpenChange={(open) => !open && setHistoryItem(null)} open={Boolean(historyItem)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {historyItem ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3 pr-6">
                  <PatientAvatar
                    linked={historyItem.patient.portalLinked}
                    name={historyItem.patient.name}
                    photoUrl={historyItem.patient.photoUrl}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <DialogTitle>{historyItem.patient.name}</DialogTitle>
                    <DialogDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono">{historyItem.patient.patientCode}</span>
                      <span>· {historyItem.patient.phone}</span>
                      {historyItem.patient.ageLabel ? <span>· {historyItem.patient.ageLabel}</span> : null}
                      {historyItem.patient.genderLabel ? <span>· {historyItem.patient.genderLabel}</span> : null}
                      {historyItem.patient.bloodGroup ? (
                        <span className="font-semibold text-rose-700">{historyItem.patient.bloodGroup}</span>
                      ) : null}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-4">
                {/* Payment Summary */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
                    <p className="text-[11px] text-muted-foreground">Consultation fee</p>
                    <p className="text-sm font-bold tabular-nums">{formatBdt(historyItem.payment.fee)}</p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
                    <p className="text-[11px] text-muted-foreground">Paid</p>
                    <p className="text-sm font-bold tabular-nums text-emerald-700">
                      {formatBdt(historyItem.payment.amountPaid)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
                    <p className="text-[11px] text-muted-foreground">Balance due</p>
                    <p className="text-sm font-bold tabular-nums text-rose-700">
                      {formatBdt(historyItem.payment.balanceDue)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
                    <p className="text-[11px] text-muted-foreground">Payment status</p>
                    <p className="text-sm font-bold">{historyItem.payment.status}</p>
                  </div>
                </div>

                {/* Requirement */}
                <div className="rounded-lg border border-border bg-secondary/30 p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Patient requirement &amp; symptoms ({historyItem.serviceType})
                  </p>
                  <p className="mt-1.5 text-sm text-foreground">
                    {historyItem.reason?.trim() || historyItem.symptoms?.trim() || "No requirement note provided."}
                  </p>
                </div>

                {/* Clinical Alerts */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold text-foreground">Allergies &amp; flags</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge
                        className={
                          historyItem.patient.hasAllergyAlert
                            ? "border-rose-200 bg-rose-50 text-rose-800"
                            : "border-border bg-secondary text-muted-foreground"
                        }
                        variant="outline"
                      >
                        Allergy: {historyItem.patient.allergies || "None recorded"}
                      </Badge>
                      <Badge variant="outline">DM: {historyItem.patient.diabetesStatus}</Badge>
                      <Badge variant="outline">HTN: {historyItem.patient.hypertensionStatus}</Badge>
                    </div>
                    {historyItem.patient.chronicConditions ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        <strong className="text-foreground">Chronic:</strong>{" "}
                        {historyItem.patient.chronicConditions}
                      </p>
                    ) : null}
                    {historyItem.patient.currentMedications ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <strong className="text-foreground">Current meds:</strong>{" "}
                        {historyItem.patient.currentMedications}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-lg border border-border p-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Activity className="size-3.5 text-emerald-700" />
                      Latest vitals
                    </p>
                    {historyItem.patient.latestVitals ? (
                      <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                        <span>BP: <strong>{historyItem.patient.latestVitals.bp ?? "—"}</strong></span>
                        <span>Pulse: <strong>{historyItem.patient.latestVitals.pulseBpm ? `${historyItem.patient.latestVitals.pulseBpm} bpm` : "—"}</strong></span>
                        <span>Temp: <strong>{historyItem.patient.latestVitals.temperatureC ? `${historyItem.patient.latestVitals.temperatureC}°C` : "—"}</strong></span>
                        <span>SpO₂: <strong>{historyItem.patient.latestVitals.oxygenSaturation ? `${historyItem.patient.latestVitals.oxygenSaturation}%` : "—"}</strong></span>
                        <span>Weight: <strong>{historyItem.patient.latestVitals.weightKg ? `${historyItem.patient.latestVitals.weightKg} kg` : "—"}</strong></span>
                        <span>BMI: <strong>{historyItem.patient.latestVitals.bmi ?? "—"}</strong></span>
                        <span className="col-span-2 text-[11px] text-muted-foreground">
                          Recorded: {historyItem.patient.latestVitals.recordedAtLabel}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">No vitals recorded yet.</p>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Recent Prescriptions */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Recent prescriptions ({historyItem.patient.totalPrescriptions})
                    </p>
                    {permissions.canViewClinical ? (
                      <Link
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                        href={`/admin/healthcare/patients/${historyItem.patient.id}`}
                      >
                        Open full clinical chart
                      </Link>
                    ) : null}
                  </div>
                  {historyItem.patient.recentPrescriptions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No previous prescriptions for this patient.</p>
                  ) : (
                    <div className="space-y-2">
                      {historyItem.patient.recentPrescriptions.map((rx) => (
                        <div
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                          key={rx.id}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold">{rx.code}</span>
                              <Badge variant="outline">v{rx.version}</Badge>
                              <Badge
                                className={
                                  rx.status === "SIGNED"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : "border-amber-200 bg-amber-50 text-amber-800"
                                }
                                variant="outline"
                              >
                                {rx.status === "SIGNED" ? "Published" : rx.status}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground">
                                {rx.dateLabel} · {rx.doctorName}
                              </span>
                            </div>
                            {rx.diagnosis ? (
                              <p className="text-xs font-medium text-foreground">{rx.diagnosis}</p>
                            ) : null}
                            {rx.medicinePreviews.length ? (
                              <div className="flex flex-wrap gap-1">
                                {rx.medicinePreviews.map((med, i) => (
                                  <span
                                    className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                                    key={`${rx.id}-m-${i}`}
                                  >
                                    {med}
                                  </span>
                                ))}
                                {rx.medicineCount > rx.medicinePreviews.length ? (
                                  <span className="text-[10px] text-muted-foreground">
                                    +{rx.medicineCount - rx.medicinePreviews.length} more
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Link
                              className="inline-flex h-7 items-center rounded-md border border-border bg-card px-2.5 text-xs font-medium hover:bg-secondary"
                              href={`/admin/healthcare/prescriptions/${rx.id}`}
                            >
                              Open
                            </Link>
                            <Link
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium hover:bg-secondary"
                              href={`/api/admin/healthcare/prescriptions/${rx.id}/pdf`}
                            >
                              <FileDown className="size-3" />
                              PDF
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter className="gap-2 pt-2">
                <Button onClick={() => setHistoryItem(null)} type="button" variant="outline">
                  Close
                </Button>
                {permissions.canConfirm && historyItem.status === "PENDING" ? (
                  historyItem.consultationMode === "ONLINE" ? (
                    <Button
                      className="bg-emerald-700 !text-white hover:bg-emerald-800"
                      onClick={() => {
                        const target = historyItem;
                        setHistoryItem(null);
                        openConfirmOnline(target);
                      }}
                      style={{ color: "#ffffff" }}
                      type="button"
                    >
                      <Check className="mr-1.5 size-4" />
                      Confirm online visit
                    </Button>
                  ) : (
                    <form action={`/api/admin/healthcare/appointments/${historyItem.id}/status`} method="post">
                      <input name="status" type="hidden" value="CONFIRMED" />
                      <input name="returnTo" type="hidden" value={queueReturnTo} />
                      <button
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-emerald-700 px-4 text-sm font-semibold !text-white hover:bg-emerald-800"
                        style={{ color: "#ffffff" }}
                        type="submit"
                      >
                        <Check className="size-4" />
                        Confirm appointment
                      </button>
                    </form>
                  )
                ) : permissions.canCreatePrescription && !historyItem.prescription ? (
                  <Link
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-teal-700 px-4 text-sm font-semibold !text-white hover:bg-teal-800"
                    href={`/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(historyItem.id)}`}
                    style={{ color: "#ffffff" }}
                  >
                    <Sparkles className="size-4" />
                    Write Prescription
                  </Link>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Confirm Online Appointment Dialog */}
      <Dialog onOpenChange={(open) => !open && setConfirmOnlineItem(null)} open={Boolean(confirmOnlineItem)}>
        <DialogContent className="max-w-md">
          {confirmOnlineItem ? (
            <form action={`/api/admin/healthcare/appointments/${confirmOnlineItem.id}/status`} method="post">
              <input name="status" type="hidden" value="CONFIRMED" />
              <input name="returnTo" type="hidden" value={queueReturnTo} />
              <DialogHeader>
                <DialogTitle>Confirm online consultation</DialogTitle>
                <DialogDescription>
                  {confirmOnlineItem.patient.name} ({confirmOnlineItem.code}) · {confirmOnlineItem.dateLabel} · {confirmOnlineItem.timeLabel}
                </DialogDescription>
              </DialogHeader>
              <div className="my-4 space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    Video meeting link (Zoom / Google Meet)
                  </span>
                  <Input
                    name="meetingUrl"
                    onChange={(event) => setMeetingUrl(event.target.value)}
                    placeholder="https://meet.google.com/..."
                    type="url"
                    value={meetingUrl}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    Instructions for patient (optional)
                  </span>
                  <textarea
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    name="meetingNotes"
                    onChange={(event) => setMeetingNotes(event.target.value)}
                    placeholder="Please keep your latest lab reports ready..."
                    rows={2}
                    value={meetingNotes}
                  />
                </label>
              </div>
              <DialogFooter className="gap-2">
                <Button onClick={() => setConfirmOnlineItem(null)} type="button" variant="outline">
                  Cancel
                </Button>
                <button
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-emerald-700 px-4 text-sm font-semibold !text-white hover:bg-emerald-800"
                  style={{ color: "#ffffff" }}
                  type="submit"
                >
                  <Check className="size-4" />
                  Confirm &amp; notify patient
                </button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
