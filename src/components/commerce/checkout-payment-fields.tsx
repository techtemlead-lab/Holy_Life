"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, Check, Copy, CreditCard, ShieldCheck, Smartphone } from "lucide-react";
import { useOptionalCheckoutLive } from "@/components/commerce/checkout-interactive";
import {
  DEFAULT_MANUAL_PAYMENT_ACCOUNTS,
  type ManualPaymentAccountConfig,
} from "@/lib/finance/manual-accounts-config";
import type { ActiveCheckoutGateway } from "@/lib/payments/gateway/catalog";
import type { PaymentGatewayProviderCode } from "@/lib/payments/gateway/config";

type CheckoutPaymentMethod = "CASH_ON_DELIVERY" | "MANUAL_PAYMENT" | "ONLINE_GATEWAY";
type ManualChannel = "BKASH" | "NAGAD" | "ROCKET" | "BANK_TRANSFER";

type CheckoutPaymentLabels = {
  paymentOption: string;
  cod: string;
  onlinePayment: string;
  codHint: string;
  onlineHint: string;
};

const MANUAL_CHANNELS: Array<{
  value: ManualChannel;
  label: string;
  badge: string;
}> = [
  { value: "BKASH", label: "bKash", badge: "bK" },
  { value: "NAGAD", label: "Nagad", badge: "NG" },
  { value: "ROCKET", label: "Rocket", badge: "RK" },
  { value: "BANK_TRANSFER", label: "Bank", badge: "BNK" },
];

export function CheckoutPaymentFields({
  canUseOnlineGateway,
  onlineProviders,
  activeGateways = [],
  manualAccounts = DEFAULT_MANUAL_PAYMENT_ACCOUNTS,
  labels,
}: {
  canUseOnlineGateway: boolean;
  onlineProviders: PaymentGatewayProviderCode[];
  activeGateways?: ActiveCheckoutGateway[];
  manualAccounts?: ManualPaymentAccountConfig;
  labels: CheckoutPaymentLabels;
}) {
  const ctx = useOptionalCheckoutLive();

  const gatewayChoices = useMemo<ActiveCheckoutGateway[]>(() => {
    if (activeGateways.length > 0) return activeGateways;
    return onlineProviders.map((code) => ({
      provider: code === "BKASH" ? "bkash" : "sslcommerz",
      code,
      name: code === "BKASH" ? "bKash PGW" : "SSLCOMMERZ",
      shortCode: code === "BKASH" ? "bK" : "SSL",
      tagline: code === "BKASH" ? "bKash Wallet" : "Cards / MFS",
      mode: "sandbox",
      currencies: ["BDT"],
      isDefault: false,
      source: "env",
    }));
  }, [activeGateways, onlineProviders]);

  const manualEnabled = manualAccounts.enabled !== false;
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("CASH_ON_DELIVERY");
  const [manualMethod, setManualMethod] = useState<ManualChannel>("BKASH");
  const [manualTrxId, setManualTrxId] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string>(
    gatewayChoices[0]?.code ?? onlineProviders[0] ?? "",
  );

  useEffect(() => {
    ctx?.setPaymentMethod(paymentMethod);
  }, [ctx, paymentMethod]);

  useEffect(() => {
    const active = gatewayChoices.find((item) => item.code === selectedProvider);
    ctx?.setSelectedGatewayName(active?.name ?? null);
  }, [ctx, gatewayChoices, selectedProvider]);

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

  const paymentHint =
    paymentMethod === "ONLINE_GATEWAY"
      ? labels.onlineHint
      : paymentMethod === "MANUAL_PAYMENT"
        ? "Send the payable amount via bKash / Nagad / Rocket / Bank and enter your unique Transaction ID (TrxID)."
        : labels.codHint;

  const methodOptions: Array<{
    value: CheckoutPaymentMethod;
    title: string;
    subtitle: string;
    icon: typeof Banknote;
  }> = [
    {
      value: "CASH_ON_DELIVERY",
      title: labels.cod,
      subtitle: "Pay upon doorstep delivery",
      icon: Banknote,
    },
    ...(manualEnabled
      ? [
          {
            value: "MANUAL_PAYMENT" as const,
            title: "Manual Payment (bKash / Nagad)",
            subtitle: "Send money & submit unique TrxID",
            icon: Smartphone,
          },
        ]
      : []),
    ...(canUseOnlineGateway
      ? [
          {
            value: "ONLINE_GATEWAY" as const,
            title: gatewayChoices.length > 0 ? "Online Instant Payment" : labels.onlinePayment,
            subtitle:
              gatewayChoices.length > 0
                ? gatewayChoices.map((g) => g.name).join(", ")
                : "Instant gateway verification",
            icon: CreditCard,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {methodOptions.map((option) => {
          const IconComponent = option.icon;
          const isSelected = paymentMethod === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setPaymentMethod(option.value)}
              className={`rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? "border-teal-600 bg-teal-50/50 ring-2 ring-teal-600/20 dark:border-teal-500 dark:bg-teal-950/30"
                  : "border-border bg-card hover:border-teal-600/40 hover:bg-secondary/30"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <IconComponent className="size-4 text-teal-600 dark:text-teal-400" />
                <span
                  className={`flex size-4 items-center justify-center rounded-full border ${
                    isSelected
                      ? "border-teal-600 bg-teal-600"
                      : "border-muted-foreground/40 bg-background"
                  }`}
                >
                  {isSelected ? <Check className="size-2.5 text-white" /> : null}
                </span>
              </div>
              <strong className="mt-2 block text-xs font-semibold text-foreground">
                {option.title}
              </strong>
              <span className="mt-0.5 line-clamp-1 block text-[11px] text-muted-foreground">
                {option.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Keep accessible synchronized select for form submission & tests */}
      <label className="sr-only">
        <span>{labels.paymentOption}</span>
        <select
          name="paymentMethod"
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value as CheckoutPaymentMethod)}
        >
          <option value="CASH_ON_DELIVERY">{labels.cod}</option>
          {manualEnabled ? (
            <option value="MANUAL_PAYMENT">Manual Payment (bKash / Nagad / Rocket)</option>
          ) : null}
          {canUseOnlineGateway ? (
            <option value="ONLINE_GATEWAY">
              {gatewayChoices.length > 0
                ? `Online Instant Payment (${gatewayChoices.map((g) => g.name).join(", ")})`
                : labels.onlinePayment}
            </option>
          ) : null}
        </select>
      </label>

      <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {paymentHint}
      </p>

      {/* Manual Payment (bKash / Nagad / Rocket / Bank) TrxID Form */}
      {manualEnabled ? (
        <div
          aria-hidden={paymentMethod !== "MANUAL_PAYMENT"}
          className="space-y-3 rounded-xl border border-teal-200/80 bg-teal-50/40 p-4 dark:border-teal-900/60 dark:bg-teal-950/25"
          hidden={paymentMethod !== "MANUAL_PAYMENT"}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                <ShieldCheck className="size-3.5 text-teal-700 dark:text-teal-400" />
                Manual Mobile / Bank Payment Verification
              </strong>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                Admin verifies TrxID
              </span>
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
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              Receiving numbers can be configured by Admin in Payment Gateways settings. You can still submit your TrxID if you already paid.
            </div>
          )}

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-foreground">Select payment channel</span>
            <input name="manualPaymentMethod" type="hidden" value={manualMethod} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MANUAL_CHANNELS.map((channel) => {
                const active = manualMethod === channel.value;
                return (
                  <button
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                      active
                        ? "border-teal-700 bg-teal-700 !text-white"
                        : "border-border bg-card text-foreground hover:bg-secondary"
                    }`}
                    key={channel.value}
                    onClick={() => setManualMethod(channel.value)}
                    style={active ? { backgroundColor: "#0f766e", color: "#ffffff" } : undefined}
                    type="button"
                  >
                    <span className="font-mono text-[10px] opacity-85">{channel.badge}</span>
                    <span>{channel.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="form-field">
              <span>Transaction ID (TrxID) *</span>
              <input
                className="font-mono uppercase"
                disabled={paymentMethod !== "MANUAL_PAYMENT"}
                maxLength={120}
                minLength={4}
                name="manualPaymentReference"
                onChange={(event) => setManualTrxId(event.target.value.toUpperCase())}
                placeholder="e.g. BL78K2X9PQ"
                required={paymentMethod === "MANUAL_PAYMENT"}
                value={manualTrxId}
              />
              <small className="text-[10px] text-muted-foreground">
                Must be a unique {manualMethod === "BANK_TRANSFER" ? "bank reference" : `${manualMethod} TrxID`}. Duplicate IDs are rejected.
              </small>
            </label>
            <label className="form-field">
              <span>Sender number / note (optional)</span>
              <input
                disabled={paymentMethod !== "MANUAL_PAYMENT"}
                maxLength={300}
                name="manualPaymentNote"
                onChange={(event) => setManualNote(event.target.value)}
                placeholder="e.g. Sent from 017XXXXXXXX"
                value={manualNote}
              />
            </label>
          </div>
        </div>
      ) : null}

      <div
        aria-hidden={paymentMethod !== "ONLINE_GATEWAY"}
        className="space-y-2.5"
        hidden={paymentMethod !== "ONLINE_GATEWAY"}
      >
        <label className="sr-only">
          <span>Online provider</span>
          <select
            name="gatewayProvider"
            onChange={(event) => setSelectedProvider(event.target.value)}
            required={paymentMethod === "ONLINE_GATEWAY"}
            value={selectedProvider}
          >
            {gatewayChoices.map((gateway) => (
              <option key={gateway.code} value={gateway.code}>
                {gateway.name} ({gateway.mode === "live" ? "Live" : "Sandbox"})
              </option>
            ))}
          </select>
        </label>

        {gatewayChoices.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {gatewayChoices.map((gateway) => {
              const selected = selectedProvider === gateway.code;
              return (
                <button
                  key={gateway.code}
                  type="button"
                  onClick={() => setSelectedProvider(gateway.code)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? "border-teal-600 bg-teal-50/50 ring-2 ring-teal-600/20 dark:border-teal-500 dark:bg-teal-950/30"
                      : "border-border bg-card hover:border-teal-600/40 hover:bg-secondary/30"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                        {gateway.shortCode}
                      </span>
                      <strong className="truncate text-xs font-semibold text-foreground">
                        {gateway.name}
                      </strong>
                    </div>
                    <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {gateway.mode === "live" ? "Live" : "Sandbox"}
                    </span>
                  </div>
                  <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                    {gateway.tagline}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
