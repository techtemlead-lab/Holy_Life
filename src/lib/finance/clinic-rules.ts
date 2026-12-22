export const FINANCE_FEE_TYPES = [
  { key: "NEW_VISIT", label: "New Visit", labelBn: "নতুন ভিজিট", description: "First-time in-chamber consultation" },
  { key: "FOLLOW_UP", label: "Follow-up", labelBn: "ফলো-আপ", description: "Scheduled follow-up visit" },
  { key: "REPORT_SHOWING", label: "Report Showing", labelBn: "রিপোর্ট দেখানো", description: "Diagnostic / lab report review" },
  { key: "ONLINE_CONSULTATION", label: "Online / Video", labelBn: "অনলাইন / ভিডিও", description: "Telemedicine video consultation" },
  { key: "EMERGENCY", label: "Emergency", labelBn: "জরুরি", description: "Urgent / priority consultation" },
] as const;

export type FinanceFeeTypeKey = (typeof FINANCE_FEE_TYPES)[number]["key"];

export const CHARGE_CATEGORIES = [
  { key: "REGISTRATION", label: "Registration Fee" },
  { key: "SERIAL", label: "Serial Fee" },
  { key: "LAB_TEST", label: "Lab Test" },
  { key: "PROCEDURE", label: "Procedure / Dressing" },
  { key: "SERVICE", label: "Clinic Service Charge" },
  { key: "OTHER", label: "Other Charge" },
] as const;

export const DISCOUNT_CATEGORIES = [
  { key: "PROMO_COUPON", label: "Promo Coupon" },
  { key: "VIP", label: "VIP Discount" },
  { key: "STAFF", label: "Staff / Family" },
  { key: "CHARITY", label: "Poor / Charity Relief" },
  { key: "CORPORATE", label: "Corporate / Partner" },
  { key: "MANUAL", label: "Manual Waiver" },
] as const;

export const EXPENSE_CATEGORIES = [
  { key: "RENT", label: "Chamber / Office Rent" },
  { key: "SALARY", label: "Staff Salary" },
  { key: "UTILITY", label: "Utility Bills (Electric/Gas/Net)" },
  { key: "MARKETING", label: "Marketing & Ads" },
  { key: "SOFTWARE", label: "Software & Cloud" },
  { key: "EQUIPMENT", label: "Medical Equipment" },
  { key: "SUPPLIES", label: "Clinic Supplies" },
  { key: "OTHER", label: "Other Expense" },
] as const;

export type ExpenseCategoryKey = (typeof EXPENSE_CATEGORIES)[number]["key"];

export const PAYOUT_METHODS = [
  { key: "BANK_TRANSFER", label: "Bank Transfer" },
  { key: "BKASH", label: "bKash MFS" },
  { key: "NAGAD", label: "Nagad MFS" },
  { key: "ROCKET", label: "Rocket MFS" },
  { key: "CASH", label: "Cash Handover" },
] as const;

export const COUNTER_PAYMENT_METHODS = [
  { key: "CASH", label: "Cash (Counter)" },
  { key: "POS_CARD", label: "POS / Card" },
  { key: "BKASH", label: "bKash" },
  { key: "NAGAD", label: "Nagad" },
  { key: "ROCKET", label: "Rocket" },
  { key: "BANK_TRANSFER", label: "Bank Transfer" },
  { key: "OTHER", label: "Other" },
] as const;

export type RefundPolicyConfig = {
  doctorCancelRefundPercent: number;
  earlyCancelHours: number;
  earlyCancelRefundPercent: number;
  lateCancelHours: number;
  lateCancelRefundPercent: number;
  noShowRefundPercent: number;
};

export const DEFAULT_REFUND_POLICY: RefundPolicyConfig = {
  doctorCancelRefundPercent: 100,
  earlyCancelHours: 24,
  earlyCancelRefundPercent: 100,
  lateCancelHours: 4,
  lateCancelRefundPercent: 50,
  noShowRefundPercent: 0,
};

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateCommissionSplit(input: {
  grossAmount: number;
  ruleType: "PERCENTAGE" | "FIXED";
  clinicShareValue: number;
}): {
  grossAmount: number;
  clinicCommission: number;
  doctorEarning: number;
} {
  const gross = Math.max(0, round2(input.grossAmount));
  if (gross === 0) {
    return { grossAmount: 0, clinicCommission: 0, doctorEarning: 0 };
  }
  const share = Math.max(0, input.clinicShareValue);
  const rawCommission =
    input.ruleType === "FIXED" ? share : gross * (Math.min(100, share) / 100);
  const clinicCommission = round2(Math.min(gross, rawCommission));
  const doctorEarning = round2(Math.max(0, gross - clinicCommission));
  return { grossAmount: gross, clinicCommission, doctorEarning };
}

export function calculateAccountAdjustedTotal(input: {
  baseAmount: number;
  adjustments: Array<{
    kind: "ADDITIONAL_CHARGE" | "DISCOUNT";
    amount: number;
    isVoided?: boolean;
  }>;
}): {
  baseAmount: number;
  additionalCharges: number;
  totalDiscount: number;
  finalAmountDue: number;
} {
  const baseAmount = Math.max(0, round2(input.baseAmount));
  let additionalCharges = 0;
  let totalDiscount = 0;
  for (const adj of input.adjustments) {
    if (adj.isVoided) continue;
    const amt = Math.max(0, round2(adj.amount));
    if (adj.kind === "ADDITIONAL_CHARGE") additionalCharges += amt;
    else totalDiscount += amt;
  }
  additionalCharges = round2(additionalCharges);
  const gross = round2(baseAmount + additionalCharges);
  const cappedDiscount = round2(Math.min(gross, totalDiscount));
  const finalAmountDue = round2(Math.max(0, gross - cappedDiscount));
  return {
    baseAmount,
    additionalCharges,
    totalDiscount: cappedDiscount,
    finalAmountDue,
  };
}

export function evaluateRefundPolicy(input: {
  cancelledBy: "PATIENT" | "DOCTOR" | "ADMIN";
  hoursBeforeAppointment: number;
  paidAmount: number;
  policy?: RefundPolicyConfig;
}): {
  ruleCode: string;
  refundPercent: number;
  recommendedAmount: number;
  explanation: string;
} {
  const policy = input.policy ?? DEFAULT_REFUND_POLICY;
  const paid = Math.max(0, round2(input.paidAmount));
  if (input.cancelledBy === "DOCTOR" || input.cancelledBy === "ADMIN") {
    const pct = Math.min(100, Math.max(0, policy.doctorCancelRefundPercent));
    return {
      ruleCode: "PROVIDER_CANCEL",
      refundPercent: pct,
      recommendedAmount: round2((paid * pct) / 100),
      explanation: `Doctor/clinic cancellation qualifies for ${pct}% refund.`,
    };
  }
  if (input.hoursBeforeAppointment >= policy.earlyCancelHours) {
    const pct = Math.min(100, Math.max(0, policy.earlyCancelRefundPercent));
    return {
      ruleCode: "EARLY_PATIENT_CANCEL",
      refundPercent: pct,
      recommendedAmount: round2((paid * pct) / 100),
      explanation: `Cancelled ${Math.floor(input.hoursBeforeAppointment)}h before visit (≥${policy.earlyCancelHours}h): ${pct}% refund.`,
    };
  }
  if (input.hoursBeforeAppointment >= policy.lateCancelHours) {
    const pct = Math.min(100, Math.max(0, policy.lateCancelRefundPercent));
    return {
      ruleCode: "LATE_PATIENT_CANCEL",
      refundPercent: pct,
      recommendedAmount: round2((paid * pct) / 100),
      explanation: `Cancelled ${Math.max(0, Math.floor(input.hoursBeforeAppointment))}h before visit (≥${policy.lateCancelHours}h): ${pct}% partial refund.`,
    };
  }
  const pct = Math.min(100, Math.max(0, policy.noShowRefundPercent));
  return {
    ruleCode: "LATE_CUTOFF",
    refundPercent: pct,
    recommendedAmount: round2((paid * pct) / 100),
    explanation: `Cancelled under ${policy.lateCancelHours}h window: ${pct}% refund per policy.`,
  };
}

export function calculateCashRegisterSummary(input: {
  openingCash: number;
  systemCashCollected: number;
  cashExpenses: number;
  cashRefunds: number;
  countedClosingCash?: number | null;
}): {
  expectedClosingCash: number;
  variance: number;
} {
  const expectedClosingCash = round2(
    input.openingCash + input.systemCashCollected - input.cashExpenses - input.cashRefunds,
  );
  const variance =
    input.countedClosingCash == null
      ? 0
      : round2(input.countedClosingCash - expectedClosingCash);
  return { expectedClosingCash, variance };
}

export type PaymentMethodBucket =
  | "CASH"
  | "POS_CARD"
  | "BKASH"
  | "NAGAD"
  | "ROCKET"
  | "BANK_TRANSFER"
  | "ONLINE_GATEWAY"
  | "OTHER";

export function classifyPaymentMethodBucket(tx: {
  method?: string | null;
  gatewayAttemptId?: string | null;
  gatewayProvider?: string | null;
}): PaymentMethodBucket {
  if (tx.method === "CASH") return "CASH";
  if (tx.method === "POS_CARD") return "POS_CARD";
  if (tx.method === "BKASH") return "BKASH";
  if (tx.method === "NAGAD") return "NAGAD";
  if (tx.method === "ROCKET") return "ROCKET";
  if (tx.method === "BANK_TRANSFER") return "BANK_TRANSFER";
  if (tx.gatewayProvider === "BKASH") return "BKASH";
  if (tx.gatewayAttemptId || tx.gatewayProvider === "SSLCOMMERZ") return "ONLINE_GATEWAY";
  return "OTHER";
}

export function paymentMethodBucketLabel(bucket: PaymentMethodBucket): string {
  switch (bucket) {
    case "CASH":
      return "Cash";
    case "POS_CARD":
      return "POS / Card";
    case "BKASH":
      return "bKash";
    case "NAGAD":
      return "Nagad";
    case "ROCKET":
      return "Rocket";
    case "BANK_TRANSFER":
      return "Bank Transfer";
    case "ONLINE_GATEWAY":
      return "Online Gateway (Cards/MFS)";
    default:
      return "Other";
  }
}

export function feeTypeLabel(key: string): string {
  return FINANCE_FEE_TYPES.find((item) => item.key === key)?.label ?? key;
}

export function expenseCategoryLabel(key: string): string {
  return EXPENSE_CATEGORIES.find((item) => item.key === key)?.label ?? key;
}
