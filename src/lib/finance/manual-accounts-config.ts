export const MANUAL_PAYMENT_ACCOUNTS_KEY = "finance.manual-payment-accounts.v1";

export type ManualPaymentAccountConfig = {
  enabled: boolean;
  bkashNumber: string;
  bkashType: string;
  nagadNumber: string;
  nagadType: string;
  rocketNumber: string;
  rocketType: string;
  bankDetails: string;
  instructions: string;
};

export const DEFAULT_MANUAL_PAYMENT_ACCOUNTS: ManualPaymentAccountConfig = {
  enabled: true,
  bkashNumber: "",
  bkashType: "Personal",
  nagadNumber: "",
  nagadType: "Personal",
  rocketNumber: "",
  rocketType: "Personal",
  bankDetails: "",
  instructions:
    "Send the exact payable amount via bKash / Nagad / Rocket, copy the Transaction ID (TrxID), and submit it below for admin verification.",
};

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function cleanAccountType(value: unknown): string {
  const trimmed = cleanText(value, 30);
  if (["Personal", "Merchant", "Agent"].includes(trimmed)) return trimmed;
  return "Personal";
}

export function sanitizeManualPaymentAccounts(raw: unknown): ManualPaymentAccountConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_MANUAL_PAYMENT_ACCOUNTS };
  }
  const data = raw as Record<string, unknown>;
  const instructions = cleanText(data.instructions, 600);
  return {
    enabled: typeof data.enabled === "boolean" ? data.enabled : true,
    bkashNumber: cleanText(data.bkashNumber, 40),
    bkashType: cleanAccountType(data.bkashType),
    nagadNumber: cleanText(data.nagadNumber, 40),
    nagadType: cleanAccountType(data.nagadType),
    rocketNumber: cleanText(data.rocketNumber, 40),
    rocketType: cleanAccountType(data.rocketType),
    bankDetails: cleanText(data.bankDetails, 600),
    instructions: instructions || DEFAULT_MANUAL_PAYMENT_ACCOUNTS.instructions,
  };
}
