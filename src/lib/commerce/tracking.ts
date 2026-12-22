import type { CommerceOrderState } from "@/lib/commerce/status";

export const COMMON_COURIERS = [
  "Pathao Courier",
  "Steadfast Courier",
  "RedX",
  "Paperfly",
  "Sundarban Courier",
  "SA Paribahan",
  "Holy Life Rider",
] as const;

export type OrderTrackingStep = {
  key: Exclude<CommerceOrderState, "CANCELLED" | "REFUNDED">;
  label: string;
  labelBn: string;
  description: string;
  descriptionBn: string;
};

export const ORDER_TRACKING_STEPS: readonly OrderTrackingStep[] = [
  {
    key: "PENDING",
    label: "Order placed",
    labelBn: "অর্ডার সম্পন্ন",
    description: "Your order has been received.",
    descriptionBn: "আপনার অর্ডারটি গ্রহণ করা হয়েছে।",
  },
  {
    key: "CONFIRMED",
    label: "Confirmed",
    labelBn: "নিশ্চিত হয়েছে",
    description: "Our team confirmed your order.",
    descriptionBn: "আমাদের টিম আপনার অর্ডারটি নিশ্চিত করেছে।",
  },
  {
    key: "PROCESSING",
    label: "Processing",
    labelBn: "প্যাকেজিং চলছে",
    description: "Items are being checked and packed.",
    descriptionBn: "পণ্য যাচাই ও প্যাকেজিং করা হচ্ছে।",
  },
  {
    key: "SHIPPED",
    label: "Shipped",
    labelBn: "কুরিয়ারে পাঠানো হয়েছে",
    description: "Handed over to delivery courier.",
    descriptionBn: "ডেলিভারি কুরিয়ারের কাছে হস্তান্তর করা হয়েছে।",
  },
  {
    key: "DELIVERED",
    label: "Delivered",
    labelBn: "ডেলিভারি সম্পন্ন",
    description: "Order reached its destination.",
    descriptionBn: "অর্ডারটি সফলভাবে পৌঁছে দেওয়া হয়েছে।",
  },
] as const;

export function normalizeOrderCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "").slice(0, 64);
}

export function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D+/g, "");
}

export function phonesMatch(expected: string, provided: string): boolean {
  const expectedDigits = normalizePhoneDigits(expected);
  const providedDigits = normalizePhoneDigits(provided);
  if (expectedDigits.length < 8 || providedDigits.length < 8) return false;
  if (expectedDigits === providedDigits) return true;
  if (expectedDigits.length >= 10 && providedDigits.length >= 10) {
    return expectedDigits.slice(-10) === providedDigits.slice(-10);
  }
  return false;
}

export function orderCredentialMatches(
  order: { customerPhone: string; customerEmail: string | null },
  provided: string,
): boolean {
  const trimmed = provided.trim();
  if (!trimmed) return false;
  if (trimmed.includes("@")) {
    return Boolean(
      order.customerEmail &&
        order.customerEmail.trim().toLowerCase() === trimmed.toLowerCase(),
    );
  }
  return phonesMatch(order.customerPhone, trimmed);
}

export function sanitizeTrackingUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) {
    throw new Error("Tracking URL is too long.");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Tracking URL must start with http:// or https://.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Tracking URL must start with http:// or https://.");
  }
  return parsed.toString();
}

export function parseEstimatedDeliveryDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T12:00:00.000Z` : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Estimated delivery date is invalid.");
  }
  return parsed;
}

export function formatDateInputValue(date: Date | null | undefined): string {
  if (!date) return "";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function computeOrderTrackingProgress(status: CommerceOrderState) {
  const isTerminalNegative = status === "CANCELLED" || status === "REFUNDED";
  const isDelivered = status === "DELIVERED";
  const currentIndex = isTerminalNegative
    ? -1
    : ORDER_TRACKING_STEPS.findIndex((step) => step.key === status);
  const percent =
    currentIndex < 0
      ? 0
      : Math.round(((currentIndex + 1) / ORDER_TRACKING_STEPS.length) * 100);
  return {
    currentIndex,
    percent,
    isTerminalNegative,
    isDelivered,
    steps: ORDER_TRACKING_STEPS,
  };
}

export function safeAdminOrdersReturnPath(
  raw: string | null | undefined,
  fallback: string,
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//") || !trimmed.startsWith("/")) {
    return fallback;
  }
  if (trimmed.startsWith("/admin/commerce/orders") || trimmed.startsWith("/super-admin")) {
    return trimmed;
  }
  return fallback;
}
