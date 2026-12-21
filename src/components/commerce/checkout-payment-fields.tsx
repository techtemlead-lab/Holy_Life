"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, Check, CreditCard } from "lucide-react";
import { useOptionalCheckoutLive } from "@/components/commerce/checkout-interactive";
import type { ActiveCheckoutGateway } from "@/lib/payments/gateway/catalog";
import type { PaymentGatewayProviderCode } from "@/lib/payments/gateway/config";

type CheckoutPaymentMethod = "CASH_ON_DELIVERY" | "ONLINE_GATEWAY";

type CheckoutPaymentLabels = {
  paymentOption: string;
  cod: string;
  onlinePayment: string;
  codHint: string;
  onlineHint: string;
};

export function CheckoutPaymentFields({
  canUseOnlineGateway,
  onlineProviders,
  activeGateways = [],
  labels,
}: {
  canUseOnlineGateway: boolean;
  onlineProviders: PaymentGatewayProviderCode[];
  activeGateways?: ActiveCheckoutGateway[];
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

  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("CASH_ON_DELIVERY");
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

  const paymentHint =
    paymentMethod === "ONLINE_GATEWAY" ? labels.onlineHint : labels.codHint;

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
    <div className="commerce-checkout-payment-fields space-y-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {methodOptions.map((option) => {
          const IconComponent = option.icon;
          const isSelected = paymentMethod === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setPaymentMethod(option.value)}
              className={`checkout-select-card ${isSelected ? "is-selected" : ""}`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <IconComponent className="size-4 text-teal-600 dark:text-teal-400" />
                <span className={`checkout-radio-dot ${isSelected ? "is-selected" : ""}`}>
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
      <label className="sr-only commerce-checkout-field commerce-checkout-payment-option">
        <span>{labels.paymentOption}</span>
        <select
          name="paymentMethod"
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value as CheckoutPaymentMethod)}
        >
          <option value="CASH_ON_DELIVERY">{labels.cod}</option>
          {canUseOnlineGateway ? (
            <option value="ONLINE_GATEWAY">
              {gatewayChoices.length > 0
                ? `Online Instant Payment (${gatewayChoices.map((g) => g.name).join(", ")})`
                : labels.onlinePayment}
            </option>
          ) : null}
        </select>
      </label>

      <p className="commerce-checkout-payment-hint" aria-live="polite">
        {paymentHint}
      </p>

      <div
        aria-hidden={paymentMethod !== "ONLINE_GATEWAY"}
        className="commerce-manual-payment-fields space-y-2.5"
        hidden={paymentMethod !== "ONLINE_GATEWAY"}
      >
        <label className="sr-only commerce-checkout-field">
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
                  className={`checkout-select-card ${selected ? "is-selected" : ""}`}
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
