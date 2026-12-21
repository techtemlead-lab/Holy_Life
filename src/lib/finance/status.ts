export const PAYMENT_ACCOUNT_STATUSES = [
  "UNPAID",
  "PENDING_VERIFICATION",
  "PARTIAL",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const;

export type PaymentAccountStatusValue = (typeof PAYMENT_ACCOUNT_STATUSES)[number];

export type PaymentBalanceInput = {
  amountDue: number;
  openingPaidAmount?: number;
  openingRefundedAmount?: number;
  verifiedPayments?: number;
  verifiedRefunds?: number;
  pendingPayments?: number;
  rejectedPayments?: number;
};

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculatePaymentBalance(input: PaymentBalanceInput) {
  const amountDue = Math.max(0, money(input.amountDue));
  const grossPaid = money(
    Math.max(0, input.openingPaidAmount ?? 0) +
      Math.max(0, input.verifiedPayments ?? 0),
  );
  const refunded = money(
    Math.max(0, input.openingRefundedAmount ?? 0) +
      Math.max(0, input.verifiedRefunds ?? 0),
  );
  const netPaid = money(Math.max(0, grossPaid - refunded));
  const outstanding = money(Math.max(0, amountDue - netPaid));

  let status: PaymentAccountStatusValue = "UNPAID";

  if (grossPaid > 0 && refunded >= grossPaid) {
    status = "REFUNDED";
  } else if (amountDue === 0 || netPaid >= amountDue) {
    status = "PAID";
  } else if ((input.pendingPayments ?? 0) > 0) {
    status = "PENDING_VERIFICATION";
  } else if (netPaid > 0) {
    status = "PARTIAL";
  } else if ((input.rejectedPayments ?? 0) > 0) {
    status = "FAILED";
  }

  return {
    amountDue,
    grossPaid,
    refunded,
    netPaid,
    outstanding,
    status,
  };
}

export function isUncompletedExternalGatewayTx(tx: {
  method?: string | null;
  transactionReference?: string | null;
  note?: string | null;
}): boolean {
  return (
    tx.method === "OTHER" &&
    Boolean(tx.transactionReference?.startsWith("GW-")) &&
    Boolean(tx.note?.startsWith("Initiated via "))
  );
}

export function isSupersededExternalGatewayTx(tx: {
  method?: string | null;
  transactionReference?: string | null;
  note?: string | null;
}): boolean {
  return (
    tx.method === "OTHER" &&
    Boolean(tx.transactionReference?.startsWith("GW-")) &&
    tx.note === "Superseded by a new online payment session."
  );
}

const GATEWAY_PREFIX_LABELS: Record<string, string> = {
  EPS: "EPS Payment",
  SP: "ShurjoPay",
  SSL: "SSLCommerz",
  BK: "bKash PGW",
  STR: "Stripe",
  AMP: "aamarPay",
  UDP: "UddoktaPay",
  NGD: "Nagad PGW",
};

export function gatewayDisplayLabelFromTx(tx: {
  method?: string | null;
  transactionReference?: string | null;
  gatewayAttemptId?: string | null;
  note?: string | null;
}): string | null {
  const ref = tx.transactionReference?.trim() ?? "";
  if (ref.startsWith("GW-")) {
    const shortCode = ref.split("-")[1]?.toUpperCase() ?? "";
    if (GATEWAY_PREFIX_LABELS[shortCode]) return GATEWAY_PREFIX_LABELS[shortCode];
  }
  if (tx.note?.startsWith("Initiated via ")) {
    const label = tx.note.slice("Initiated via ".length).split(" (")[0]?.trim();
    if (label) return label;
  }
  if (tx.gatewayAttemptId) return "Online gateway";
  return null;
}

export function paymentStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (value) => value.toUpperCase());
}
