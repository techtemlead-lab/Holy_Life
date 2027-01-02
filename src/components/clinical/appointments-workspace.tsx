"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileDown,
  FilePlus2,
  FileText,
  History,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Stethoscope,
  Video,
  X,
} from "lucide-react";
import { OnlineConfirmModal } from "@/components/appointments/online-confirm-modal";
import { PatientAvatar } from "@/components/clinical/patient-avatar";
import type { LiveNotificationWindowDetail } from "@/components/layout/notification-bell";
import { meetingPlatformLabel } from "@/lib/appointments/validation";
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
    accountId?: string | null;
    fee: number;
    amountPaid: number;
    balanceDue: number;
    status: "UNPAID" | "PARTIAL" | "PAID" | "REFUNDED";
    pendingVerification: boolean;
    canVerify?: boolean;
    canRecord?: boolean;
    latestSubmission?: {
      id: string;
      code: string;
      amount: number;
      methodLabel: string;
      transactionReference: string | null;
      note: string | null;
      status: "PENDING" | "VERIFIED" | "REJECTED" | "VOIDED";
    } | null;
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
    canVerifyPayment?: boolean;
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

const RECORD_PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "BKASH", label: "bKash" },
  { value: "NAGAD", label: "Nagad" },
  { value: "ROCKET", label: "Rocket" },
  { value: "BANK_TRANSFER", label: "Bank" },
] as const;

function formatBdt(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 0 })}`;
}

function statusBadgeStyle(status: AppointmentWorkspaceItem["status"]): {
  label: string;
  className: string;
  dotClass: string;
} {
  switch (status) {
    case "PENDING":
      return {
        label: "Pending",
        className:
          "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
        dotClass: "bg-amber-500",
      };
    case "CONFIRMED":
      return {
        label: "Confirmed",
        className:
          "border-sky-200/90 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200",
        dotClass: "bg-sky-500",
      };
    case "CHECKED_IN":
      return {
        label: "Checked In",
        className:
          "border-teal-200/90 bg-teal-50 text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-200",
        dotClass: "bg-teal-500",
      };
    case "IN_CONSULTATION":
      return {
        label: "In Visit",
        className:
          "border-indigo-200/90 bg-indigo-50 text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200",
        dotClass: "bg-indigo-500",
      };
    case "COMPLETED":
      return {
        label: "Completed",
        className:
          "border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        className:
          "border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200",
        dotClass: "bg-rose-500",
      };
    case "NO_SHOW":
      return {
        label: "No Show",
        className:
          "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
        dotClass: "bg-slate-400",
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
        "border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200",
    };
  }
  if (payment.pendingVerification) {
    return {
      label: `Review · ${formatBdt(payment.balanceDue || payment.fee)}`,
      className:
        "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
    };
  }
  if (payment.status === "PARTIAL") {
    return {
      label: `Partial · ${formatBdt(payment.amountPaid)} / ${formatBdt(payment.fee)}`,
      className:
        "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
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
        ? "border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  };
}

function resolveDisplayMethod(methodLabel: string, note?: string | null): string {
  const raw = methodLabel.trim();
  const key = raw.toLowerCase();
  if (key === "other" || key === "manual" || !raw) {
    const n = (note ?? "").toLowerCase();
    if (n.includes("shurjopay")) return "ShurjoPay";
    if (n.includes("sslcommerz")) return "SSLCommerz";
    if (n.includes("bkash")) return "bKash";
    if (n.includes("nagad")) return "Nagad";
    if (n.includes("rocket")) return "Rocket";
    if (n.includes("gateway") || n.includes("api")) return "Online";
    return "Manual";
  }
  return raw;
}

function methodBadgeStyle(methodLabel: string): string {
  const key = methodLabel.trim().toLowerCase();
  if (key.includes("bkash")) {
    return "border-pink-200 bg-pink-50 text-pink-800 dark:border-pink-900/60 dark:bg-pink-950/50 dark:text-pink-200";
  }
  if (key.includes("nagad")) {
    return "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-900/60 dark:bg-orange-950/50 dark:text-orange-200";
  }
  if (key.includes("rocket")) {
    return "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-900/60 dark:bg-purple-950/50 dark:text-purple-200";
  }
  if (key.includes("shurjopay") || key.includes("sslcommerz") || key.includes("online")) {
    return "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200";
  }
  if (key.includes("cash")) {
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200";
  }
  return "border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
}

function methodTextClass(methodLabel: string): string {
  const key = methodLabel.trim().toLowerCase();
  if (key.includes("bkash")) return "text-pink-700 dark:text-pink-300";
  if (key.includes("nagad")) return "text-orange-700 dark:text-orange-300";
  if (key.includes("rocket")) return "text-purple-700 dark:text-purple-300";
  if (key.includes("shurjopay") || key.includes("sslcommerz") || key.includes("online")) {
    return "text-sky-700 dark:text-sky-300";
  }
  if (key.includes("cash")) return "text-emerald-700 dark:text-emerald-300";
  return "text-muted-foreground";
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
  const [verifyModalItem, setVerifyModalItem] = useState<AppointmentWorkspaceItem | null>(null);
  const [paymentModalItem, setPaymentModalItem] = useState<AppointmentWorkspaceItem | null>(null);
  const [recordMethod, setRecordMethod] = useState<string>("CASH");
  const [copiedTrxId, setCopiedTrxId] = useState<string | null>(null);
  const [dismissedFlashKey, setDismissedFlashKey] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const flashKey = flash?.success ? `ok:${flash.success}` : flash?.error ? `err:${flash.error}` : null;
  const showSuccessFlash = Boolean(flash?.success && dismissedFlashKey !== flashKey);
  const showErrorFlash = Boolean(flash?.error && dismissedFlashKey !== flashKey);

  const handleCopyTrx = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTrxId(value);
      window.setTimeout(() => {
        setCopiedTrxId((prev) => (prev === value ? null : prev));
      }, 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    window.setTimeout(() => setIsRefreshing(false), 600);
  };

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
  const activeStatus = !filters.status && preset === "pending" ? "PENDING" : filters.status;

  return (
    <div className="w-full space-y-5 px-0 pb-12">
      {/* Real-Time New Appointment / Payment Notification Banner */}
      {liveAlert ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300/90 bg-emerald-50/95 px-4 py-3 text-emerald-950 shadow-sm dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-100"
          data-realtime-appointment-alert="true"
          role="status"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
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
                style={{ backgroundColor: "#047857", color: "#ffffff" }}
              >
                Open appointment
              </Link>
            ) : null}
            <Button
              aria-label="Dismiss live alert"
              className="size-8 rounded-lg p-0 text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200"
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

      {/* Elevated Page Header */}
      <div className="rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-emerald-50/45 p-5 shadow-2xs dark:to-emerald-950/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
              <Link className="transition hover:text-foreground" href="/admin">
                Admin
              </Link>
              <ChevronRight className="size-3 text-muted-foreground/60" />
              <span>Healthcare</span>
              <ChevronRight className="size-3 text-muted-foreground/60" />
              <span className="font-medium text-foreground">Appointments</span>
            </nav>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
                Appointment management
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
                </span>
                Live queue
              </span>
            </div>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Review patient requirements, verify manual payments, and manage consultations from one clean queue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Refresh queue"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-medium !leading-none text-foreground shadow-2xs transition hover:bg-secondary"
              onClick={handleManualRefresh}
              title="Refresh queue"
              type="button"
            >
              <RefreshCw className={`size-3.5 text-muted-foreground ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              href="/admin/healthcare/schedules"
            >
              <Calendar className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              Schedules
            </Link>
            {preset !== "pending" && permissions.canCreateAppointment ? (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold !text-white shadow-xs transition hover:opacity-95"
                href="/admin/healthcare/appointments/create"
                style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
              >
                <Plus className="size-4" />
                Add appointment
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* Dismissible Flash Alerts */}
      {showSuccessFlash ? (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/90 bg-emerald-50/90 px-4 py-2.5 text-emerald-950 shadow-2xs dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100"
          role="status"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-4" />
            </span>
            <p className="text-sm font-medium">{flash?.success}</p>
          </div>
          <button
            aria-label="Dismiss notification"
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-emerald-700 transition hover:bg-emerald-200/60 dark:text-emerald-300"
            onClick={() => setDismissedFlashKey(flashKey)}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}
      {showErrorFlash ? (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200/90 bg-rose-50/90 px-4 py-2.5 text-rose-950 shadow-2xs dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-100"
          role="alert"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-rose-600/15 text-rose-700 dark:text-rose-300">
              <AlertCircle className="size-4" />
            </span>
            <p className="text-sm font-medium">{flash?.error}</p>
          </div>
          <button
            aria-label="Dismiss error"
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-rose-700 transition hover:bg-rose-200/60 dark:text-rose-300"
            onClick={() => setDismissedFlashKey(flashKey)}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {/* Interactive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="flex items-center gap-3.5 rounded-xl border-border/80 p-4 shadow-2xs transition hover:border-teal-300/70 hover:shadow-xs">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
            <Calendar className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Today&apos;s queue
            </p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-foreground">
              {stats.todayQueue}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">Active bookings today</p>
          </div>
        </Card>

        <button
          className={`flex cursor-pointer items-center gap-3.5 rounded-xl border bg-card p-4 text-left shadow-2xs transition hover:border-amber-300 hover:shadow-xs ${
            activeStatus === "PENDING"
              ? "border-amber-400 ring-2 ring-amber-200/70 dark:ring-amber-900/50"
              : stats.pendingCount > 0
                ? "border-amber-200/90 dark:border-amber-900/60"
                : "border-border/80"
          }`}
          onClick={() => navigateWith({ status: activeStatus === "PENDING" ? "" : "PENDING" })}
          type="button"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Pending review
            </p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-foreground">
              {stats.pendingCount}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">Awaiting confirmation</p>
          </div>
        </button>

        <Card className="flex items-center gap-3.5 rounded-xl border-border/80 p-4 shadow-2xs transition hover:border-emerald-300/70 hover:shadow-xs">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CreditCard className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Paid &amp; verified
            </p>
            <div className="flex flex-wrap items-baseline gap-2">
              <p className="text-2xl font-bold leading-tight tabular-nums text-foreground">
                {stats.paidCount}
              </p>
              {stats.pendingVerificationCount > 0 ? (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                  {stats.pendingVerificationCount} review
                </span>
              ) : null}
            </div>
            <p className="truncate text-[11px] text-muted-foreground">
              {stats.pendingVerificationCount > 0
                ? "Payment TrxID waiting check"
                : "Verified in current list"}
            </p>
          </div>
        </Card>

        <button
          className={`flex cursor-pointer items-center gap-3.5 rounded-xl border bg-card p-4 text-left shadow-2xs transition hover:border-sky-300 hover:shadow-xs ${
            activeStatus === "COMPLETED"
              ? "border-sky-400 ring-2 ring-sky-200/70 dark:ring-sky-900/50"
              : "border-border/80"
          }`}
          onClick={() => navigateWith({ status: activeStatus === "COMPLETED" ? "" : "COMPLETED" })}
          type="button"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
            <CheckCircle2 className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Completed today
            </p>
            <p className="text-2xl font-bold leading-tight tabular-nums text-foreground">
              {stats.completedToday}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">Cleared visits</p>
          </div>
        </button>
      </div>

      {/* Unified Filter & Search Command Bar */}
      <Card className="space-y-3 rounded-xl border-border/80 p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            aria-label="Appointment status filter"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/65 p-1"
            role="tablist"
          >
            {STATUS_TABS.map((tab) => {
              const active =
                tab.value === ""
                  ? !filters.status && preset !== "pending"
                  : tab.value === "PENDING" && preset === "pending" && !filters.status
                    ? true
                    : filters.status === tab.value;
              return (
                <button
                  aria-selected={active}
                  className={
                    active
                      ? "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 !text-xs !font-semibold !leading-none !text-white shadow-xs transition"
                      : "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 !text-xs !font-medium !leading-none text-muted-foreground transition hover:bg-background/70 hover:text-foreground"
                  }
                  key={tab.value || "active"}
                  onClick={() => navigateWith({ status: tab.value })}
                  role="tab"
                  style={active ? { backgroundColor: "#0C2E28", color: "#ffffff" } : undefined}
                  type="button"
                >
                  <span>{tab.label}</span>
                  {tab.value === "PENDING" && stats.pendingCount > 0 ? (
                    <span
                      className={
                        active
                          ? "rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white"
                          : "rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      }
                    >
                      {stats.pendingCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div
            aria-label="Filter appointments by consultation mode"
            className="flex items-center gap-1 rounded-xl border border-border/80 bg-background p-1"
          >
            {MODE_TABS.map((tab) => {
              const active = filters.mode === tab.value;
              return (
                <button
                  className={
                    active
                      ? "inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 !text-xs !font-semibold !leading-none !text-white transition"
                      : "inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 !text-xs !font-medium !leading-none text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  }
                  key={tab.value || "all"}
                  onClick={() => navigateWith({ mode: tab.value })}
                  style={active ? { backgroundColor: "#047857", color: "#ffffff" } : undefined}
                  type="button"
                >
                  {tab.value === "ONLINE" ? <Video className="size-3" /> : null}
                  {tab.value === "OFFLINE" ? <MapPin className="size-3" /> : null}
                  <span>{tab.label}</span>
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
              className="h-9 rounded-lg border-border/90 bg-background pl-9 pr-8 text-xs sm:text-sm"
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search code, patient name, phone, or TrxID..."
              value={searchValue}
            />
            {searchValue ? (
              <button
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 inline-flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                onClick={() => {
                  setSearchValue("");
                  navigateWith({ q: "" });
                }}
                type="button"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <div className="lg:col-span-3">
            <Input
              aria-label="Filter by date"
              className="h-9 rounded-lg border-border/90 bg-background text-xs sm:text-sm"
              onChange={(event) => navigateWith({ date: event.target.value })}
              type="date"
              value={filters.date}
            />
          </div>

          {doctors.length > 1 ? (
            <div className="lg:col-span-2">
              <select
                aria-label="Filter by doctor"
                className="h-9 w-full rounded-lg border border-border/90 bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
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

          <div
            className={`flex items-center justify-end ${doctors.length > 1 ? "lg:col-span-2" : "lg:col-span-4"}`}
          >
            {hasActiveFilters ? (
              <Button
                className="h-9 w-full gap-1.5 rounded-lg !text-xs !font-medium !leading-none sm:w-auto"
                onClick={() => {
                  setSearchValue("");
                  router.replace(basePath, { scroll: false });
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                <X className="size-3.5" />
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Queue Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-bold tracking-tight text-foreground">{queueHeading}</h2>
          <Badge className="rounded-full bg-emerald-700/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800 hover:bg-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300" variant="secondary">
            {appointments.length}
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground">
          Showing payment status, requirement &amp; history
        </span>
      </div>

      {/* Appointments View (Desktop Table + Mobile Cards) */}
      {appointments.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 rounded-2xl border-dashed border-border p-12 text-center shadow-2xs">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <Calendar className="size-7" />
          </span>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">No appointments found</h3>
            <p className="max-w-md text-xs text-muted-foreground">
              {hasActiveFilters
                ? "Try clearing your active filters to see more appointments."
                : "New patient bookings will appear here instantly in real time."}
            </p>
          </div>
          {hasActiveFilters ? (
            <Button
              className="mt-1 h-8 rounded-lg !text-xs !font-medium !leading-none"
              onClick={() => {
                setSearchValue("");
                router.replace(basePath, { scroll: false });
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              Reset filters
            </Button>
          ) : null}
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden rounded-2xl border-border/80 shadow-xs lg:block">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/90 dark:bg-slate-900/60">
                  <TableRow className="border-border/80 hover:bg-transparent">
                    <TableHead className="w-[205px] py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Appointment &amp; slot
                    </TableHead>
                    <TableHead className="w-[235px] py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Patient
                    </TableHead>
                    <TableHead className="min-w-[215px] py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Consultation &amp; requirement
                    </TableHead>
                    <TableHead className="w-[255px] py-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Status &amp; payment
                    </TableHead>
                    <TableHead className="w-[225px] py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Action
                    </TableHead>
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
                      <TableRow
                        className="border-border/70 transition-colors hover:bg-slate-50/75 dark:hover:bg-slate-900/35"
                        data-appointment-card={item.code}
                        key={item.id}
                      >
                        {/* Slot Column */}
                        <TableCell className="py-4 align-top">
                          <div className="space-y-2">
                            <span className="block font-mono text-xs font-bold tracking-tight text-foreground">
                              {item.code}
                            </span>
                            <Badge
                              className={
                                item.consultationMode === "ONLINE"
                                  ? "border-sky-200/90 bg-sky-50 text-[10px] font-semibold text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200"
                                  : "border-emerald-200/90 bg-emerald-50 text-[10px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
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
                              <p className="font-semibold text-foreground">{item.dateLabel}</p>
                              <p className="inline-flex items-center gap-1">
                                <Clock className="size-3 text-muted-foreground/80" />
                                {item.timeLabel}
                              </p>
                            </div>
                            {item.consultationMode === "ONLINE" &&
                            ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(item.status) ? (
                              <Link
                                className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 !text-[11px] !font-semibold !text-white shadow-2xs transition hover:opacity-95"
                                href={`/consultation/${item.id}`}
                                style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                              >
                                <Video className="size-3" />
                                Start Video Call
                              </Link>
                            ) : null}
                            {item.meetingUrl ? (
                              <a
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-300"
                                href={item.meetingUrl}
                                rel="noreferrer"
                                target="_blank"
                              >
                                <Video className="size-3" />
                                Join {meetingPlatformLabel(item.meetingUrl)}
                                <ExternalLink className="size-2.5" />
                              </a>
                            ) : null}
                          </div>
                        </TableCell>

                        {/* Patient Column */}
                        <TableCell className="py-4 align-top">
                          <div className="flex items-start gap-3">
                            <PatientAvatar
                              linked={item.patient.portalLinked}
                              name={item.patient.name}
                              photoUrl={item.patient.photoUrl}
                              size="sm"
                            />
                            <div className="min-w-0 space-y-1">
                              <Link
                                className="block truncate text-sm font-semibold text-foreground transition hover:text-emerald-700"
                                href={`/admin/healthcare/patients/${item.patient.id}`}
                              >
                                {item.patient.name}
                              </Link>
                              <p className="font-mono text-[10px] text-muted-foreground">
                                {item.patient.patientCode}
                              </p>
                              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Phone className="size-3 text-muted-foreground/80" />
                                {item.patient.phone}
                              </p>
                              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                {item.patient.ageLabel ? (
                                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    {item.patient.ageLabel}
                                  </span>
                                ) : null}
                                {item.patient.genderLabel ? (
                                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    {item.patient.genderLabel}
                                  </span>
                                ) : null}
                                {item.patient.bloodGroup ? (
                                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                                    {item.patient.bloodGroup}
                                  </span>
                                ) : null}
                                {item.patient.hasAllergyAlert ? (
                                  <Badge className="h-4 border-rose-200 bg-rose-50 px-1 text-[9px] text-rose-800" variant="outline">
                                    Allergy
                                  </Badge>
                                ) : null}
                                {item.patient.diabetesStatus === "YES" ||
                                item.patient.diabetesStatus === "CONTROLLED" ? (
                                  <Badge className="h-4 border-amber-200 bg-amber-50 px-1 text-[9px] text-amber-800" variant="outline">
                                    DM
                                  </Badge>
                                ) : null}
                                {item.patient.hypertensionStatus === "YES" ||
                                item.patient.hypertensionStatus === "CONTROLLED" ? (
                                  <Badge className="h-4 border-sky-200 bg-sky-50 px-1 text-[9px] text-sky-800" variant="outline">
                                    HTN
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="pt-0.5 text-[10px] font-medium text-muted-foreground">
                                {item.patient.totalVisits} visits · {item.patient.totalPrescriptions} Rx
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        {/* Requirement Column */}
                        <TableCell className="py-4 align-top">
                          <div className="max-w-[340px] space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                                <Stethoscope className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                                {item.serviceType}
                              </span>
                              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                {item.doctorName}
                              </span>
                            </div>
                            {item.reason?.trim() || item.symptoms?.trim() ? (
                              <div className="rounded-lg border border-border/60 bg-secondary/35 px-2.5 py-2 text-xs leading-relaxed text-foreground">
                                <p className="line-clamp-2">
                                  {item.reason?.trim() || item.symptoms?.trim()}
                                </p>
                                {item.symptoms?.trim() &&
                                item.reason?.trim() &&
                                item.symptoms.trim() !== item.reason.trim() ? (
                                  <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">
                                    <strong className="text-foreground">Symptoms:</strong> {item.symptoms}
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              <p className="text-xs italic text-muted-foreground/80">
                                No additional notes provided
                              </p>
                            )}
                          </div>
                        </TableCell>

                        {/* Status & Payment Column */}
                        <TableCell className="py-4 align-top">
                          {(() => {
                            const submission = item.payment.latestSubmission;
                            const hasSubmissionMeta = Boolean(
                              submission && (submission.transactionReference || submission.note),
                            );
                            const displayMethod = submission
                              ? resolveDisplayMethod(submission.methodLabel, submission.note)
                              : "";
                            const canVerifyRow = Boolean(item.payment.canVerify ?? permissions.canVerifyPayment);
                            const canMarkPaidRow =
                              Boolean(item.payment.canRecord) &&
                              item.payment.balanceDue > 0 &&
                              item.status !== "CANCELLED" &&
                              !item.payment.pendingVerification;

                            return (
                              <div className="flex flex-col items-start gap-2">
                                {/* Line 1: Clean status & payment pills */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge className={`gap-1.5 text-[10.5px] font-semibold ${st.className}`} variant="outline">
                                    <span className={`size-1.5 rounded-full ${st.dotClass}`} />
                                    {st.label}
                                  </Badge>
                                  <Badge className={`text-[10.5px] font-semibold tabular-nums ${pay.className}`} variant="outline">
                                    <CreditCard className="mr-1 size-3" />
                                    {pay.label}
                                  </Badge>
                                </div>

                                {item.payment.pendingVerification && !hasSubmissionMeta ? (
                                  <Badge className="border-amber-300 bg-amber-100 text-[10px] font-semibold text-amber-900" variant="outline">
                                    Payment review
                                  </Badge>
                                ) : null}

                                {/* Line 2: Flat, borderless provider · TrxID row */}
                                {hasSubmissionMeta && submission ? (
                                  submission.status === "REJECTED" ? (
                                    <p className="inline-flex max-w-[235px] items-center gap-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                                      <span className="shrink-0 font-medium">Rejected</span>
                                      {submission.transactionReference ? (
                                        <>
                                          <span className="opacity-50">·</span>
                                          <code className="min-w-0 truncate font-mono text-[10.5px]">
                                            {submission.transactionReference}
                                          </code>
                                        </>
                                      ) : null}
                                    </p>
                                  ) : (
                                    <div className="flex max-w-[235px] items-center gap-1.5 text-[11px]">
                                      <span className={`shrink-0 font-semibold ${methodTextClass(displayMethod)}`}>
                                        {displayMethod}
                                      </span>
                                      {submission.transactionReference ? (
                                        <>
                                          <span className="text-muted-foreground/45">·</span>
                                          <code className="min-w-0 truncate font-mono text-[11px] font-semibold text-foreground">
                                            {submission.transactionReference}
                                          </code>
                                          <button
                                            aria-label="Copy TrxID"
                                            className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded !text-[10px] !leading-none text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                                            onClick={() => handleCopyTrx(submission.transactionReference!)}
                                            title="Copy TrxID"
                                            type="button"
                                          >
                                            {copiedTrxId === submission.transactionReference ? (
                                              <Check className="size-3 text-emerald-700" />
                                            ) : (
                                              <Copy className="size-3" />
                                            )}
                                          </button>
                                        </>
                                      ) : submission.note ? (
                                        <>
                                          <span className="text-muted-foreground/45">·</span>
                                          <span className="min-w-0 truncate text-muted-foreground">
                                            {submission.note}
                                          </span>
                                        </>
                                      ) : null}
                                    </div>
                                  )
                                ) : null}

                                {/* Line 3: Single crisp contextual action */}
                                {submission?.status === "PENDING" && canVerifyRow ? (
                                  <button
                                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 !text-[11px] !font-semibold !leading-none !text-white transition hover:bg-emerald-800"
                                    onClick={() => setVerifyModalItem(item)}
                                    style={{ backgroundColor: "#047857", color: "#ffffff" }}
                                    type="button"
                                  >
                                    <CheckCircle2 className="size-3" />
                                    Verify payment
                                  </button>
                                ) : canMarkPaidRow ? (
                                  <button
                                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300/80 bg-emerald-50/70 px-2.5 !text-[11px] !font-semibold !leading-none text-emerald-800 transition hover:bg-emerald-100/80 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                                    onClick={() => {
                                      setRecordMethod("CASH");
                                      setPaymentModalItem(item);
                                    }}
                                    type="button"
                                  >
                                    <CheckCircle2 className="size-3" />
                                    Mark paid
                                  </button>
                                ) : null}
                              </div>
                            );
                          })()}
                        </TableCell>

                        {/* Action Column */}
                        <TableCell className="py-4 align-top text-right">
                          <div className="flex flex-col items-end gap-2">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {canConfirmRow ? (
                                item.consultationMode === "ONLINE" ? (
                                  <button
                                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 !text-[11px] !font-semibold !leading-none !text-white shadow-2xs transition hover:bg-emerald-800"
                                    onClick={() => setConfirmOnlineItem(item)}
                                    style={{ backgroundColor: "#047857", color: "#ffffff" }}
                                    type="button"
                                  >
                                    <Check className="size-3.5" />
                                    Confirm online
                                  </button>
                                ) : (
                                  <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                                    <input name="status" type="hidden" value="CONFIRMED" />
                                    <input name="returnTo" type="hidden" value={queueReturnTo} />
                                    <button
                                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 !text-[11px] !font-semibold !leading-none !text-white shadow-2xs transition hover:bg-emerald-800"
                                      style={{ backgroundColor: "#047857", color: "#ffffff" }}
                                      type="submit"
                                    >
                                      <Check className="size-3.5" />
                                      Confirm
                                    </button>
                                  </form>
                                )
                              ) : null}

                              {item.prescription ? (
                                <>
                                  <Link
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-900 shadow-2xs transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                                    href={`/admin/healthcare/prescriptions/${item.prescription.id}`}
                                  >
                                    <FileText className="size-3.5" />
                                    {item.prescription.status === "SIGNED" ? "Open Rx" : "Edit Draft"}
                                  </Link>
                                  <Link
                                    aria-label={`Download PDF ${item.prescription.code}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-foreground shadow-2xs transition hover:bg-secondary"
                                    href={`/api/admin/healthcare/prescriptions/${item.prescription.id}/pdf`}
                                  >
                                    <FileDown className="size-3.5" />
                                    PDF
                                  </Link>
                                </>
                              ) : canWriteRx ? (
                                <Link
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold !text-white shadow-2xs transition hover:opacity-95"
                                  href={`/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(item.id)}`}
                                  style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                                >
                                  <FilePlus2 className="size-3.5" />
                                  Write Rx
                                </Link>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <Button
                                className="h-7 gap-1 rounded-md px-2.5 !text-[11px] !font-medium !leading-none"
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
                                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2.5 !text-[11px] !font-semibold !leading-none text-foreground transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-950/40"
                                    type="submit"
                                  >
                                    <CheckCircle2 className="size-3 text-emerald-700" />
                                    Mark done
                                  </button>
                                </form>
                              ) : null}
                              <Link
                                className="inline-flex h-7 items-center gap-0.5 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                                href={`/admin/healthcare/appointments/${item.id}`}
                              >
                                Details
                                <ArrowUpRight className="size-3" />
                              </Link>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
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
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border-border/80 bg-card shadow-xs"
                  key={`m-${item.id}`}
                >
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-foreground">{item.code}</span>
                        <Badge
                          className={
                            item.consultationMode === "ONLINE"
                              ? "border-sky-200/90 bg-sky-50 text-[10px] font-semibold text-sky-800"
                              : "border-emerald-200/90 bg-emerald-50 text-[10px] font-semibold text-emerald-800"
                          }
                          variant="outline"
                        >
                          {item.consultationMode === "ONLINE"
                            ? "Online Video"
                            : `Queue serial #${item.serialNumber ?? "-"}`}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge className={`gap-1 text-[10px] font-semibold ${st.className}`} variant="outline">
                          <span className={`size-1.5 rounded-full ${st.dotClass}`} />
                          {st.label}
                        </Badge>
                        <Badge className={`text-[10px] font-semibold tabular-nums ${pay.className}`} variant="outline">
                          {pay.label}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <PatientAvatar
                        linked={item.patient.portalLinked}
                        name={item.patient.name}
                        photoUrl={item.patient.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">{item.patient.name}</p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="size-3" />
                          {item.dateLabel} · {item.timeLabel}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-secondary/35 p-3 text-xs">
                      <p className="font-semibold text-foreground">{item.serviceType}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {item.reason?.trim() || item.symptoms?.trim() || "No requirement note provided."}
                      </p>
                    </div>

                    {item.payment.latestSubmission &&
                    (item.payment.latestSubmission.transactionReference || item.payment.latestSubmission.note) ? (
                      (() => {
                        const sub = item.payment.latestSubmission!;
                        const subMethod = resolveDisplayMethod(sub.methodLabel, sub.note);
                        const canVerifyMobile = Boolean(item.payment.canVerify ?? permissions.canVerifyPayment);
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`shrink-0 font-semibold ${
                                  sub.status === "REJECTED" ? "text-rose-700" : methodTextClass(subMethod)
                                }`}
                              >
                                {sub.status === "REJECTED" ? "Rejected" : subMethod}
                              </span>
                              {sub.transactionReference ? (
                                <>
                                  <span className="text-muted-foreground/45">·</span>
                                  <code className="min-w-0 truncate font-mono text-[11px] font-semibold text-foreground">
                                    {sub.transactionReference}
                                  </code>
                                  <button
                                    aria-label="Copy TrxID"
                                    className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded !text-[10px] !leading-none text-muted-foreground hover:bg-secondary"
                                    onClick={() => handleCopyTrx(sub.transactionReference!)}
                                    type="button"
                                  >
                                    {copiedTrxId === sub.transactionReference ? (
                                      <Check className="size-3 text-emerald-700" />
                                    ) : (
                                      <Copy className="size-3" />
                                    )}
                                  </button>
                                </>
                              ) : null}
                            </div>
                            {sub.status === "PENDING" && canVerifyMobile ? (
                              <button
                                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-2.5 !text-[11px] !font-semibold !leading-none !text-white hover:bg-emerald-800"
                                onClick={() => setVerifyModalItem(item)}
                                style={{ backgroundColor: "#047857", color: "#ffffff" }}
                                type="button"
                              >
                                <CheckCircle2 className="size-3" />
                                Verify payment
                              </button>
                            ) : null}
                          </div>
                        );
                      })()
                    ) : null}

                    {item.payment.canRecord &&
                    item.payment.balanceDue > 0 &&
                    item.status !== "CANCELLED" &&
                    !item.payment.pendingVerification ? (
                      <button
                        className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-300/80 bg-emerald-50/70 px-3 !text-[11px] !font-semibold !leading-none text-emerald-800 transition hover:bg-emerald-100/80"
                        onClick={() => {
                          setRecordMethod("CASH");
                          setPaymentModalItem(item);
                        }}
                        type="button"
                      >
                        <CheckCircle2 className="size-3.5" />
                        Mark paid ({formatBdt(item.payment.balanceDue)})
                      </button>
                    ) : null}

                    {item.consultationMode === "ONLINE" &&
                    ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(item.status) ? (
                      <Link
                        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg px-3 !text-xs !font-semibold !text-white transition hover:opacity-95"
                        href={`/consultation/${item.id}`}
                        style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                      >
                        <Video className="size-3.5" />
                        Start Video Call
                      </Link>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-secondary/20 px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        className="h-8 gap-1 rounded-lg px-2.5 !text-[11px] !font-medium !leading-none"
                        onClick={() => setHistoryItem(item)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <History className="size-3" />
                        History
                      </Button>
                      <Link
                        className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-border bg-card px-2.5 text-[11px] font-medium"
                        href={`/admin/healthcare/appointments/${item.id}`}
                      >
                        Details
                        <ArrowUpRight className="size-3" />
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canConfirmRow ? (
                        item.consultationMode === "ONLINE" ? (
                          <button
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 !text-[11px] !font-semibold !leading-none !text-white"
                            onClick={() => setConfirmOnlineItem(item)}
                            style={{ backgroundColor: "#047857", color: "#ffffff" }}
                            type="button"
                          >
                            Confirm online
                          </button>
                        ) : (
                          <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                            <input name="status" type="hidden" value="CONFIRMED" />
                            <input name="returnTo" type="hidden" value={queueReturnTo} />
                            <button
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 !text-[11px] !font-semibold !leading-none !text-white"
                              style={{ backgroundColor: "#047857", color: "#ffffff" }}
                              type="submit"
                            >
                              Confirm
                            </button>
                          </form>
                        )
                      ) : null}
                      {item.prescription ? (
                        <Link
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-900"
                          href={`/admin/healthcare/prescriptions/${item.prescription.id}`}
                        >
                          {item.prescription.status === "SIGNED" ? "Open Rx" : "Edit Draft"}
                        </Link>
                      ) : canWriteRx ? (
                        <Link
                          className="inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[11px] font-semibold !text-white"
                          href={`/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(item.id)}`}
                          style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                        >
                          Write Rx
                        </Link>
                      ) : null}
                      {canMarkDone ? (
                        <form action={`/api/admin/healthcare/appointments/${item.id}/status`} method="post">
                          <input name="status" type="hidden" value="COMPLETED" />
                          <input name="returnTo" type="hidden" value={queueReturnTo} />
                          <button
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border bg-card px-2.5 !text-[11px] !font-semibold !leading-none"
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
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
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
                  <div className="rounded-xl border border-border bg-secondary/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Consultation fee</p>
                    <p className="text-sm font-bold tabular-nums">{formatBdt(historyItem.payment.fee)}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300">Paid</p>
                    <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatBdt(historyItem.payment.amountPaid)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3 dark:border-rose-900/50 dark:bg-rose-950/20">
                    <p className="text-[11px] text-rose-800/80 dark:text-rose-300">Balance due</p>
                    <p className="text-sm font-bold tabular-nums text-rose-700 dark:text-rose-300">
                      {formatBdt(historyItem.payment.balanceDue)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Payment status</p>
                    <p className="text-sm font-bold">{historyItem.payment.status}</p>
                  </div>
                </div>

                {/* Manual Payment TrxID & Verification */}
                {historyItem.payment.latestSubmission &&
                (historyItem.payment.latestSubmission.transactionReference || historyItem.payment.latestSubmission.note) ? (
                  <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/30">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${methodBadgeStyle(resolveDisplayMethod(historyItem.payment.latestSubmission.methodLabel, historyItem.payment.latestSubmission.note))}`}
                        >
                          {resolveDisplayMethod(historyItem.payment.latestSubmission.methodLabel, historyItem.payment.latestSubmission.note)}
                        </span>
                        <Badge variant="outline">{historyItem.payment.latestSubmission.status}</Badge>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-foreground">
                        {formatBdt(historyItem.payment.latestSubmission.amount)}
                      </span>
                    </div>
                    {historyItem.payment.latestSubmission.transactionReference ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-background px-2.5 py-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase text-muted-foreground">TrxID</span>
                          <code className="break-all font-mono text-xs font-bold text-foreground">
                            {historyItem.payment.latestSubmission.transactionReference}
                          </code>
                        </div>
                        <button
                          aria-label="Copy TrxID"
                          className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded border border-border bg-card px-2 text-[10px] font-medium text-muted-foreground hover:bg-secondary"
                          onClick={() => handleCopyTrx(historyItem.payment.latestSubmission!.transactionReference!)}
                          type="button"
                        >
                          {copiedTrxId === historyItem.payment.latestSubmission.transactionReference ? (
                            <Check className="size-3 text-emerald-700" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                          <span>{copiedTrxId === historyItem.payment.latestSubmission.transactionReference ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    ) : null}
                    {historyItem.payment.latestSubmission.note ? (
                      <p className="text-xs text-muted-foreground">
                        {historyItem.payment.latestSubmission.note}
                      </p>
                    ) : null}
                    {historyItem.payment.latestSubmission.status === "PENDING" &&
                    (historyItem.payment.canVerify ?? permissions.canVerifyPayment) ? (
                      <form
                        action={`/api/admin/finance/transactions/${historyItem.payment.latestSubmission.id}/review`}
                        className="flex flex-wrap items-center gap-2 pt-1"
                        method="post"
                      >
                        <input name="returnTo" type="hidden" value={queueReturnTo} />
                        <Input
                          className="h-8 max-w-xs flex-1 rounded-lg text-xs"
                          maxLength={500}
                          name="note"
                          placeholder="Verification note (optional)"
                        />
                        <button
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 !text-xs !font-semibold !leading-none !text-white hover:bg-emerald-800"
                          name="status"
                          style={{ backgroundColor: "#047857", color: "#ffffff" }}
                          type="submit"
                          value="VERIFIED"
                        >
                          <Check className="size-3.5" />
                          Verify &amp; Mark Paid
                        </button>
                        <button
                          className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-rose-200 bg-background px-3 !text-xs !font-semibold !leading-none text-rose-700 hover:bg-rose-50"
                          name="status"
                          type="submit"
                          value="REJECTED"
                        >
                          Reject
                        </button>
                      </form>
                    ) : null}
                  </div>
                ) : null}

                {historyItem.payment.canRecord &&
                historyItem.payment.balanceDue > 0 &&
                historyItem.status !== "CANCELLED" &&
                !historyItem.payment.pendingVerification ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-emerald-950 dark:text-emerald-200">
                      Balance due: <strong className="tabular-nums">{formatBdt(historyItem.payment.balanceDue)}</strong>
                    </span>
                    <button
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold !text-white hover:bg-emerald-800"
                      onClick={() => {
                        const target = historyItem;
                        setHistoryItem(null);
                        setRecordMethod("CASH");
                        setPaymentModalItem(target);
                      }}
                      style={{ backgroundColor: "#047857", color: "#ffffff" }}
                      type="button"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Update payment / Mark paid
                    </button>
                  </div>
                ) : null}

                {/* Requirement */}
                <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Patient requirement &amp; symptoms ({historyItem.serviceType})
                  </p>
                  <p className="mt-1.5 text-sm text-foreground">
                    {historyItem.reason?.trim() || historyItem.symptoms?.trim() || "No requirement note provided."}
                  </p>
                </div>

                {/* Clinical Alerts */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-border p-3.5">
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

                  <div className="rounded-xl border border-border p-3.5">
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
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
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
                    <button
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-semibold !text-white hover:bg-emerald-800"
                      onClick={() => {
                        const target = historyItem;
                        setHistoryItem(null);
                        setConfirmOnlineItem(target);
                      }}
                      style={{ backgroundColor: "#047857", color: "#ffffff" }}
                      type="button"
                    >
                      <Check className="size-4" />
                      Confirm online visit
                    </button>
                  ) : (
                    <form action={`/api/admin/healthcare/appointments/${historyItem.id}/status`} method="post">
                      <input name="status" type="hidden" value="CONFIRMED" />
                      <input name="returnTo" type="hidden" value={queueReturnTo} />
                      <button
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-semibold !text-white hover:bg-emerald-800"
                        style={{ backgroundColor: "#047857", color: "#ffffff" }}
                        type="submit"
                      >
                        <Check className="size-4" />
                        Confirm appointment
                      </button>
                    </form>
                  )
                ) : permissions.canCreatePrescription && !historyItem.prescription ? (
                  <Link
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold !text-white hover:opacity-95"
                    href={`/admin/healthcare/prescriptions/library?appointmentId=${encodeURIComponent(historyItem.id)}`}
                    style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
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

      {/* Verify Manual Payment Dialog */}
      <Dialog onOpenChange={(open) => !open && setVerifyModalItem(null)} open={Boolean(verifyModalItem)}>
        <DialogContent className="max-w-md rounded-2xl">
          {verifyModalItem && verifyModalItem.payment.latestSubmission ? (
            (() => {
              const sub = verifyModalItem.payment.latestSubmission!;
              const displayMethod = resolveDisplayMethod(sub.methodLabel, sub.note);
              return (
                <>
                  <DialogHeader>
                    <DialogTitle>Verify manual payment</DialogTitle>
                    <DialogDescription>
                      Confirm the submitted TrxID for{" "}
                      <span className="font-mono font-semibold text-foreground">{verifyModalItem.code}</span>{" "}
                      · {verifyModalItem.patient.name}
                    </DialogDescription>
                  </DialogHeader>

                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/80 bg-secondary/35 p-3.5 text-xs">
                    <div>
                      <span className="block text-[10.5px] font-medium text-muted-foreground">Method</span>
                      <span className={`mt-0.5 inline-block text-sm font-bold ${methodTextClass(displayMethod)}`}>
                        {displayMethod}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10.5px] font-medium text-muted-foreground">Amount</span>
                      <strong className="mt-0.5 block text-sm font-bold tabular-nums text-foreground">
                        {formatBdt(sub.amount)}
                      </strong>
                    </div>
                    <div className="col-span-2 border-t border-border/70 pt-2.5">
                      <span className="block text-[10.5px] font-medium text-muted-foreground">
                        Transaction ID (TrxID)
                      </span>
                      <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-background px-2.5 py-2 border border-border/70">
                        <code className="min-w-0 truncate font-mono text-sm font-bold text-foreground">
                          {sub.transactionReference || "Not provided"}
                        </code>
                        {sub.transactionReference ? (
                          <button
                            aria-label="Copy TrxID"
                            className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded border border-border bg-card px-2 !text-[10.5px] !font-medium !leading-none text-muted-foreground hover:bg-secondary hover:text-foreground"
                            onClick={() => handleCopyTrx(sub.transactionReference!)}
                            type="button"
                          >
                            {copiedTrxId === sub.transactionReference ? (
                              <Check className="size-3 text-emerald-700" />
                            ) : (
                              <Copy className="size-3" />
                            )}
                            <span>{copiedTrxId === sub.transactionReference ? "Copied" : "Copy"}</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="col-span-2 border-t border-border/70 pt-2.5">
                      <span className="block text-[10.5px] font-medium text-muted-foreground">
                        Sender / Note
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-foreground">
                        {sub.note || "Not provided"}
                      </p>
                    </div>
                  </div>

                  <form
                    action={`/api/admin/finance/transactions/${sub.id}/review`}
                    className="space-y-3.5"
                    method="post"
                  >
                    <input name="returnTo" type="hidden" value={queueReturnTo} />
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-foreground">
                        Verification note <span className="font-normal text-muted-foreground">(optional)</span>
                      </span>
                      <Input
                        className="rounded-lg"
                        maxLength={500}
                        name="note"
                        placeholder="e.g. Matched in merchant bKash statement"
                      />
                    </label>

                    <DialogFooter className="gap-2 pt-1">
                      <Button
                        className="rounded-lg !text-xs !font-medium !leading-none"
                        onClick={() => setVerifyModalItem(null)}
                        type="button"
                        variant="outline"
                      >
                        Cancel
                      </Button>
                      <button
                        className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-background px-4 !text-xs !font-semibold !leading-none text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                        name="status"
                        type="submit"
                        value="REJECTED"
                      >
                        Reject
                      </button>
                      <button
                        className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 !text-xs !font-semibold !leading-none !text-white transition hover:bg-emerald-800"
                        name="status"
                        style={{ backgroundColor: "#047857", color: "#ffffff" }}
                        type="submit"
                        value="VERIFIED"
                      >
                        <CheckCircle2 className="size-3.5" />
                        Verify &amp; Mark Paid
                      </button>
                    </DialogFooter>
                  </form>
                </>
              );
            })()
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Update Payment Status / Mark Paid Dialog */}
      <Dialog onOpenChange={(open) => !open && setPaymentModalItem(null)} open={Boolean(paymentModalItem)}>
        <DialogContent className="max-w-md rounded-2xl">
          {paymentModalItem ? (
            <>
              <DialogHeader>
                <DialogTitle>Update payment status</DialogTitle>
                <DialogDescription>
                  Record a received payment for{" "}
                  <span className="font-mono font-semibold text-foreground">{paymentModalItem.code}</span>{" "}
                  · {paymentModalItem.patient.name}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-border bg-secondary/40 p-2.5">
                  <p className="text-[10px] text-muted-foreground">Total fee</p>
                  <p className="font-bold tabular-nums">{formatBdt(paymentModalItem.payment.fee)}</p>
                </div>
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/25">
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-300">Paid</p>
                  <p className="font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
                    {formatBdt(paymentModalItem.payment.amountPaid)}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-2.5 dark:border-rose-900/50 dark:bg-rose-950/25">
                  <p className="text-[10px] text-rose-700 dark:text-rose-300">Due</p>
                  <p className="font-bold tabular-nums text-rose-800 dark:text-rose-200">
                    {formatBdt(paymentModalItem.payment.balanceDue)}
                  </p>
                </div>
              </div>

              <form action="/api/admin/finance/payments/record" className="space-y-3.5" method="post">
                <input name="returnTo" type="hidden" value={queueReturnTo} />
                <input name="type" type="hidden" value="PAYMENT" />
                <input name="method" type="hidden" value={recordMethod} />
                {paymentModalItem.payment.accountId ? (
                  <input name="accountId" type="hidden" value={paymentModalItem.payment.accountId} />
                ) : null}
                <input name="appointmentId" type="hidden" value={paymentModalItem.id} />

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">Payment method</span>
                  <div className="flex flex-wrap gap-1.5">
                    {RECORD_PAYMENT_METHODS.map((option) => {
                      const active = recordMethod === option.value;
                      return (
                        <button
                          className={
                            active
                              ? "cursor-pointer rounded-lg border border-emerald-700 bg-emerald-700 px-3 py-1.5 !text-xs !font-semibold !leading-none !text-white"
                              : "cursor-pointer rounded-lg border border-border bg-card px-3 py-1.5 !text-xs !font-medium !leading-none text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                          }
                          key={option.value}
                          onClick={() => setRecordMethod(option.value)}
                          style={active ? { backgroundColor: "#047857", color: "#ffffff" } : undefined}
                          type="button"
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-foreground">Amount received (BDT)</span>
                  <Input
                    className="rounded-lg"
                    defaultValue={paymentModalItem.payment.balanceDue}
                    min="1"
                    name="amount"
                    required
                    step="0.01"
                    type="number"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-foreground">
                    TrxID / receipt reference{" "}
                    <span className="font-normal text-muted-foreground">
                      {recordMethod === "CASH" ? "(optional)" : "(required for non-cash)"}
                    </span>
                  </span>
                  <Input
                    className="rounded-lg"
                    maxLength={160}
                    name="transactionReference"
                    placeholder={recordMethod === "CASH" ? "Optional chamber receipt #" : "e.g. BL78K2X9PQ"}
                    required={recordMethod !== "CASH"}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-foreground">Note (optional)</span>
                  <Input
                    className="rounded-lg"
                    maxLength={500}
                    name="note"
                    placeholder="Paid in chamber / sender phone"
                  />
                </label>

                <DialogFooter className="gap-2 pt-1">
                  <Button className="rounded-lg" onClick={() => setPaymentModalItem(null)} type="button" variant="outline">
                    Cancel
                  </Button>
                  <button
                    className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 !text-sm !font-semibold !leading-none !text-white hover:bg-emerald-800"
                    style={{ backgroundColor: "#047857", color: "#ffffff" }}
                    type="submit"
                  >
                    <CheckCircle2 className="size-4" />
                    Confirm &amp; Mark Paid
                  </button>
                </DialogFooter>
              </form>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {confirmOnlineItem ? (
        <OnlineConfirmModal
          appointmentCode={confirmOnlineItem.code}
          appointmentId={confirmOnlineItem.id}
          existingMeetingUrl={confirmOnlineItem.meetingUrl}
          onOpenChange={(open) => {
            if (!open) setConfirmOnlineItem(null);
          }}
          open={Boolean(confirmOnlineItem)}
          patientName={confirmOnlineItem.patient.name}
          returnTo={queueReturnTo}
        />
      ) : null}
    </div>
  );
}
