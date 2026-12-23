"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Copy, CreditCard, Lock, ShieldCheck, Smartphone } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import {
  DEFAULT_MANUAL_PAYMENT_ACCOUNTS,
  type ManualPaymentAccountConfig,
} from "@/lib/finance/manual-accounts-config";
import type { ActiveCheckoutGateway } from "@/lib/payments/gateway/catalog";
import type { PaymentGatewayProviderCode } from "@/lib/payments/gateway/config";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

type PayTab = "online" | "manual";
type ManualChannel = "BKASH" | "NAGAD" | "ROCKET" | "BANK_TRANSFER";

const MANUAL_CHANNELS: Array<{ value: ManualChannel; label: string; badge: string }> = [
  { value: "BKASH", label: "bKash", badge: "bK" },
  { value: "NAGAD", label: "Nagad", badge: "NG" },
  { value: "ROCKET", label: "Rocket", badge: "RK" },
  { value: "BANK_TRANSFER", label: "Bank", badge: "BNK" },
];

export type GatewayPayModalProps = {
  appointmentCode?: string;
  doctorName?: string;
  referenceCode?: string;
  subtitle?: string;
  modalTitle?: string;
  accountId: string;
  currency: string;
  amountDue: number;
  netPaid?: number;
  outstanding: number;
  pendingTotal: number;
  onlineProviders: PaymentGatewayProviderCode[];
  activeGateways?: ActiveCheckoutGateway[];
  manualAccounts?: ManualPaymentAccountConfig;
  onlineIdentityReady: boolean;
  defaultBilling: {
    addressLine1: string;
    city: string;
    district: string;
    postalCode: string;
  };
  returnTo: string;
  requestKeyPrefix: string;
  defaultOpen?: boolean;
  hideTrigger?: boolean;
  triggerLabel?: string;
  initiateAction?: string;
};

export function GatewayPayModal({
  appointmentCode,
  doctorName,
  referenceCode,
  subtitle,
  modalTitle = "Pay consultation fee",
  accountId,
  currency,
  amountDue,
  netPaid,
  outstanding,
  pendingTotal,
  onlineProviders,
  activeGateways = [],
  manualAccounts = DEFAULT_MANUAL_PAYMENT_ACCOUNTS,
  onlineIdentityReady,
  defaultBilling,
  returnTo,
  requestKeyPrefix,
  defaultOpen = false,
  hideTrigger = false,
  triggerLabel = "Pay",
  initiateAction = "/api/payments/gateway/initiate",
}: GatewayPayModalProps) {
  const gatewayOptions = useMemo<ActiveCheckoutGateway[]>(() => {
    if (activeGateways.length > 0) return activeGateways;
    return onlineProviders.map((code) => ({
      provider: code === "BKASH" ? "bkash" : "sslcommerz",
      code,
      name: code === "BKASH" ? "bKash PGW" : "SSLCommerz",
      shortCode: code === "BKASH" ? "bK" : "SSL",
      tagline: code === "BKASH" ? "Instant online" : "Cards / MFS",
      mode: "sandbox",
      currencies: ["BDT"],
      isDefault: false,
      source: "env",
    }));
  }, [activeGateways, onlineProviders]);

  const manualEnabled = manualAccounts.enabled !== false;
  const hasOnlineOptions = gatewayOptions.length > 0;
  const defaultTab: PayTab = hasOnlineOptions ? "online" : "manual";

  const initialCode = gatewayOptions[0]?.code ?? "";
  const mounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);
  const [open, setOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<PayTab>(defaultTab);
  const [selectedCode, setSelectedCode] = useState<string>(initialCode);
  const [manualMethod, setManualMethod] = useState<ManualChannel>("BKASH");
  const [manualTrxId, setManualTrxId] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    const onPageShow = () => setSubmitting(false);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const copyValue = (key: string, value: string) => {
    if (!value) return;
    void navigator.clipboard?.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    });
  };

  const receiverRows = [
    manualAccounts.bkashNumber
      ? { key: "bkash", label: `bKash (${manualAccounts.bkashType || "Personal"})`, value: manualAccounts.bkashNumber }
      : null,
    manualAccounts.nagadNumber
      ? { key: "nagad", label: `Nagad (${manualAccounts.nagadType || "Personal"})`, value: manualAccounts.nagadNumber }
      : null,
    manualAccounts.rocketNumber
      ? { key: "rocket", label: `Rocket (${manualAccounts.rocketType || "Personal"})`, value: manualAccounts.rocketNumber }
      : null,
  ].filter((row): row is { key: string; label: string; value: string } => Boolean(row));

  const displayRef = referenceCode ?? appointmentCode ?? "Payment";
  const displaySubtitle = subtitle ?? doctorName ?? "";
  const resolvedNetPaid =
    typeof netPaid === "number" ? netPaid : Math.max(0, Math.round((amountDue - outstanding) * 100) / 100);

  const selectedGateway =
    gatewayOptions.find((gw) => gw.code === selectedCode) ?? gatewayOptions[0] ?? null;
  const minimumOnlineAmount =
    selectedGateway?.provider === "bkash" || selectedGateway?.provider === "sslcommerz" ? 10 : 1;
  const supportsCurrency = selectedGateway
    ? selectedGateway.currencies.includes(currency) || currency === "BDT"
    : false;
  const availableToPay = Math.max(0, Math.round((outstanding - pendingTotal) * 100) / 100);
  const fullyCoveredByPending = outstanding > 0 && availableToPay <= 0;
  const canGatewayPay =
    Boolean(selectedGateway) &&
    !fullyCoveredByPending &&
    onlineIdentityReady &&
    availableToPay >= minimumOnlineAmount &&
    supportsCurrency;
  const formatAmt = (val: number) => `${currency} ${val.toFixed(2)}`;

  const providerFieldValue = selectedGateway
    ? selectedGateway.provider === "bkash"
      ? "BKASH"
      : selectedGateway.provider === "sslcommerz"
        ? "SSLCOMMERZ"
        : selectedGateway.code
    : "";

  return (
    <>
      {!hideTrigger ? (
        <button
          className={cn(
            buttonVariants({ size: "sm" }),
            "h-9 rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-colors hover:opacity-95",
          )}
          onClick={() => {
            setSelectedCode(initialCode);
            setActiveTab(defaultTab);
            setManualTrxId("");
            setSubmitting(false);
            setOpen(true);
          }}
          style={TEAL_BUTTON_STYLE}
          type="button"
        >
          {triggerLabel}
        </button>
      ) : null}

      {open && mounted
        ? createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
              <Card
                aria-label={`Pay for ${displayRef}`}
                aria-modal="true"
                className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border-border bg-card p-5 shadow-2xl sm:p-6"
                role="dialog"
              >
                <div className="mb-4 flex items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="min-w-0 space-y-1">
                    <span className="block truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {displaySubtitle ? `${displayRef} · ${displaySubtitle}` : displayRef}
                    </span>
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">
                      {modalTitle}
                    </h3>
                  </div>
                  <button
                    aria-label="Close payment modal"
                    className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "shrink-0")}
                    onClick={() => setOpen(false)}
                    type="button"
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>

                {/* Compact 3-column summary strip */}
                <div className="mb-4 grid grid-cols-3 gap-2.5 rounded-xl border border-border bg-secondary/40 p-3 sm:gap-4 sm:p-3.5">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-muted-foreground">Total due</span>
                    <strong className="mt-0.5 block truncate text-sm font-semibold tabular-nums text-foreground">
                      {formatAmt(amountDue)}
                    </strong>
                  </div>
                  <div className="min-w-0 border-l border-border pl-2.5 sm:pl-4">
                    <span className="block text-[11px] font-medium text-muted-foreground">Verified paid</span>
                    <strong className="mt-0.5 block truncate text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatAmt(resolvedNetPaid)}
                    </strong>
                  </div>
                  <div className="min-w-0 border-l border-border pl-2.5 sm:pl-4">
                    <span className="block text-[11px] font-medium text-muted-foreground">Payable now</span>
                    <strong className="mt-0.5 block truncate text-sm font-bold tabular-nums text-foreground">
                      {formatAmt(availableToPay)}
                    </strong>
                  </div>
                </div>

                {pendingTotal > 0 ? (
                  <Alert className="mb-4 border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    <div className="col-span-full space-y-1">
                      <strong className="block text-sm font-semibold">
                        Payment pending verification
                      </strong>
                      <p className="text-xs leading-relaxed">
                        {formatAmt(pendingTotal)} is already pending finance review. Remaining payable balance: {formatAmt(availableToPay)}.
                      </p>
                    </div>
                  </Alert>
                ) : null}

                {fullyCoveredByPending ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <Link
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      href="/dashboard/payments"
                    >
                      View payment status
                    </Link>
                    <button
                      className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                      onClick={() => setOpen(false)}
                      type="button"
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Payment Mode Switcher: Online Gateway vs Manual bKash/Nagad/Rocket */}
                    {hasOnlineOptions && manualEnabled ? (
                      <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/40 p-1">
                        <button
                          className={cn(
                            "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition",
                            activeTab === "manual"
                              ? "bg-teal-700 !text-white shadow-xs"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                          onClick={() => {
                            setActiveTab("manual");
                            setSubmitting(false);
                          }}
                          style={activeTab === "manual" ? TEAL_BUTTON_STYLE : undefined}
                          type="button"
                        >
                          <Smartphone className="size-3.5" />
                          <span>Manual (bKash / Nagad)</span>
                        </button>
                        <button
                          className={cn(
                            "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition",
                            activeTab === "online"
                              ? "bg-teal-700 !text-white shadow-xs"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                          onClick={() => {
                            setActiveTab("online");
                            setSubmitting(false);
                          }}
                          style={activeTab === "online" ? TEAL_BUTTON_STYLE : undefined}
                          type="button"
                        >
                          <CreditCard className="size-3.5" />
                          <span>Online Gateway</span>
                        </button>
                      </div>
                    ) : null}

                    {/* MANUAL PAYMENT TAB (bKash / Nagad / Rocket / Bank + Unique TrxID) */}
                    {manualEnabled && (activeTab === "manual" || !hasOnlineOptions) ? (
                      <form
                        action="/api/dashboard/payments/submit"
                        className="space-y-4 rounded-xl border border-teal-200/80 bg-teal-50/35 p-4 dark:border-teal-900/60 dark:bg-teal-950/20"
                        method="post"
                        onSubmit={() => setSubmitting(true)}
                      >
                        <input name="accountId" type="hidden" value={accountId} />
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input name="method" type="hidden" value={manualMethod} />

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                              <ShieldCheck className="size-4 text-teal-700 dark:text-teal-400" />
                              Manual Payment Verification
                            </h4>
                            <Badge variant="warning">Admin verifies TrxID</Badge>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {manualAccounts.instructions}
                          </p>
                        </div>

                        {receiverRows.length > 0 || manualAccounts.bankDetails ? (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {receiverRows.map((row) => (
                              <div
                                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
                                key={row.key}
                              >
                                <div className="min-w-0">
                                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {row.label}
                                  </span>
                                  <strong className="block truncate font-mono text-sm text-foreground">
                                    {row.value}
                                  </strong>
                                </div>
                                <button
                                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-secondary px-2 text-[11px] font-semibold text-foreground hover:bg-secondary/80"
                                  onClick={() => copyValue(row.key, row.value)}
                                  type="button"
                                >
                                  {copiedKey === row.key ? (
                                    <>
                                      <Check className="size-3 text-emerald-600" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="size-3" />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            ))}
                            {manualAccounts.bankDetails ? (
                              <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs sm:col-span-2">
                                <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  Bank Transfer
                                </span>
                                <p className="mt-0.5 whitespace-pre-line text-xs text-foreground">
                                  {manualAccounts.bankDetails}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        <div className="space-y-1.5">
                          <span className="block text-xs font-semibold text-foreground">
                            Payment channel
                          </span>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {MANUAL_CHANNELS.map((channel) => {
                              const active = manualMethod === channel.value;
                              return (
                                <button
                                  className={cn(
                                    "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition",
                                    active
                                      ? "border-teal-700 bg-teal-700 !text-white"
                                      : "border-border bg-card text-foreground hover:bg-secondary",
                                  )}
                                  key={channel.value}
                                  onClick={() => setManualMethod(channel.value)}
                                  style={active ? TEAL_BUTTON_STYLE : undefined}
                                  type="button"
                                >
                                  <span className="font-mono text-[10px] opacity-85">
                                    {channel.badge}
                                  </span>
                                  <span>{channel.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="form-field">
                            <span>Amount ({currency})</span>
                            <input
                              defaultValue={availableToPay.toFixed(2)}
                              max={availableToPay.toFixed(2)}
                              min="1"
                              name="amount"
                              required
                              step="0.01"
                              type="number"
                            />
                          </label>
                          <label className="form-field">
                            <span>Transaction ID (TrxID) *</span>
                            <input
                              className="font-mono uppercase"
                              maxLength={120}
                              minLength={4}
                              name="transactionReference"
                              onChange={(event) => setManualTrxId(event.target.value.toUpperCase())}
                              placeholder="e.g. BL78K2X9PQ"
                              required
                              value={manualTrxId}
                            />
                          </label>
                          <label className="form-field sm:col-span-2">
                            <span>Sender number / note (optional)</span>
                            <input
                              maxLength={500}
                              name="note"
                              placeholder="e.g. Sent from 017XXXXXXXX"
                            />
                          </label>
                        </div>

                        <p className="text-[11px] text-muted-foreground">
                          Every Transaction ID must be unique. Duplicate IDs are automatically rejected.
                        </p>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-10 px-4")}
                            onClick={() => setOpen(false)}
                            type="button"
                          >
                            Cancel
                          </button>
                          <button
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                            disabled={submitting}
                            style={TEAL_BUTTON_STYLE}
                            type="submit"
                          >
                            <Check className="size-4" />
                            <span>
                              {submitting ? "Submitting..." : "Submit TrxID for verification"}
                            </span>
                          </button>
                        </div>
                      </form>
                    ) : !hasOnlineOptions ? (
                      <div className="space-y-4">
                        <Alert>
                          <div className="col-span-full space-y-1.5">
                            <strong className="block text-sm font-semibold">
                              No online payment gateway is active yet
                            </strong>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              Please contact support or ask the clinic admin to activate a payment method.
                            </p>
                          </div>
                        </Alert>
                        <div className="flex justify-end">
                          <button
                            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                            onClick={() => setOpen(false)}
                            type="button"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    ) : selectedGateway ? (
                      <div className="space-y-4">
                        {/* Choose payment gateway cards */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold tracking-tight text-foreground">
                              Choose payment gateway
                            </h4>
                            <span className="text-[11px] font-medium text-muted-foreground">
                              {gatewayOptions.length} active option{gatewayOptions.length === 1 ? "" : "s"}
                            </span>
                          </div>

                          <div
                            aria-label="Choose payment gateway"
                            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                            role="radiogroup"
                          >
                            {gatewayOptions.map((gw) => {
                              const active = selectedGateway.code === gw.code;
                              return (
                                <button
                                  aria-checked={active}
                                  className={cn(
                                    "flex w-full flex-col items-start rounded-xl border p-3 text-left transition-all duration-150",
                                    active
                                      ? "border-teal-600 bg-teal-50/75 ring-1 ring-teal-600/25 dark:border-teal-400 dark:bg-teal-950/35 dark:ring-teal-400/25"
                                      : "border-border bg-card hover:border-zinc-400 hover:bg-secondary/35 dark:hover:border-zinc-600",
                                  )}
                                  key={gw.code}
                                  onClick={() => {
                                    setSelectedCode(gw.code);
                                    setSubmitting(false);
                                  }}
                                  role="radio"
                                  type="button"
                                >
                                  <div className="flex w-full items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span
                                        className={cn(
                                          "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border font-mono text-[11px] font-bold",
                                          active
                                            ? "border-teal-300 bg-teal-100 text-teal-900 dark:border-teal-700 dark:bg-teal-900/60 dark:text-teal-200"
                                            : "border-border bg-secondary text-foreground",
                                        )}
                                      >
                                        {gw.shortCode}
                                      </span>
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        <strong className="truncate text-sm font-semibold text-foreground">
                                          {gw.name}
                                        </strong>
                                        {gw.source === "doctor" ? (
                                          <span className="shrink-0 rounded bg-teal-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                                            Dr
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                    <span
                                      className={cn(
                                        "inline-flex size-4.5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                        active
                                          ? "border-teal-600 bg-teal-600 text-white dark:border-teal-400 dark:bg-teal-500"
                                          : "border-zinc-300 bg-background dark:border-zinc-600",
                                      )}
                                    >
                                      {active ? <Check className="size-3" strokeWidth={2.5} /> : null}
                                    </span>
                                  </div>
                                  <div className="mt-2 flex w-full items-center justify-between gap-2">
                                    <span className="truncate text-xs text-muted-foreground">
                                      {gw.tagline}
                                    </span>
                                    <Badge
                                      className="shrink-0 px-1.5 py-0 text-[10px]"
                                      variant={gw.mode === "live" ? "success" : "warning"}
                                    >
                                      {gw.mode === "live" ? "Live" : "Sandbox"}
                                    </Badge>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="gap-1.5" variant="secondary">
                            <ShieldCheck className="size-3.5 text-teal-600 dark:text-teal-400" />
                            {selectedGateway.provider === "bkash" ? (
                              <span>Verified via bKash Callback &amp; IPN Webhook</span>
                            ) : selectedGateway.provider === "sslcommerz" ? (
                              <span>Verified via SSLCommerz Success &amp; IPN Webhook</span>
                            ) : (
                              <span>Verified via {selectedGateway.name} Webhook &amp; Callback</span>
                            )}
                          </Badge>
                          <Badge variant={selectedGateway.mode === "live" ? "success" : "warning"}>
                            {selectedGateway.mode === "live" ? "Live" : "Sandbox"}
                          </Badge>
                          {selectedGateway.source === "doctor" ? (
                            <Badge variant="info">Doctor gateway</Badge>
                          ) : null}
                        </div>

                        {canGatewayPay ? (
                          <form
                            action={initiateAction}
                            className="space-y-4 rounded-xl border border-border bg-secondary/20 p-4"
                            method="post"
                            onSubmit={() => setSubmitting(true)}
                          >
                            {selectedGateway.provider === "bkash" ? (
                              <input name="provider" type="hidden" value="BKASH" />
                            ) : selectedGateway.provider === "sslcommerz" ? (
                              <input name="provider" type="hidden" value="SSLCOMMERZ" />
                            ) : (
                              <input name="provider" type="hidden" value={providerFieldValue} />
                            )}
                            <input name="accountId" type="hidden" value={accountId} />
                            <input
                              name="requestKey"
                              type="hidden"
                              value={`${requestKeyPrefix}:${selectedGateway.provider}`}
                            />
                            <input name="returnTo" type="hidden" value={returnTo} />

                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                              <label className="form-field">
                                <span>Amount ({currency})</span>
                                <input
                                  defaultValue={availableToPay.toFixed(2)}
                                  max={availableToPay.toFixed(2)}
                                  min={minimumOnlineAmount.toFixed(2)}
                                  name="amount"
                                  required
                                  step="0.01"
                                  type="number"
                                />
                              </label>
                              <label className="form-field">
                                <span>City</span>
                                <input
                                  defaultValue={defaultBilling.city}
                                  maxLength={80}
                                  name="city"
                                  required
                                />
                              </label>
                              <label className="form-field sm:col-span-2">
                                <span>Billing address</span>
                                <input
                                  defaultValue={defaultBilling.addressLine1}
                                  maxLength={120}
                                  name="addressLine1"
                                  required
                                />
                              </label>
                              <label className="form-field">
                                <span>District</span>
                                <input
                                  defaultValue={defaultBilling.district}
                                  maxLength={80}
                                  name="district"
                                />
                              </label>
                              <label className="form-field">
                                <span>Postal code</span>
                                <input
                                  defaultValue={defaultBilling.postalCode}
                                  maxLength={30}
                                  name="postalCode"
                                />
                              </label>
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                              <button
                                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-10 px-4")}
                                onClick={() => setOpen(false)}
                                type="button"
                              >
                                Cancel
                              </button>
                              <button
                                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                                disabled={submitting}
                                style={TEAL_BUTTON_STYLE}
                                type="submit"
                              >
                                <Lock className="size-4" />
                                <span>
                                  {submitting
                                    ? "Redirecting..."
                                    : `Pay ${currency} ${availableToPay.toFixed(2)} with ${selectedGateway.name}`}
                                </span>
                              </button>
                            </div>
                          </form>
                        ) : !onlineIdentityReady ? (
                          <Alert className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                            <div className="col-span-full flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-start gap-2.5">
                                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                <div className="space-y-1">
                                  <strong className="block text-sm font-semibold">
                                    Verified contact required
                                  </strong>
                                  <p className="text-xs leading-relaxed">
                                    Online {selectedGateway.name} checkout requires both a verified email address and a verified phone number on your profile.
                                  </p>
                                </div>
                              </div>
                              <Link
                                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}
                                href="/dashboard/profile"
                              >
                                Open profile
                              </Link>
                            </div>
                          </Alert>
                        ) : !supportsCurrency ? (
                          <Alert>
                            <div className="col-span-full space-y-1">
                              <strong className="block text-sm font-semibold">Currency not supported</strong>
                              <p className="text-xs text-muted-foreground">
                                {selectedGateway.name} does not support {currency} for this account. Please select another payment gateway.
                              </p>
                            </div>
                          </Alert>
                        ) : (
                          <Alert>
                            <div className="col-span-full space-y-1">
                              <strong className="block text-sm font-semibold">Below minimum amount</strong>
                              <p className="text-xs text-muted-foreground">
                                Minimum online payment for {selectedGateway.name} is {currency}{" "}
                                {minimumOnlineAmount.toFixed(2)}.
                              </p>
                            </div>
                          </Alert>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}
              </Card>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export const AppointmentPayModal = GatewayPayModal;
