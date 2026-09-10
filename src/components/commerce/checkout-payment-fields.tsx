"use client";

import { useState } from "react";
import type { PaymentGatewayProviderCode } from "@/lib/payments/gateway/config";

type CheckoutPaymentMethod = "CASH_ON_DELIVERY" | "MANUAL_PAYMENT" | "ONLINE_GATEWAY";

type CheckoutPaymentLabels = {
  paymentOption: string;
  cod: string;
  manualPayment: string;
  onlinePayment: string;
  manualChannel: string;
  bankTransfer: string;
  other: string;
  paymentReference: string;
  paymentReferencePlaceholder: string;
  codHint: string;
  manualHint: string;
  onlineHint: string;
};

export function CheckoutPaymentFields({
  canUseOnlineGateway,
  onlineProviders,
  labels,
}: {
  canUseOnlineGateway: boolean;
  onlineProviders: PaymentGatewayProviderCode[];
  labels: CheckoutPaymentLabels;
}) {
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("CASH_ON_DELIVERY");

  const paymentHint =
    paymentMethod === "MANUAL_PAYMENT"
      ? labels.manualHint
      : paymentMethod === "ONLINE_GATEWAY"
        ? labels.onlineHint
        : labels.codHint;

  return (
    <div className="commerce-checkout-payment-fields">
      <label className="commerce-checkout-field commerce-checkout-payment-option">
        <span>{labels.paymentOption}</span>
        <select
          name="paymentMethod"
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value as CheckoutPaymentMethod)}
        >
          <option value="CASH_ON_DELIVERY">{labels.cod}</option>
          <option value="MANUAL_PAYMENT">{labels.manualPayment}</option>
          {canUseOnlineGateway ? <option value="ONLINE_GATEWAY">{labels.onlinePayment}</option> : null}
        </select>
      </label>

      <p className="commerce-checkout-payment-hint" aria-live="polite">{paymentHint}</p>

      <div
        aria-hidden={paymentMethod !== "MANUAL_PAYMENT"}
        className="commerce-manual-payment-fields"
        hidden={paymentMethod !== "MANUAL_PAYMENT"}
      >
        <label className="commerce-checkout-field">
          <span>{labels.manualChannel}</span>
          <select defaultValue="BKASH" name="manualPaymentMethod">
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="ROCKET">Rocket</option>
            <option value="BANK_TRANSFER">{labels.bankTransfer}</option>
            <option value="OTHER">{labels.other}</option>
          </select>
        </label>
        <label className="commerce-checkout-field">
          <span>{labels.paymentReference}</span>
          <input name="manualPaymentReference" placeholder={labels.paymentReferencePlaceholder} />
        </label>
      </div>

      <div
        aria-hidden={paymentMethod !== "ONLINE_GATEWAY"}
        className="commerce-manual-payment-fields"
        hidden={paymentMethod !== "ONLINE_GATEWAY"}
      >
        <label className="commerce-checkout-field">
          <span>Online provider</span>
          <select defaultValue={onlineProviders[0]} name="gatewayProvider" required={paymentMethod === "ONLINE_GATEWAY"}>
            {onlineProviders.map((provider) => (
              <option key={provider} value={provider}>{provider === "BKASH" ? "bKash" : "SSLCOMMERZ"}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
