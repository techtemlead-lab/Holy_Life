import { AsyncLocalStorage } from "node:async_hooks";
import { requireBkashConfig } from "@/lib/payments/gateway/config";

export type BkashRuntimeConfig = ReturnType<typeof requireBkashConfig>;

const bkashConfigStore = new AsyncLocalStorage<BkashRuntimeConfig>();

export function runWithBkashConfig<T>(
  config: BkashRuntimeConfig,
  fn: () => Promise<T>,
): Promise<T> {
  return bkashConfigStore.run(config, fn);
}

function activeBkashConfig(): BkashRuntimeConfig {
  return bkashConfigStore.getStore() ?? requireBkashConfig();
}

export type BkashPaymentResponse = {
  statusCode?: string;
  statusMessage?: string;
  paymentID?: string;
  paymentId?: string;
  bkashURL?: string;
  callbackURL?: string;
  transactionStatus?: string;
  amount?: string;
  currency?: string;
  intent?: string;
  merchantInvoiceNumber?: string;
  payerReference?: string;
  customerMsisdn?: string;
  trxID?: string;
  paymentCreateTime?: string;
  paymentExecuteTime?: string;
  completedTime?: string;
  errorCode?: string;
  errorMessage?: string;
};

type BkashTokenResponse = {
  statusCode?: string;
  statusMessage?: string;
  errorMessage?: string;
  token_type?: string;
  id_token?: string;
  expires_in?: string | number;
  refresh_token?: string;
};

export type BkashRefundInput = {
  paymentId: string;
  trxId: string;
  amount: number;
  sku: string;
  reason: string;
};

export type BkashRefundResponse = {
  statusCode?: string;
  statusMessage?: string;
  errorCode?: string;
  errorMessage?: string;
  originalTrxID?: string;
  refundTrxID?: string;
  transactionStatus?: string;
  amount?: string;
  currency?: string;
  completedTime?: string;
};

export type BkashRefundResult = {
  provider: "BKASH";
  status: "completed";
  refundReference: string;
  originalTrxId: string;
};

type CachedToken = {
  idToken: string;
  refreshToken?: string;
  expiresAt: number;
};

let cachedToken: CachedToken | null = null;
let tokenPromise: Promise<string> | null = null;
const scopedTokenCaches = new Map<string, CachedToken>();

function cacheKeyForConfig(config: BkashRuntimeConfig): string {
  return `${config.baseUrl}|${config.appKey}|${config.username}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeBkashMessage(
  raw: string,
  config: Pick<ReturnType<typeof requireBkashConfig>, "appSecret" | "merchantPassword">,
  token?: string,
): string {
  let clean = raw;
  for (const secret of [config.appSecret, config.merchantPassword, token]) {
    if (secret) clean = clean.split(secret).join("[REDACTED]");
  }
  return clean;
}

function tokenHeaders(config: ReturnType<typeof requireBkashConfig>): HeadersInit {
  return {
    accept: "application/json",
    "content-type": "application/json",
    username: config.username,
    "password": config.merchantPassword,
  };
}

function apiHeaders(config: ReturnType<typeof requireBkashConfig>, idToken: string): HeadersInit {
  return {
    accept: "application/json",
    "content-type": "application/json",
    authorization: idToken,
    "x-app-key": config.appKey,
  };
}

function normalizeToken(data: BkashTokenResponse): CachedToken {
  if (!data.id_token) {
    throw new Error(data.statusMessage || data.errorMessage || "bKash did not return an access token.");
  }
  const lifetime = Number(data.expires_in ?? 3600);
  const safeLifetime = Number.isFinite(lifetime) && lifetime > 120 ? lifetime : 3600;
  return {
    idToken: data.id_token,
    refreshToken: data.refresh_token || undefined,
    expiresAt: Date.now() + safeLifetime * 1000,
  };
}

async function requestToken(
  kind: "grant" | "refresh",
  refreshToken?: string,
  configOverride?: BkashRuntimeConfig,
): Promise<CachedToken> {
  const config = configOverride ?? activeBkashConfig();
  const endpoint = `${config.baseUrl}/tokenized/checkout/token/${kind}`;
  const body =
    kind === "grant"
      ? { app_key: config.appKey, app_secret: config.appSecret }
      : { app_key: config.appKey, app_secret: config.appSecret, refresh_token: refreshToken };

  const response = await fetchWithTimeout(
    endpoint,
    { method: "POST", headers: tokenHeaders(config), body: JSON.stringify(body) },
    config.timeoutMs,
  );
  if (!response.ok) throw new Error(`bKash token API returned HTTP ${response.status}.`);
  const data = (await response.json()) as BkashTokenResponse;
  const token = normalizeToken(data);
  if (kind === "refresh" && !token.refreshToken && refreshToken) {
    token.refreshToken = refreshToken;
  }
  return token;
}

async function resolveToken(): Promise<string> {
  const storeConfig = bkashConfigStore.getStore();
  if (storeConfig) {
    const key = cacheKeyForConfig(storeConfig);
    const existing = scopedTokenCaches.get(key);
    if (existing && existing.expiresAt > Date.now() + 60_000) return existing.idToken;
    if (existing?.refreshToken) {
      try {
        const refreshed = await requestToken("refresh", existing.refreshToken, storeConfig);
        scopedTokenCaches.set(key, refreshed);
        return refreshed.idToken;
      } catch {
        scopedTokenCaches.delete(key);
      }
    }
    const granted = await requestToken("grant", undefined, storeConfig);
    scopedTokenCaches.set(key, granted);
    return granted.idToken;
  }

  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.idToken;

  if (!tokenPromise) {
    tokenPromise = (async () => {
      try {
        if (cachedToken?.refreshToken) {
          try {
            cachedToken = await requestToken("refresh", cachedToken.refreshToken);
            return cachedToken.idToken;
          } catch {
            cachedToken = null;
          }
        }
        cachedToken = await requestToken("grant");
        return cachedToken.idToken;
      } finally {
        tokenPromise = null;
      }
    })();
  }
  return tokenPromise;
}

async function authenticatedPost<T>(path: string, body: unknown, retryAuth = true): Promise<T> {
  const config = activeBkashConfig();
  const idToken = await resolveToken();
  const response = await fetchWithTimeout(
    `${config.baseUrl}${path}`,
    { method: "POST", headers: apiHeaders(config, idToken), body: JSON.stringify(body) },
    config.timeoutMs,
  );

  if ((response.status === 401 || response.status === 403) && retryAuth) {
    const storeConfig = bkashConfigStore.getStore();
    if (storeConfig) scopedTokenCaches.delete(cacheKeyForConfig(storeConfig));
    else cachedToken = null;
    return authenticatedPost<T>(path, body, false);
  }
  if (!response.ok) throw new Error(`bKash API returned HTTP ${response.status}.`);
  return (await response.json()) as T;
}

function officialBkashUrl(value: string): string {
  const parsed = new URL(value);
  if (parsed.protocol !== "https:") throw new Error("bKash returned an insecure payment URL.");
  const host = parsed.hostname.toLowerCase();
  if (!(host === "bka.sh" || host.endsWith(".bka.sh") || host === "bkash.com" || host.endsWith(".bkash.com"))) {
    throw new Error("bKash returned an unexpected payment host.");
  }
  return parsed.toString();
}

export function bkashCallbackUrl(): string {
  const config = activeBkashConfig();
  return `${config.appOrigin}/api/payments/gateway/bkash/callback`;
}

export async function createBkashPayment(input: {
  merchantInvoiceNumber: string;
  payerReference: string;
  amount: number;
  currency: string;
}): Promise<{ paymentId: string; gatewayUrl: string; providerStatus: string | null }> {
  const data = await authenticatedPost<BkashPaymentResponse>("/tokenized/checkout/create", {
    mode: "0011",
    payerReference: input.payerReference,
    callbackURL: bkashCallbackUrl(),
    amount: input.amount.toFixed(2),
    currency: input.currency,
    intent: "sale",
    merchantInvoiceNumber: input.merchantInvoiceNumber,
  });

  const paymentId = data.paymentID || data.paymentId;
  if (data.statusCode !== "0000" || !paymentId || !data.bkashURL) {
    throw new Error(data.statusMessage || data.errorMessage || "bKash did not create a payment session.");
  }

  return {
    paymentId,
    gatewayUrl: officialBkashUrl(data.bkashURL),
    providerStatus: data.transactionStatus || data.statusMessage || null,
  };
}

export async function executeBkashPayment(paymentId: string): Promise<BkashPaymentResponse> {
  return authenticatedPost<BkashPaymentResponse>("/tokenized/checkout/execute", { paymentID: paymentId });
}

export async function queryBkashPayment(paymentId: string | null | undefined): Promise<BkashPaymentResponse> {
  if (!paymentId) throw new Error("bKash payment id is required.");
  return authenticatedPost<BkashPaymentResponse>("/tokenized/checkout/payment/status", { paymentID: paymentId });
}

/**
 * Initiates a merchant refund through bKash's tokenized checkout refund API.
 */
export async function refundBkashPayment(
  input: BkashRefundInput,
  deps?: {
    config?: ReturnType<typeof requireBkashConfig>;
    fetchImpl?: typeof fetch;
    idToken?: string;
  },
): Promise<BkashRefundResult> {
  const config = deps?.config ?? requireBkashConfig();
  const paymentId = input.paymentId.trim();
  const trxId = input.trxId.trim();
  if (!paymentId || paymentId.length > 200) {
    throw new Error("bKash payment id is required for online refunds.");
  }
  if (!trxId || trxId.length > 120) {
    throw new Error("bKash transaction id is required for online refunds.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("bKash refund amount must be greater than zero.");
  }

  const body = {
    paymentID: paymentId,
    amount: input.amount.toFixed(2),
    trxID: trxId,
    sku: input.sku.trim().slice(0, 255) || "HOLY-LIFE",
    reason: input.reason.trim().slice(0, 255) || "Holy Life refund",
  };

  let data: BkashRefundResponse;
  if (deps?.fetchImpl || deps?.idToken || deps?.config) {
    const token = deps.idToken ?? (await resolveToken());
    let response: Response;
    try {
      response = await fetchWithTimeout(
        `${config.baseUrl}/tokenized/checkout/payment/refund`,
        { method: "POST", headers: apiHeaders(config, token), body: JSON.stringify(body) },
        config.timeoutMs,
        deps.fetchImpl,
      );
    } catch (error) {
      const msg = error instanceof Error ? sanitizeBkashMessage(error.message, config, token) : "Network error";
      throw new Error(`bKash refund request failed: ${msg}`);
    }
    if (!response.ok) {
      throw new Error(`bKash refund API returned HTTP ${response.status}.`);
    }
    data = (await response.json()) as BkashRefundResponse;
  } else {
    try {
      data = await authenticatedPost<BkashRefundResponse>("/tokenized/checkout/payment/refund", body);
    } catch (error) {
      const msg = error instanceof Error ? sanitizeBkashMessage(error.message, config) : "bKash refund failed.";
      throw new Error(msg);
    }
  }

  if (
    data.statusCode !== "0000" ||
    (data.transactionStatus ?? "").trim().toLowerCase() !== "completed" ||
    !data.refundTrxID?.trim()
  ) {
    throw new Error(
      sanitizeBkashMessage(
        data.statusMessage || data.errorMessage || "bKash did not complete the refund request.",
        config,
        deps?.idToken,
      ),
    );
  }

  return {
    provider: "BKASH",
    status: "completed",
    refundReference: data.refundTrxID.trim(),
    originalTrxId: data.originalTrxID?.trim() || trxId,
  };
}

export function clearBkashTokenCacheForTesting(): void {
  cachedToken = null;
  tokenPromise = null;
  scopedTokenCaches.clear();
}
