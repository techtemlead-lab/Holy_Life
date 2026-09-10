import { requireBkashConfig } from "@/lib/payments/gateway/config";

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

type CachedToken = {
  idToken: string;
  refreshToken?: string;
  expiresAt: number;
};

let cachedToken: CachedToken | null = null;
let tokenPromise: Promise<string> | null = null;

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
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

async function requestToken(kind: "grant" | "refresh", refreshToken?: string): Promise<CachedToken> {
  const config = requireBkashConfig();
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
  const config = requireBkashConfig();
  const idToken = await resolveToken();
  const response = await fetchWithTimeout(
    `${config.baseUrl}${path}`,
    { method: "POST", headers: apiHeaders(config, idToken), body: JSON.stringify(body) },
    config.timeoutMs,
  );

  if ((response.status === 401 || response.status === 403) && retryAuth) {
    cachedToken = null;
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
  const config = requireBkashConfig();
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

export async function queryBkashPayment(paymentId: string): Promise<BkashPaymentResponse> {
  return authenticatedPost<BkashPaymentResponse>("/tokenized/checkout/payment/status", { paymentID: paymentId });
}

export function clearBkashTokenCacheForTesting(): void {
  cachedToken = null;
  tokenPromise = null;
}
