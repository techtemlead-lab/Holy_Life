import { appOrigin } from "@/lib/auth/config";

export type PaymentGatewayMode = "disabled" | "sslcommerz" | "bkash" | "both";
export type PaymentGatewayProviderCode = "SSLCOMMERZ" | "BKASH";
export type SslCommerzEnvironment = "sandbox" | "live";
export type BkashEnvironment = "sandbox" | "live";

function integerFromEnv(name: string, fallback: number, minimum: number, maximum: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value;
}

function modeFromEnv(): PaymentGatewayMode {
  const value = (process.env.PAYMENT_GATEWAY_MODE ?? "disabled").trim().toLowerCase();
  if (!["disabled", "sslcommerz", "bkash", "both"].includes(value)) {
    throw new Error("PAYMENT_GATEWAY_MODE must be 'disabled', 'sslcommerz', 'bkash', or 'both'.");
  }
  return value as PaymentGatewayMode;
}

function sslEnvironmentFromEnv(): SslCommerzEnvironment {
  const value = (process.env.SSLCOMMERZ_ENVIRONMENT ?? "sandbox").trim().toLowerCase();
  if (value !== "sandbox" && value !== "live") {
    throw new Error("SSLCOMMERZ_ENVIRONMENT must be either 'sandbox' or 'live'.");
  }
  return value;
}

function bkashEnvironmentFromEnv(): BkashEnvironment {
  const value = (process.env.BKASH_ENVIRONMENT ?? "sandbox").trim().toLowerCase();
  if (value !== "sandbox" && value !== "live") {
    throw new Error("BKASH_ENVIRONMENT must be either 'sandbox' or 'live'.");
  }
  return value;
}

function validateAppOrigin(): URL | null {
  try {
    const origin = new URL(appOrigin());
    const isLocal = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
    return origin.protocol === "https:" || isLocal ? origin : null;
  } catch {
    return null;
  }
}

function providerEnabled(provider: PaymentGatewayProviderCode): boolean {
  if (paymentGatewayConfig.mode === "both") return true;
  if (provider === "SSLCOMMERZ") return paymentGatewayConfig.mode === "sslcommerz";
  return paymentGatewayConfig.mode === "bkash";
}

export const paymentGatewayConfig = {
  mode: modeFromEnv(),
  sslCommerzEnvironment: sslEnvironmentFromEnv(),
  sslCommerzStoreId: process.env.SSLCOMMERZ_STORE_ID?.trim(),
  sslCommerzStorePassword: process.env.SSLCOMMERZ_STORE_PASSWORD?.trim(),
  bkashEnvironment: bkashEnvironmentFromEnv(),
  bkashAppKey: process.env.BKASH_APP_KEY?.trim(),
  bkashAppSecret: process.env.BKASH_APP_SECRET?.trim(),
  bkashUsername: process.env.BKASH_USERNAME?.trim(),
  bkashPassword: process.env.BKASH_PASSWORD?.trim(),
  bkashBaseUrl: process.env.BKASH_BASE_URL?.trim(),
  bkashIpnSecret: process.env.BKASH_IPN_SECRET?.trim(),
  reconcileSecret: process.env.PAYMENT_RECONCILE_SECRET?.trim(),
  autoRefundEnabled: (process.env.PAYMENT_GATEWAY_AUTO_REFUND ?? "true").trim().toLowerCase() !== "false",
  providerTimeoutMs: integerFromEnv("PAYMENT_GATEWAY_TIMEOUT_MS", 12_000, 2_000, 60_000),
  attemptTtlMinutes: integerFromEnv("PAYMENT_GATEWAY_ATTEMPT_TTL_MINUTES", 30, 5, 180),
  reconcileBatchSize: integerFromEnv("PAYMENT_RECONCILE_BATCH_SIZE", 25, 1, 100),
  abandonedOrderMinutes: integerFromEnv("PAYMENT_ABANDONED_ORDER_MINUTES", 60, 0, 10_080),
  abandonedOrderBatchSize: integerFromEnv("PAYMENT_ABANDONED_ORDER_BATCH_SIZE", 25, 1, 100),
} as const;

export function paymentGatewayEnabled(provider?: PaymentGatewayProviderCode): boolean {
  if (provider) return providerEnabled(provider);
  return paymentGatewayConfig.mode !== "disabled";
}

export function paymentGatewayProviderAvailable(provider: PaymentGatewayProviderCode): boolean {
  if (!providerEnabled(provider) || !validateAppOrigin()) return false;

  if (provider === "SSLCOMMERZ") {
    return Boolean(paymentGatewayConfig.sslCommerzStoreId && paymentGatewayConfig.sslCommerzStorePassword);
  }

  return Boolean(
    paymentGatewayConfig.bkashAppKey &&
      paymentGatewayConfig.bkashAppSecret &&
      paymentGatewayConfig.bkashUsername &&
      paymentGatewayConfig.bkashPassword,
  );
}

export function availablePaymentGatewayProviders(): PaymentGatewayProviderCode[] {
  return (["SSLCOMMERZ", "BKASH"] as const).filter((provider) => paymentGatewayProviderAvailable(provider));
}

export function paymentGatewayAvailable(): boolean {
  return availablePaymentGatewayProviders().length > 0;
}

export function requireSslCommerzConfig() {
  if (!providerEnabled("SSLCOMMERZ")) {
    throw new Error("SSLCOMMERZ online payment is disabled.");
  }

  if (!paymentGatewayConfig.sslCommerzStoreId || !paymentGatewayConfig.sslCommerzStorePassword) {
    throw new Error("SSLCOMMERZ credentials are not configured.");
  }

  const origin = validateAppOrigin();
  if (!origin) {
    throw new Error("Online payment gateway requires an HTTPS APP_URL outside local development.");
  }

  return {
    environment: paymentGatewayConfig.sslCommerzEnvironment,
    storeId: paymentGatewayConfig.sslCommerzStoreId,
    storePassword: paymentGatewayConfig.sslCommerzStorePassword,
    appOrigin: origin.origin,
    timeoutMs: paymentGatewayConfig.providerTimeoutMs,
    attemptTtlMinutes: paymentGatewayConfig.attemptTtlMinutes,
  } as const;
}

function normalizedBkashBaseUrl(environment: BkashEnvironment, configured?: string): string {
  const fallback =
    environment === "live"
      ? "https://tokenized.pay.bka.sh/v1.2.0-beta"
      : "https://tokenized.sandbox.bka.sh/v1.2.0-beta";
  const parsed = new URL(configured || fallback);
  if (parsed.protocol !== "https:") throw new Error("BKASH_BASE_URL must use HTTPS.");
  const host = parsed.hostname.toLowerCase();
  if (!(host === "bka.sh" || host.endsWith(".bka.sh") || host === "bkash.com" || host.endsWith(".bkash.com"))) {
    throw new Error("BKASH_BASE_URL must use an official bKash host.");
  }
  return parsed.toString().replace(/\/$/, "");
}

export function requireBkashConfig() {
  if (!providerEnabled("BKASH")) {
    throw new Error("bKash online payment is disabled.");
  }

  if (
    !paymentGatewayConfig.bkashAppKey ||
    !paymentGatewayConfig.bkashAppSecret ||
    !paymentGatewayConfig.bkashUsername ||
    !paymentGatewayConfig.bkashPassword
  ) {
    throw new Error("bKash credentials are not configured.");
  }

  const origin = validateAppOrigin();
  if (!origin) {
    throw new Error("Online payment gateway requires an HTTPS APP_URL outside local development.");
  }

  return {
    environment: paymentGatewayConfig.bkashEnvironment,
    baseUrl: normalizedBkashBaseUrl(paymentGatewayConfig.bkashEnvironment, paymentGatewayConfig.bkashBaseUrl),
    appKey: paymentGatewayConfig.bkashAppKey,
    appSecret: paymentGatewayConfig.bkashAppSecret,
    username: paymentGatewayConfig.bkashUsername,
    merchantPassword: paymentGatewayConfig.bkashPassword,
    appOrigin: origin.origin,
    timeoutMs: paymentGatewayConfig.providerTimeoutMs,
    attemptTtlMinutes: paymentGatewayConfig.attemptTtlMinutes,
  } as const;
}
