import type { LaunchAcceptanceState } from "@/lib/launch/validation";
import { LAUNCH_ACCEPTANCE_GATES } from "@/lib/launch/validation";

export type LaunchCheckStatus = "PASS" | "WARN" | "BLOCK";

export type LaunchCheck = {
  key: string;
  label: string;
  detail: string;
  status: LaunchCheckStatus;
  group: "CONFIGURATION" | "CONTENT" | "OPERATIONS";
};

export function isPlaceholderOrAgencyEmail(email: string | null | undefined): boolean {
  const normalized = email?.trim().toLowerCase() ?? "";
  if (!normalized) return true;
  return (
    normalized.endsWith(".example") ||
    normalized.endsWith(".local") ||
    normalized.includes("@holylife.example") ||
    normalized.includes("techtemlead") ||
    normalized.includes("techteamlead")
  );
}

export function isPlaceholderOrAgencyPhone(phone: string | null | undefined): boolean {
  const trimmed = phone?.trim() ?? "";
  if (!trimmed) return true;
  if (/[xX]{3,}/.test(trimmed)) return true;
  const digits = trimmed.replace(/\D/g, "");
  return !digits || digits.endsWith("1790789691");
}

export function isProductionBrandingContact(
  email: string | null | undefined,
  phone: string | null | undefined,
): boolean {
  return !isPlaceholderOrAgencyEmail(email) && !isPlaceholderOrAgencyPhone(phone);
}

export type PaymentGatewayLaunchInput = {
  mode: "disabled" | "sslcommerz" | "bkash" | "both";
  sslCommerzAvailable: boolean;
  sslCommerzEnvironment: "sandbox" | "live";
  bkashAvailable: boolean;
  bkashEnvironment: "sandbox" | "live";
};

function singleProviderLaunchCheck(input: {
  key: string;
  label: string;
  mode: PaymentGatewayLaunchInput["mode"];
  required: boolean;
  available: boolean;
  environment: "sandbox" | "live";
}): LaunchCheck {
  if (!input.required) {
    return {
      key: input.key,
      label: input.label,
      detail: `${input.label.replace(/ online gateway$/, "")} is not enabled because PAYMENT_GATEWAY_MODE=${input.mode}. Launch is not blocked, but checkout remains unavailable for this provider.`,
      status: "WARN",
      group: "CONFIGURATION",
    };
  }
  if (!input.available) {
    return {
      key: input.key,
      label: input.label,
      detail: `${input.label.replace(/ online gateway$/, "")} is enabled in PAYMENT_GATEWAY_MODE=${input.mode}, but credentials or HTTPS APP_URL are not configured.`,
      status: "BLOCK",
      group: "CONFIGURATION",
    };
  }
  if (input.environment !== "live") {
    return {
      key: input.key,
      label: input.label,
      detail: `${input.label.replace(/ online gateway$/, "")} is configured but still uses sandbox mode.`,
      status: "BLOCK",
      group: "CONFIGURATION",
    };
  }
  return {
    key: input.key,
    label: input.label,
    detail: `${input.label.replace(/ online gateway$/, "")} live mode is configured.`,
    status: "PASS",
    group: "CONFIGURATION",
  };
}

export function paymentGatewayLaunchChecks(input: PaymentGatewayLaunchInput): LaunchCheck[] {
  if (input.mode === "disabled") {
    return [
      {
        key: "payment-gateway-sslcommerz",
        label: "SSLCOMMERZ online gateway",
        detail: "Online payment gateways are disabled (PAYMENT_GATEWAY_MODE=disabled). Configure sslcommerz, bkash, or both in live mode before launch.",
        status: "BLOCK",
        group: "CONFIGURATION",
      },
      {
        key: "payment-gateway-bkash",
        label: "bKash online gateway",
        detail: "Online payment gateways are disabled (PAYMENT_GATEWAY_MODE=disabled). Configure sslcommerz, bkash, or both in live mode before launch.",
        status: "BLOCK",
        group: "CONFIGURATION",
      },
    ];
  }

  return [
    singleProviderLaunchCheck({
      key: "payment-gateway-sslcommerz",
      label: "SSLCOMMERZ online gateway",
      mode: input.mode,
      required: input.mode === "sslcommerz" || input.mode === "both",
      available: input.sslCommerzAvailable,
      environment: input.sslCommerzEnvironment,
    }),
    singleProviderLaunchCheck({
      key: "payment-gateway-bkash",
      label: "bKash online gateway",
      mode: input.mode,
      required: input.mode === "bkash" || input.mode === "both",
      available: input.bkashAvailable,
      environment: input.bkashEnvironment,
    }),
  ];
}

export function readinessSummary(checks: readonly LaunchCheck[], acceptance: LaunchAcceptanceState) {
  const blockers = checks.filter((check) => check.status === "BLOCK").length;
  const warnings = checks.filter((check) => check.status === "WARN").length;
  const accepted = LAUNCH_ACCEPTANCE_GATES.filter(
    (gate) => acceptance[gate.key].status === "PASSED",
  ).length;
  const manualPending = LAUNCH_ACCEPTANCE_GATES.length - accepted;

  return {
    blockers,
    warnings,
    accepted,
    manualPending,
    ready: blockers === 0 && manualPending === 0,
  };
}

export function ageInHours(date: Date | null | undefined, now = new Date()): number | null {
  if (!date) return null;
  return Math.max(0, (now.getTime() - date.getTime()) / 3_600_000);
}

export function evidenceCheck(input: {
  key: string;
  label: string;
  date: Date | null | undefined;
  maxAgeHours: number;
  missingDetail: string;
  staleDetail: (hours: number) => string;
}): LaunchCheck {
  const age = ageInHours(input.date);
  if (age == null) {
    return {
      key: input.key,
      label: input.label,
      detail: input.missingDetail,
      status: "BLOCK",
      group: "OPERATIONS",
    };
  }
  if (age > input.maxAgeHours) {
    return {
      key: input.key,
      label: input.label,
      detail: input.staleDetail(Math.floor(age)),
      status: "BLOCK",
      group: "OPERATIONS",
    };
  }
  return {
    key: input.key,
    label: input.label,
    detail: `Verified ${Math.max(0, Math.floor(age))}h ago.`,
    status: "PASS",
    group: "OPERATIONS",
  };
}
