"use client";
/* eslint-disable @next/next/no-img-element */

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { formatMoney } from "@/lib/commerce/money";
import type { OrderTrackingLookupResult, TrackedOrderSummary } from "@/lib/commerce/queries";
import { orderStatusLabel } from "@/lib/commerce/status";
import { computeOrderTrackingProgress, normalizeOrderCode } from "@/lib/commerce/tracking";
import { cn } from "@/lib/utils";

type RecentOrderChip = {
  id: string;
  code: string;
  status: string;
  paymentStatus: string;
  grandTotal: string;
  currency: string;
  courierName: string | null;
  trackingNumber: string | null;
  createdAt: string;
  itemCount: number;
};

const STEP_ICONS = {
  PENDING: ClipboardCheck,
  CONFIRMED: CheckCircle2,
  PROCESSING: Package,
  SHIPPED: Truck,
  DELIVERED: PackageCheck,
} as const;

function formatDateTime(iso: string | null, isBn: boolean) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(isBn ? "bn-BD" : "en-BD", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDateOnly(iso: string | null, isBn: boolean) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(isBn ? "bn-BD" : "en-BD", {
      dateStyle: "medium",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function statusPillClasses(status: string): string {
  if (status === "DELIVERED") return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (status === "CANCELLED" || status === "REFUNDED") return "bg-rose-50 text-rose-800 border-rose-200";
  if (status === "SHIPPED") return "bg-sky-50 text-sky-800 border-sky-200";
  if (status === "PROCESSING" || status === "CONFIRMED") return "bg-teal-50 text-teal-800 border-teal-200";
  return "bg-amber-50 text-amber-800 border-amber-200";
}

function paymentLabel(status: string): string {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function OrderTracker({
  initialCode = "",
  initialPhone = "",
  initialResult = null,
  recentOrders = [],
  signedIn = false,
  isBn = false,
}: {
  initialCode?: string;
  initialPhone?: string;
  initialResult?: OrderTrackingLookupResult | null;
  recentOrders?: RecentOrderChip[];
  signedIn?: boolean;
  isBn?: boolean;
}) {
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OrderTrackingLookupResult | null>(initialResult);
  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    if (!initialResult || initialResult.ok) return null;
    if (initialResult.reason === "invalid_code") {
      return isBn
        ? "সঠিক অর্ডার কোড দিন (যেমন: HL-20261217-XXXXXX)।"
        : "Please enter a valid order code (e.g. HL-20261217-XXXXXX).";
    }
    if (initialResult.reason === "phone_required") {
      return isBn
        ? "অর্ডার ট্র্যাক করতে অর্ডার করার সময় দেওয়া ফোন নম্বর বা ইমেইল লিখুন।"
        : "Please enter the phone number or email used when placing this order.";
    }
    return isBn
      ? "এই অর্ডার কোড ও ফোন নম্বর/ইমেইলের সাথে কোনো অর্ডার পাওয়া যায়নি।"
      : "No order matched that order code and phone/email credential.";
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function runLookup(targetCode: string, targetPhone: string) {
    const normalized = normalizeOrderCode(targetCode);
    if (!normalized) {
      setErrorMessage(isBn ? "অর্ডার কোড লিখুন।" : "Please enter your order code.");
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const sp = new URLSearchParams({ code: normalized });
      if (targetPhone.trim()) sp.set("phone", targetPhone.trim());
      const response = await fetch(`/api/orders/track?${sp.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as
        | { ok: true; isOwner: boolean; order: TrackedOrderSummary }
        | { ok: false; reason: "invalid_code" | "phone_required" | "not_found"; error?: string };

      if (!response.ok || !payload.ok) {
        setResult(null);
        setErrorMessage(
          payload.ok
            ? null
            : payload.error ||
                (isBn
                  ? "অর্ডারটি খুঁজে পাওয়া যায়নি।"
                  : "Could not find an order matching those details."),
        );
      } else {
        setResult(payload);
        setErrorMessage(null);
        if (typeof window !== "undefined") {
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.set("code", normalized);
          if (targetPhone.trim()) nextUrl.searchParams.set("phone", targetPhone.trim());
          else nextUrl.searchParams.delete("phone");
          window.history.replaceState({}, "", nextUrl.toString());
        }
      }
    } catch {
      setErrorMessage(
        isBn
          ? "ট্র্যাকিং তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।"
          : "Unable to load tracking status right now. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runLookup(code, phone);
  }

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const trackedOrder = result && result.ok ? result.order : null;
  const progress = trackedOrder ? computeOrderTrackingProgress(trackedOrder.status) : null;

  const stepTimestamps: Record<string, string | null> = trackedOrder
    ? (() => {
        const byStatus = new Map<string, string>();
        for (const event of trackedOrder.statusHistory) {
          if (!byStatus.has(event.toStatus)) {
            byStatus.set(event.toStatus, event.createdAt);
          }
        }
        return {
          PENDING: trackedOrder.createdAt,
          CONFIRMED: trackedOrder.confirmedAt ?? byStatus.get("CONFIRMED") ?? null,
          PROCESSING: byStatus.get("PROCESSING") ?? null,
          SHIPPED: trackedOrder.shippedAt ?? byStatus.get("SHIPPED") ?? null,
          DELIVERED: trackedOrder.deliveredAt ?? byStatus.get("DELIVERED") ?? null,
        };
      })()
    : {};

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Header */}
      <div className="space-y-3 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D7E3DF] bg-[#F2F7F5] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0E5A4C]">
          <Truck className="size-3.5" />
          {isBn ? "লাইভ অর্ডার ট্র্যাকিং" : "Live Order Tracking"}
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-[#111A18] sm:text-4xl dark:text-white">
          {isBn ? "আপনার অর্ডার কোথায় আছে দেখুন" : "Track your medicine & product order"}
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-[#5B6A65] sm:text-base dark:text-slate-400">
          {isBn
            ? "অর্ডার কোড (যেমন HL-20261217-XXXXXX) ও ফোন নম্বর বা ইমেইল দিয়ে রিয়েল-টাইম ডেলিভারি স্ট্যাটাস এবং কুরিয়ার ট্র্যাকিং তথ্য দেখুন।"
            : "Enter your order code (e.g. HL-20261217-XXXXXX) and phone number or email to check live delivery progress and courier tracking details."}
        </p>
      </div>

      {/* Lookup Form */}
      <form
        className="rounded-2xl border border-[#E3DFD4] bg-[#FAF9F5] p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-card"
        onSubmit={handleSubmit}
      >
        <div className="grid gap-3.5 sm:grid-cols-12 sm:items-end">
          <div className="space-y-1.5 sm:col-span-5">
            <label
              className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor="track-order-code"
            >
              {isBn ? "অর্ডার কোড" : "Order code"}
            </label>
            <input
              autoComplete="off"
              className="h-11 w-full rounded-xl border border-[#D9D4C8] bg-white px-3.5 font-mono text-sm font-semibold uppercase text-[#111A18] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#0E5A4C] focus:outline-none focus:ring-2 focus:ring-[#0E5A4C]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              id="track-order-code"
              name="code"
              onChange={(event) => setCode(event.target.value)}
              placeholder="HL-20261217-XXXXXX"
              required
              value={code}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-4">
            <label
              className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor="track-order-phone"
            >
              {isBn ? "ফোন নম্বর বা ইমেইল" : "Phone or email"}
              {signedIn ? (
                <span className="ml-1 font-normal normal-case tracking-normal text-[#0E5A4C]">
                  ({isBn ? "নিজের অর্ডারে ঐচ্ছিক" : "optional for yours"})
                </span>
              ) : null}
            </label>
            <input
              autoComplete="username"
              className="h-11 w-full rounded-xl border border-[#D9D4C8] bg-white px-3.5 text-sm text-[#111A18] placeholder:text-slate-400 focus:border-[#0E5A4C] focus:outline-none focus:ring-2 focus:ring-[#0E5A4C]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              id="track-order-phone"
              name="phone"
              onChange={(event) => setPhone(event.target.value)}
              placeholder={isBn ? "01XXXXXXXXX বা ইমেইল" : "01XXXXXXXXX or email"}
              required={!signedIn}
              type="text"
              value={phone}
            />
          </div>

          <div className="sm:col-span-3">
            <button
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0C2E28] px-5 text-sm font-semibold text-white! shadow-xs transition hover:bg-[#0E5A4C] disabled:opacity-60"
              disabled={loading}
              style={{ color: "#ffffff" }}
              type="submit"
            >
              <Search className="size-4" />
              {loading
                ? isBn
                  ? "খোঁজা হচ্ছে..."
                  : "Tracking..."
                : isBn
                  ? "ট্র্যাক করুন"
                  : "Track order"}
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        ) : null}
      </form>

      {/* Signed-in user recent orders quick picker */}
      {signedIn && recentOrders.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
              {isBn ? "আপনার সাম্প্রতিক অর্ডারসমূহ" : "Your recent orders"}
            </h2>
            <Link
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E5A4C] hover:underline"
              href="/dashboard/shopping/orders"
            >
              {isBn ? "সব অর্ডার দেখুন" : "View all orders"}
              <ArrowRight className="size-3" />
            </Link>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {recentOrders.map((item) => {
              const isSelected = trackedOrder?.code === item.code;
              return (
                <button
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition",
                    isSelected
                      ? "border-[#0E5A4C] bg-[#F2F7F5] shadow-xs"
                      : "border-[#E3DFD4] bg-white hover:border-[#0E5A4C]/50 hover:bg-[#FAF9F5] dark:border-slate-800 dark:bg-card",
                  )}
                  key={item.id}
                  onClick={() => {
                    setCode(item.code);
                    void runLookup(item.code, phone);
                  }}
                  type="button"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs font-bold text-[#111A18] dark:text-white">
                      {item.code}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                        statusPillClasses(item.status),
                      )}
                    >
                      {orderStatusLabel(item.status as TrackedOrderSummary["status"])}
                    </span>
                  </div>
                  <div className="flex w-full items-center justify-between gap-2 text-[11px] text-[#5B6A65]">
                    <span>
                      {item.itemCount} {isBn ? "টি পণ্য" : item.itemCount === 1 ? "item" : "items"}
                    </span>
                    <span className="font-semibold tabular-nums text-[#111A18] dark:text-slate-200">
                      {formatMoney(item.grandTotal, item.currency)}
                    </span>
                  </div>
                  {item.trackingNumber ? (
                    <span className="truncate font-mono text-[10px] text-[#0E5A4C]">
                      {item.courierName ? `${item.courierName} · ` : ""}#{item.trackingNumber}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Tracked Order Result */}
      {trackedOrder && progress ? (
        <div className="space-y-5">
          {/* Summary Banner */}
          <div className="overflow-hidden rounded-2xl border border-[#E3DFD4] bg-white shadow-xs dark:border-slate-800 dark:bg-card">
            <div className="flex flex-col gap-4 border-b border-[#EFECE3] bg-[#FAF9F5] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/50">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-bold tracking-tight text-[#111A18] dark:text-white">
                    {trackedOrder.code}
                  </span>
                  <button
                    aria-label="Copy order code"
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D9D4C8] bg-white px-2 text-[11px] font-semibold text-[#3E4C47] transition hover:bg-slate-50"
                    onClick={() => void copyText("code", trackedOrder.code)}
                    type="button"
                  >
                    {copiedKey === "code" ? (
                      <>
                        <Check className="size-3 text-emerald-600" />
                        {isBn ? "কপি হয়েছে" : "Copied"}
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" />
                        {isBn ? "কপি" : "Copy"}
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-[#5B6A65] dark:text-slate-400">
                  {isBn ? "অর্ডার সময়:" : "Placed"} {formatDateTime(trackedOrder.createdAt, isBn)} ·{" "}
                  {trackedOrder.customerName}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold",
                    statusPillClasses(trackedOrder.status),
                  )}
                >
                  {orderStatusLabel(trackedOrder.status)}
                </span>
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                  {paymentLabel(trackedOrder.paymentStatus)}
                </span>
                <span className="ml-1 text-base font-bold tabular-nums text-[#111A18] dark:text-white">
                  {formatMoney(trackedOrder.grandTotal, trackedOrder.currency)}
                </span>
              </div>
            </div>

            {/* Stepper / Terminal State */}
            <div className="p-5 sm:p-6">
              {progress.isTerminalNegative ? (
                <div
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4",
                    trackedOrder.status === "CANCELLED"
                      ? "border-rose-200 bg-rose-50/80 text-rose-900"
                      : "border-sky-200 bg-sky-50/80 text-sky-900",
                  )}
                >
                  {trackedOrder.status === "CANCELLED" ? (
                    <XCircle className="mt-0.5 size-5 shrink-0 text-rose-600" />
                  ) : (
                    <RotateCcw className="mt-0.5 size-5 shrink-0 text-sky-600" />
                  )}
                  <div className="space-y-1 text-sm">
                    <p className="font-bold">
                      {trackedOrder.status === "CANCELLED"
                        ? isBn
                          ? "এই অর্ডারটি বাতিল করা হয়েছে"
                          : "This order was cancelled"
                        : isBn
                          ? "এই অর্ডারটির মূল্য ফেরত দেওয়া হয়েছে"
                          : "This order has been refunded"}
                    </p>
                    {trackedOrder.cancellationReason ? (
                      <p className="text-xs opacity-90">{trackedOrder.cancellationReason}</p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <ol className="grid grid-cols-1 gap-4 sm:grid-cols-5 sm:gap-2">
                  {progress.steps.map((step, index) => {
                    const Icon = STEP_ICONS[step.key];
                    const isCompleted = index < progress.currentIndex;
                    const isCurrent = index === progress.currentIndex;
                    const isReached = isCompleted || isCurrent;
                    const time = stepTimestamps[step.key];

                    return (
                      <li
                        className="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center"
                        key={step.key}
                      >
                        {index < progress.steps.length - 1 ? (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "hidden sm:block sm:absolute sm:left-[calc(50%+20px)] sm:right-[calc(-50%+20px)] sm:top-5 sm:h-0.5",
                              isCompleted ? "bg-[#0E5A4C]" : "bg-[#E3DFD4]",
                            )}
                          />
                        ) : null}
                        <span
                          className={cn(
                            "relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition",
                            isCompleted
                              ? "border-[#0E5A4C] bg-[#0E5A4C] text-white"
                              : isCurrent
                                ? "border-[#0E5A4C] bg-[#F2F7F5] text-[#0E5A4C] ring-4 ring-[#0E5A4C]/15"
                                : "border-[#E3DFD4] bg-white text-slate-400",
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 sm:mt-2">
                          <p
                            className={cn(
                              "text-xs font-semibold",
                              isReached ? "text-[#111A18] dark:text-white" : "text-slate-400",
                            )}
                          >
                            {isBn ? step.labelBn : step.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#5B6A65]">
                            {time
                              ? formatDateTime(time, isBn)
                              : isCurrent
                                ? isBn
                                  ? "চলমান"
                                  : "In progress"
                                : isBn
                                  ? "অপেক্ষমাণ"
                                  : "Pending"}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Courier & Delivery Info */}
            <div className="grid gap-4 border-t border-[#EFECE3] bg-[#FAF9F5]/60 p-5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/30">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5B6A65]">
                  <Truck className="size-3.5 text-[#0E5A4C]" />
                  {isBn ? "কুরিয়ার ও ট্র্যাকিং" : "Courier & Tracking"}
                </p>
                {trackedOrder.courierName || trackedOrder.trackingNumber ? (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#111A18] dark:text-white">
                      {trackedOrder.courierName || (isBn ? "কুরিয়ার নির্ধারিত" : "Assigned courier")}
                    </p>
                    {trackedOrder.trackingNumber ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#0E5A4C] ring-1 ring-[#D7E3DF]">
                          {trackedOrder.trackingNumber}
                        </span>
                        <button
                          className="inline-flex h-6 items-center gap-1 rounded border border-[#D9D4C8] bg-white px-1.5 text-[10px] font-semibold text-[#3E4C47] hover:bg-slate-50"
                          onClick={() =>
                            void copyText("tracking", trackedOrder.trackingNumber ?? "")
                          }
                          type="button"
                        >
                          {copiedKey === "tracking" ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                      </div>
                    ) : null}
                    {trackedOrder.trackingUrl ? (
                      <a
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E5A4C] hover:underline"
                        href={trackedOrder.trackingUrl}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {isBn ? "কুরিয়ার সাইটে ট্র্যাক করুন" : "Track on courier site"}
                        <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-[#5B6A65]">
                    {isBn
                      ? "অর্ডারটি পাঠানো হলে কুরিয়ার ও ট্র্যাকিং নম্বর এখানে দেখা যাবে।"
                      : "Courier & tracking number will appear here once dispatched."}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5B6A65]">
                  <CalendarClock className="size-3.5 text-[#0E5A4C]" />
                  {isBn ? "সম্ভাব্য ডেলিভারি" : "Estimated delivery"}
                </p>
                <p className="text-sm font-bold text-[#111A18] dark:text-white">
                  {trackedOrder.estimatedDeliveryAt
                    ? formatDateOnly(trackedOrder.estimatedDeliveryAt, isBn)
                    : trackedOrder.shippingMethod?.estimatedDays ||
                      (isBn ? "শিগগিরই জানানো হবে" : "To be confirmed")}
                </p>
                {trackedOrder.shippingMethod?.name ? (
                  <p className="text-xs text-[#5B6A65]">
                    {isBn && trackedOrder.shippingMethod.nameBn
                      ? trackedOrder.shippingMethod.nameBn
                      : trackedOrder.shippingMethod.name}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5B6A65]">
                  <MapPin className="size-3.5 text-[#0E5A4C]" />
                  {isBn ? "ডেলিভারি ঠিকানা" : "Destination"}
                </p>
                <p className="text-xs leading-relaxed text-[#111A18] dark:text-slate-200">
                  {trackedOrder.destinationSummary || (isBn ? "রেকর্ড করা হয়নি" : "On file")}
                </p>
              </div>
            </div>

            {result?.ok && result.isOwner ? (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EFECE3] bg-white px-5 py-3 dark:border-slate-800 dark:bg-card">
                <Link
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  href={`/dashboard/shopping/orders/invoice?code=${encodeURIComponent(trackedOrder.code)}`}
                >
                  <FileText className="size-3.5 text-slate-400" />
                  {isBn ? "ইনভয়েস" : "Invoice"}
                </Link>
                <Link
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C2E28] px-3.5 py-1.5 text-xs font-semibold text-white! hover:bg-[#0E5A4C]"
                  href={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(trackedOrder.code)}#tracking`}
                  style={{ color: "#ffffff" }}
                >
                  {isBn ? "সম্পূর্ণ অর্ডার বিস্তারিত" : "Full order details"}
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ) : null}
          </div>

          {/* Timeline + Items */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E3DFD4] bg-white p-5 shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-card">
              <h2 className="mb-4 text-sm font-bold text-[#111A18] dark:text-white">
                {isBn ? "ডেলিভারি আপডেট টাইমলাইন" : "Status history timeline"}
              </h2>
              <ol className="space-y-4">
                {[...trackedOrder.statusHistory].reverse().map((event, idx) => (
                  <li className="flex items-start gap-3" key={event.id}>
                    <span
                      className={cn(
                        "mt-1 size-2.5 shrink-0 rounded-full",
                        idx === 0 ? "bg-[#0E5A4C] ring-4 ring-[#0E5A4C]/15" : "bg-slate-300",
                      )}
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-xs font-bold text-[#111A18] dark:text-white">
                          {orderStatusLabel(event.toStatus as TrackedOrderSummary["status"])}
                        </strong>
                        <span className="text-[11px] text-[#5B6A65]">
                          {formatDateTime(event.createdAt, isBn)}
                        </span>
                      </div>
                      {event.note ? (
                        <p className="text-xs text-[#3E4C47] dark:text-slate-300">{event.note}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-[#E3DFD4] bg-white p-5 shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-card">
              <h2 className="mb-4 text-sm font-bold text-[#111A18] dark:text-white">
                {isBn ? "অর্ডারকৃত পণ্যসমূহ" : "Ordered items"} ({trackedOrder.items.length})
              </h2>
              <div className="divide-y divide-[#EFECE3] dark:divide-slate-800">
                {trackedOrder.items.map((item) => (
                  <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0" key={item.id}>
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E3DFD4] bg-[#FAF9F5]">
                      {item.imageUrl ? (
                        <img
                          alt={item.imageAlt ?? item.productName}
                          className="h-full w-full object-cover"
                          src={item.imageUrl}
                        />
                      ) : (
                        <Package className="size-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#111A18] dark:text-white">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-[#5B6A65]">
                        {item.variantName} · ×{item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-[#111A18] dark:text-white">
                      {formatMoney(item.lineTotal, trackedOrder.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
