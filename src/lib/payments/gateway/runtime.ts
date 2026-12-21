import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { appOrigin } from "@/lib/auth/config";
import { writeAuditLog } from "@/lib/auth/audit";
import { db } from "@/lib/db";
import { createDashboardNotification, notifySuperAdmins } from "@/lib/dashboard/notifications";
import { refreshPaymentAccount, submitManualPayment } from "@/lib/finance/service";
import {
  getGatewaySpec,
  PAYMENT_GATEWAYS_CATALOG,
  type ActiveCheckoutGateway,
  type GatewayProviderId,
} from "@/lib/payments/gateway/catalog";
import {
  paymentGatewayConfig,
  paymentGatewayProviderAvailable,
  requireBkashConfig,
  requireSslCommerzConfig,
} from "@/lib/payments/gateway/config";
import {
  getDecryptedGatewayConfig,
  listDecryptedScopeGateways,
  type DecryptedGatewayConfig,
  type GatewayScope,
} from "@/lib/payments/gateway/vault";

export type ResolvedSslCommerzConfig = ReturnType<typeof requireSslCommerzConfig>;
export type ResolvedBkashConfig = ReturnType<typeof requireBkashConfig> & { ipnSecret?: string };

function validateAppOrigin(): URL | null {
  try {
    const origin = new URL(appOrigin());
    const isLocal = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
    return origin.protocol === "https:" || isLocal ? origin : null;
  } catch {
    return null;
  }
}

export function sanitizeSafeReturnPath(value?: string | null): string {
  const path = String(value ?? "").trim();
  if (
    path === "/dashboard/healthcare/appointments" ||
    path === "/dashboard/healthcare/appointments/upcoming" ||
    path === "/dashboard/healthcare/appointments/history" ||
    /^\/dashboard\/healthcare\/appointments\/[a-zA-Z0-9_-]+$/.test(path) ||
    path === "/dashboard/payments"
  ) {
    return path;
  }
  return "/dashboard/payments";
}

function extractReturnPathFromNote(note?: string | null): string {
  const match = note?.match(/\[returnTo:([^\]]+)\]/);
  return sanitizeSafeReturnPath(match?.[1] ?? null);
}

export async function resolveExternalCallbackReturnPath(reference: string): Promise<string> {
  if (!reference.trim()) return "/dashboard/payments";
  const tx = await db.paymentTransaction.findFirst({
    where: { transactionReference: reference },
    select: { note: true },
  });
  return extractReturnPathFromNote(tx?.note);
}

export async function resolveDoctorProfileIdForAccount(accountId: string): Promise<string | null> {
  const account = await db.paymentAccount.findUnique({
    where: { id: accountId },
    select: { domain: true, referenceType: true, referenceId: true },
  });
  if (!account || account.domain !== "HEALTHCARE" || account.referenceType !== "Appointment") {
    return null;
  }
  const appointment = await db.appointment.findUnique({
    where: { id: account.referenceId },
    select: { doctorId: true },
  });
  return appointment?.doctorId ?? null;
}

export function mergeActiveGatewayLists(input: {
  doctorGateways?: DecryptedGatewayConfig[];
  platformGateways?: DecryptedGatewayConfig[];
  envProviders?: Array<"SSLCOMMERZ" | "BKASH">;
  sslEnvMode?: "sandbox" | "live";
  bkashEnvMode?: "sandbox" | "live";
}): ActiveCheckoutGateway[] {
  const picked = new Map<GatewayProviderId, ActiveCheckoutGateway>();

  const toActive = (
    item: DecryptedGatewayConfig,
    source: "doctor" | "platform",
  ): ActiveCheckoutGateway | null => {
    if (!item.isActive || !item.isConfigured) return null;
    const spec = getGatewaySpec(item.provider);
    if (!spec) return null;
    return {
      provider: item.provider,
      code: item.provider.toUpperCase(),
      name: item.displayName || spec.name,
      shortCode: spec.shortCode,
      tagline: spec.tagline,
      mode: item.mode,
      currencies: item.currencies,
      isDefault: item.isDefault,
      source,
    };
  };

  for (const item of input.doctorGateways ?? []) {
    const active = toActive(item, "doctor");
    if (active) picked.set(item.provider, active);
  }

  for (const item of input.platformGateways ?? []) {
    if (picked.has(item.provider)) continue;
    const active = toActive(item, "platform");
    if (active) picked.set(item.provider, active);
  }

  for (const code of input.envProviders ?? []) {
    const id = code.toLowerCase() as GatewayProviderId;
    if (picked.has(id)) continue;
    const spec = getGatewaySpec(id);
    if (!spec) continue;
    picked.set(id, {
      provider: id,
      code,
      name: spec.name,
      shortCode: spec.shortCode,
      tagline: spec.tagline,
      mode: code === "BKASH" ? (input.bkashEnvMode ?? "sandbox") : (input.sslEnvMode ?? "sandbox"),
      currencies: spec.currencies,
      isDefault: false,
      source: "env",
    });
  }

  const catalogOrder = new Map<GatewayProviderId, number>(
    PAYMENT_GATEWAYS_CATALOG.map((spec, idx) => [spec.provider, idx]),
  );

  return [...picked.values()].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    const sourceRank = (src: ActiveCheckoutGateway["source"]) =>
      src === "doctor" ? 0 : src === "platform" ? 1 : 2;
    const rankDiff = sourceRank(a.source) - sourceRank(b.source);
    if (rankDiff !== 0) return rankDiff;
    return (catalogOrder.get(a.provider) ?? 99) - (catalogOrder.get(b.provider) ?? 99);
  });
}

export async function listActiveRuntimeGateways(options?: {
  doctorProfileId?: string | null;
}): Promise<ActiveCheckoutGateway[]> {
  const [doctorGateways, platformGateways] = await Promise.all([
    options?.doctorProfileId
      ? listDecryptedScopeGateways({ scope: "doctor", doctorProfileId: options.doctorProfileId })
      : Promise.resolve([]),
    listDecryptedScopeGateways({ scope: "platform" }),
  ]);

  const envProviders: Array<"SSLCOMMERZ" | "BKASH"> = [];
  if (paymentGatewayProviderAvailable("SSLCOMMERZ")) envProviders.push("SSLCOMMERZ");
  if (paymentGatewayProviderAvailable("BKASH")) envProviders.push("BKASH");

  return mergeActiveGatewayLists({
    doctorGateways,
    platformGateways,
    envProviders,
    sslEnvMode: paymentGatewayConfig.sslCommerzEnvironment,
    bkashEnvMode: paymentGatewayConfig.bkashEnvironment,
  });
}

async function resolveDecryptedProvider(
  provider: GatewayProviderId,
  options?: { doctorProfileId?: string | null },
): Promise<{ config: DecryptedGatewayConfig; scope: GatewayScope } | null> {
  if (options?.doctorProfileId) {
    const scope: GatewayScope = { scope: "doctor", doctorProfileId: options.doctorProfileId };
    const docCfg = await getDecryptedGatewayConfig(scope, provider);
    if (docCfg && docCfg.isActive && docCfg.isConfigured) {
      return { config: docCfg, scope };
    }
  }
  const platformScope: GatewayScope = { scope: "platform" };
  const platCfg = await getDecryptedGatewayConfig(platformScope, provider);
  if (platCfg && platCfg.isActive && platCfg.isConfigured) {
    return { config: platCfg, scope: platformScope };
  }
  return null;
}

export async function resolveSslCommerzRuntimeConfig(options?: {
  doctorProfileId?: string | null;
}): Promise<ResolvedSslCommerzConfig> {
  const found = await resolveDecryptedProvider("sslcommerz", options);
  if (found) {
    const origin = validateAppOrigin();
    if (!origin) {
      throw new Error("Online payment gateway requires an HTTPS APP_URL outside local development.");
    }
    return {
      environment: found.config.mode,
      storeId: found.config.credentials.store_id ?? "",
      storePassword: found.config.credentials.store_password ?? "",
      appOrigin: origin.origin,
      timeoutMs: paymentGatewayConfig.providerTimeoutMs,
      attemptTtlMinutes: paymentGatewayConfig.attemptTtlMinutes,
    };
  }
  return requireSslCommerzConfig();
}

export async function resolveBkashRuntimeConfig(options?: {
  doctorProfileId?: string | null;
}): Promise<ResolvedBkashConfig> {
  const found = await resolveDecryptedProvider("bkash", options);
  if (found) {
    const origin = validateAppOrigin();
    if (!origin) {
      throw new Error("Online payment gateway requires an HTTPS APP_URL outside local development.");
    }
    const rawBase =
      found.config.credentials.base_url?.trim() ||
      (found.config.mode === "live"
        ? "https://tokenized.pay.bka.sh/v1.2.0-beta"
        : "https://tokenized.sandbox.bka.sh/v1.2.0-beta");
    const parsedBase = new URL(rawBase);
    if (parsedBase.protocol !== "https:") {
      throw new Error("bKash base URL must use HTTPS.");
    }
    return {
      environment: found.config.mode,
      baseUrl: parsedBase.toString().replace(/\/$/, ""),
      appKey: found.config.credentials.app_key ?? "",
      appSecret: found.config.credentials.app_secret ?? "",
      username: found.config.credentials.username ?? "",
      merchantPassword: found.config.credentials.password ?? "",
      ipnSecret: found.config.credentials.ipn_secret?.trim() || undefined,
      appOrigin: origin.origin,
      timeoutMs: paymentGatewayConfig.providerTimeoutMs,
      attemptTtlMinutes: paymentGatewayConfig.attemptTtlMinutes,
    };
  }

  return {
    ...requireBkashConfig(),
    ipnSecret: paymentGatewayConfig.bkashIpnSecret,
  };
}

export async function isRuntimeGatewayAvailable(
  provider: string,
  options?: { doctorProfileId?: string | null },
): Promise<boolean> {
  const id = provider.trim().toLowerCase() as GatewayProviderId;
  const active = await listActiveRuntimeGateways(options);
  return active.some((item) => item.provider === id);
}

export function epsBaseOrigin(mode: "sandbox" | "live"): string {
  return mode === "live" ? "https://pgapi.eps.com.bd" : "https://sandboxpgapi.eps.com.bd";
}

export function epsHmacHash(value: string, hashKey: string): string {
  return createHmac("sha512", hashKey).update(value, "utf8").digest("base64");
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 15_000,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let host = "gateway";
  try {
    host = new URL(url).hostname;
  } catch {}
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, status: response.status, data };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Payment gateway request timed out (${host}).`);
    }
    const cause = (err as { cause?: { code?: string; hostname?: string } } | undefined)?.cause;
    if (cause?.code) {
      throw new Error(
        `Payment gateway request failed: ${cause.code}${cause.hostname ? ` (${cause.hostname})` : ` (${host})`}`,
      );
    }
    throw new Error(`Payment gateway connection failed (${host}).`);
  } finally {
    clearTimeout(timer);
  }
}

export async function initiateExternalGatewayPayment(input: {
  provider: Exclude<GatewayProviderId, "sslcommerz" | "bkash">;
  accountId: string;
  userId: string;
  amount: number;
  returnTo?: string;
  billing: {
    addressLine1: string;
    city: string;
    district?: string | null;
    postalCode?: string | null;
  };
}): Promise<{ gatewayUrl: string; reference: string; transactionId: string }> {
  const origin = validateAppOrigin();
  if (!origin) {
    throw new Error("Online payment gateway requires an HTTPS APP_URL outside local development.");
  }

  const doctorProfileId = await resolveDoctorProfileIdForAccount(input.accountId);
  const resolved = await resolveDecryptedProvider(input.provider, { doctorProfileId });
  if (!resolved) {
    throw new Error(`${input.provider.toUpperCase()} gateway is not active or configured.`);
  }

  const account = await db.paymentAccount.findFirst({
    where: { id: input.accountId, userId: input.userId },
    include: {
      user: {
        select: {
          name: true,
          email: true,
          emailVerifiedAt: true,
          phone: true,
          phoneVerifiedAt: true,
        },
      },
    },
  });
  if (!account) throw new Error("Payment account was not found.");
  if (account.status === "REFUNDED") throw new Error("A refunded account cannot accept payment.");
  if (!account.user?.email || !account.user.emailVerifiedAt || !account.user.phone || !account.user.phoneVerifiedAt) {
    throw new Error("Online payment requires both a verified email address and a verified phone number.");
  }

  const spec = getGatewaySpec(input.provider)!;
  const reference = `GW-${spec.shortCode.toUpperCase()}-${randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
  const safeReturn = sanitizeSafeReturnPath(input.returnTo);
  const returnTag = safeReturn !== "/dashboard/payments" ? ` [returnTo:${safeReturn}]` : "";
  const docParam =
    resolved.scope.scope === "doctor"
      ? `&doctorId=${encodeURIComponent(resolved.scope.doctorProfileId)}`
      : "";
  const callbackSuccess = `${origin.origin}/api/payments/gateway/ipn/${input.provider}?ref=${encodeURIComponent(reference)}&outcome=success${docParam}`;
  const callbackCancel = `${origin.origin}/api/payments/gateway/ipn/${input.provider}?ref=${encodeURIComponent(reference)}&outcome=cancel${docParam}`;
  const callbackFail = `${origin.origin}/api/payments/gateway/ipn/${input.provider}?ref=${encodeURIComponent(reference)}&outcome=fail${docParam}`;

  const superseded = await db.paymentTransaction.updateMany({
    where: {
      accountId: account.id,
      status: "PENDING",
      method: "OTHER",
      transactionReference: { startsWith: "GW-" },
      note: { startsWith: "Initiated via " },
    },
    data: {
      status: "REJECTED",
      note: "Superseded by a new online payment session.",
    },
  });
  if (superseded.count > 0) {
    await refreshPaymentAccount(account.id, input.userId);
  }

  const pendingTx = await submitManualPayment({
    accountId: account.id,
    userId: input.userId,
    amount: Number(input.amount.toFixed(2)),
    method: "OTHER",
    transactionReference: reference,
    note: `Initiated via ${spec.name} (${resolved.config.mode.toUpperCase()})${returnTag}`,
  });

  const creds = resolved.config.credentials;

  try {
    if (input.provider === "stripe") {
      const currency = (account.currency || "BDT").toLowerCase();
      const unitAmount = Math.round(input.amount * 100);
      const body = new URLSearchParams({
        mode: "payment",
        success_url: `${callbackSuccess}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: callbackCancel,
        client_reference_id: reference,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": currency,
        "line_items[0][price_data][unit_amount]": String(unitAmount),
        "line_items[0][price_data][product_data][name]": account.description.slice(0, 120) || "Holy Life Payment",
        "metadata[reference]": reference,
        "metadata[accountId]": account.id,
      });
      const res = await fetchJsonWithTimeout("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.secret_key ?? ""}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body,
      });
      const url = typeof res.data.url === "string" ? res.data.url : "";
      if (!res.ok || !url) {
        const stripeErr = (res.data.error as { message?: string } | undefined)?.message;
        throw new Error(stripeErr || `Stripe Checkout API returned HTTP ${res.status}.`);
      }
      return { gatewayUrl: url, reference, transactionId: pendingTx.id };
    }

    if (input.provider === "uddoktapay") {
      const endpoint = (creds.base_url ?? "").trim();
      const res = await fetchJsonWithTimeout(endpoint, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "RT-UDDOKTAPAY-API-KEY": creds.api_key ?? "",
        },
        body: JSON.stringify({
          full_name: account.user.name,
          email: account.user.email,
          amount: input.amount.toFixed(2),
          metadata: { reference, accountId: account.id },
          redirect_url: callbackSuccess,
          return_type: "GET",
          cancel_url: callbackCancel,
          webhook_url: `${origin.origin}/api/payments/gateway/webhooks/uddoktapay${resolved.scope.scope === "doctor" ? `?doctorId=${encodeURIComponent(resolved.scope.doctorProfileId)}` : ""}`,
        }),
      });
      const paymentUrl = typeof res.data.payment_url === "string" ? res.data.payment_url : "";
      if (!res.ok || !paymentUrl) {
        throw new Error(
          typeof res.data.message === "string"
            ? res.data.message
            : `UddoktaPay API returned HTTP ${res.status}.`,
        );
      }
      return { gatewayUrl: paymentUrl, reference, transactionId: pendingTx.id };
    }

    if (input.provider === "aamarpay") {
      const endpoint =
        resolved.config.mode === "live"
          ? "https://secure.aamarpay.com/jsonpost.php"
          : "https://sandbox.aamarpay.com/jsonpost.php";
      const res = await fetchJsonWithTimeout(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          store_id: creds.store_id ?? "",
          signature_key: creds.signature_key ?? "",
          tran_id: reference,
          amount: input.amount.toFixed(2),
          currency: account.currency || "BDT",
          desc: account.description.slice(0, 120) || "Holy Life Payment",
          cus_name: account.user.name,
          cus_email: account.user.email,
          cus_phone: account.user.phone,
          cus_add1: input.billing.addressLine1,
          cus_city: input.billing.city,
          cus_country: "Bangladesh",
          success_url: callbackSuccess,
          fail_url: callbackFail,
          cancel_url: callbackCancel,
          type: "json",
        }),
      });
      const paymentUrl = typeof res.data.payment_url === "string" ? res.data.payment_url : "";
      if (!res.ok || !paymentUrl) {
        throw new Error(
          typeof res.data.reason === "string"
            ? res.data.reason
            : `aamarPay API returned HTTP ${res.status}.`,
        );
      }
      return { gatewayUrl: paymentUrl, reference, transactionId: pendingTx.id };
    }

    if (input.provider === "shurjopay") {
      const baseOrigin =
        resolved.config.mode === "live"
          ? "https://engine.shurjopayment.com"
          : "https://sandbox.shurjopayment.com";
      const tokenRes = await fetchJsonWithTimeout(`${baseOrigin}/api/get_token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: creds.username ?? "",
          password: creds.password ?? "",
        }),
      });
      const token = typeof tokenRes.data.token === "string" ? tokenRes.data.token : "";
      const storeId = tokenRes.data.store_id;
      const executeUrl = typeof tokenRes.data.execute_url === "string" ? tokenRes.data.execute_url : `${baseOrigin}/api/secret-pay`;
      if (!tokenRes.ok || !token) {
        throw new Error("ShurjoPay token authentication failed.");
      }
      const payRes = await fetchJsonWithTimeout(executeUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prefix: creds.prefix ?? "HL",
          token,
          store_id: storeId,
          order_id: reference,
          currency: account.currency || "BDT",
          amount: input.amount.toFixed(2),
          return_url: callbackSuccess,
          cancel_url: callbackCancel,
          customer_name: account.user.name,
          customer_phone: account.user.phone,
          customer_email: account.user.email,
          customer_address: input.billing.addressLine1,
          customer_city: input.billing.city,
          client_ip: "127.0.0.1",
        }),
      });
      const checkoutUrl = typeof payRes.data.checkout_url === "string" ? payRes.data.checkout_url : "";
      if (!payRes.ok || !checkoutUrl) {
        throw new Error("ShurjoPay did not return a checkout URL.");
      }
      const spOrderId = typeof payRes.data.sp_order_id === "string" ? payRes.data.sp_order_id.trim() : "";
      if (spOrderId) {
        await db.paymentTransaction.updateMany({
          where: { id: pendingTx.id, status: "PENDING" },
          data: {
            note: `Initiated via ${spec.name} (${resolved.config.mode.toUpperCase()}) [sp_order_id:${spOrderId}]${returnTag}`,
          },
        });
      }
      return { gatewayUrl: checkoutUrl, reference, transactionId: pendingTx.id };
    }

    if (input.provider === "eps") {
      const baseOrigin = epsBaseOrigin(resolved.config.mode);
      const userNameHash = epsHmacHash(creds.username ?? "", creds.hash_key ?? "");
      const tokenRes = await fetchJsonWithTimeout(`${baseOrigin}/v1/Auth/GetToken`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hash": userNameHash,
        },
        body: JSON.stringify({
          userName: creds.username ?? "",
          password: creds.password ?? "",
        }),
      });
      const jwt =
        typeof tokenRes.data.token === "string"
          ? tokenRes.data.token
          : typeof tokenRes.data.Token === "string"
            ? tokenRes.data.Token
            : "";
      if (!tokenRes.ok || !jwt) {
        const epsMsg =
          typeof tokenRes.data.errorMessage === "string"
            ? tokenRes.data.errorMessage
            : typeof tokenRes.data.ErrorMessage === "string"
              ? tokenRes.data.ErrorMessage
              : "";
        throw new Error(
          epsMsg.trim()
            ? `EPS authentication failed: ${epsMsg.trim()}`
            : `EPS authentication failed (HTTP ${tokenRes.status}).`,
        );
      }
      const initHash = epsHmacHash(reference, creds.hash_key ?? "");
      const customerPostal = input.billing.postalCode?.trim() || "1000";
      const customerState = input.billing.district?.trim() || input.billing.city || "Dhaka";
      const payRes = await fetchJsonWithTimeout(`${baseOrigin}/v1/EPSEngine/InitializeEPS`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${jwt}`,
          "x-hash": initHash,
        },
        body: JSON.stringify({
          storeId: creds.store_id ?? "",
          merchantId: creds.merchant_id ?? "",
          merchantTransactionId: reference,
          CustomerOrderId: reference,
          transactionTypeId: 1,
          financialEntityId: 0,
          transitionStatusId: 0,
          totalAmount: Number(input.amount.toFixed(2)),
          ipAddress: "127.0.0.1",
          version: "1",
          successUrl: callbackSuccess,
          failUrl: callbackFail,
          cancelUrl: callbackCancel,
          customerName: account.user.name,
          customerEmail: account.user.email,
          customerAddress: input.billing.addressLine1,
          customerAddress2: input.billing.district?.trim() || input.billing.city,
          customerCity: input.billing.city,
          customerState,
          customerPostcode: customerPostal,
          customerCountry: "BD",
          customerPhone: account.user.phone,
          shipmentName: account.user.name,
          shipmentAddress: input.billing.addressLine1,
          shipmentAddress2: input.billing.district?.trim() || input.billing.city,
          shipmentCity: input.billing.city,
          shipmentState: customerState,
          shipmentPostcode: customerPostal,
          shipmentCountry: "BD",
          valueA: account.id,
          valueB: account.referenceCode,
          valueC: account.domain,
          valueD: "",
          shippingMethod: "NO",
          noOfItem: "1",
          productName: account.description.slice(0, 120) || "Holy Life Payment",
          productProfile: "general",
          productCategory: account.domain === "HEALTHCARE" ? "Healthcare" : "General",
        }),
      });
      const redirectUrl =
        typeof payRes.data.RedirectURL === "string"
          ? payRes.data.RedirectURL
          : typeof payRes.data.redirectURL === "string"
            ? payRes.data.redirectURL
            : "";
      if (!payRes.ok || !redirectUrl) {
        const epsInitMsg =
          typeof payRes.data.ErrorMessage === "string"
            ? payRes.data.ErrorMessage
            : typeof payRes.data.errorMessage === "string"
              ? payRes.data.errorMessage
              : "";
        throw new Error(
          epsInitMsg.trim()
            ? `EPS initialization failed: ${epsInitMsg.trim()}`
            : `EPS did not return a payment redirect URL (HTTP ${payRes.status}).`,
        );
      }
      return { gatewayUrl: redirectUrl, reference, transactionId: pendingTx.id };
    }

    throw new Error(
      `${spec.name} requires server-side RSA signing confirmation; please verify your Nagad keys or select bKash / SSLCommerz / Stripe.`,
    );
  } catch (err) {
    // Reject the freshly created pending transaction if gateway handoff never succeeded so balance isn't locked
    await db.paymentTransaction.updateMany({
      where: { id: pendingTx.id, status: "PENDING" },
      data: {
        status: "REJECTED",
        note: `Gateway session failed: ${(err instanceof Error ? err.message : "Error").slice(0, 200)}`,
      },
    });
    await refreshPaymentAccount(account.id, input.userId).catch(() => undefined);
    throw err;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length > 0 && bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function verifyStripeSignatureHeader(header: string | null, rawBody: string, secret: string): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : [kv.trim(), ""];
    }),
  );
  if (!parts.t || !parts.v1) return false;
  const expected = createHmac("sha256", secret)
    .update(`${parts.t}.${rawBody}`, "utf8")
    .digest("hex");
  return safeEqualText(parts.v1, expected);
}

export async function verifyAndSettleExternalWebhook(input: {
  provider: Exclude<GatewayProviderId, "sslcommerz" | "bkash">;
  rawBody: string;
  headers: Headers;
  doctorProfileId?: string | null;
}): Promise<{ ok: boolean; status: number; settled: boolean; message: string }> {
  const resolved = await resolveDecryptedProvider(input.provider, {
    doctorProfileId: input.doctorProfileId,
  });
  if (!resolved) {
    return { ok: false, status: 404, settled: false, message: "Gateway configuration not active." };
  }

  const creds = resolved.config.credentials;
  const expectedSecret =
    creds.webhook_secret?.trim() ||
    creds.api_key?.trim() ||
    creds.signature_key?.trim() ||
    "";

  if (input.provider === "stripe") {
    const sig = input.headers.get("stripe-signature");
    if (creds.webhook_secret?.trim()) {
      if (!verifyStripeSignatureHeader(sig, input.rawBody, creds.webhook_secret.trim())) {
        return { ok: false, status: 401, settled: false, message: "Invalid Stripe signature." };
      }
    } else {
      return { ok: false, status: 401, settled: false, message: "Stripe webhook secret is not configured." };
    }
  } else {
    const presented =
      input.headers.get("rt-uddoktapay-api-key") ||
      input.headers.get("x-webhook-secret") ||
      input.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
      "";
    if (!expectedSecret || !safeEqualText(presented.trim(), expectedSecret)) {
      return { ok: false, status: 401, settled: false, message: "Invalid webhook secret." };
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(input.rawBody) as Record<string, unknown>;
  } catch {
    return { ok: false, status: 400, settled: false, message: "Invalid JSON payload." };
  }

  let reference = "";
  let paid = false;
  let failed = false;

  if (input.provider === "stripe") {
    const eventType = String(payload.type ?? "");
    const obj = ((payload.data as Record<string, unknown> | undefined)?.object ?? {}) as Record<string, unknown>;
    const meta = (obj.metadata ?? {}) as Record<string, unknown>;
    reference = String(meta.reference ?? obj.client_reference_id ?? "").trim();
    paid = eventType === "checkout.session.completed" && obj.payment_status === "paid";
    failed = eventType === "checkout.session.expired";
  } else {
    const meta = (payload.metadata ?? {}) as Record<string, unknown>;
    reference = String(
      meta.reference ?? payload.tran_id ?? payload.merchantTransactionId ?? payload.order_id ?? "",
    ).trim();
    const statusText = String(payload.status ?? payload.pay_status ?? "").trim().toLowerCase();
    paid = ["completed", "paid", "success", "successful", "valid", "validated"].includes(statusText);
    failed = ["failed", "cancelled", "canceled", "rejected", "expired"].includes(statusText);
  }

  if (!reference) {
    return { ok: true, status: 202, settled: false, message: "Webhook acknowledged (no matching reference)." };
  }

  const tx = await db.paymentTransaction.findFirst({
    where: { transactionReference: reference },
    include: { account: true },
  });
  if (!tx) {
    return { ok: true, status: 202, settled: false, message: "Transaction reference not found." };
  }
  if (tx.status === "VERIFIED") {
    return { ok: true, status: 200, settled: true, message: "Already verified." };
  }

  if (paid && tx.status === "PENDING") {
    await db.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: "VERIFIED",
        verifiedAt: new Date(),
        note: `Verified via ${input.provider.toUpperCase()} webhook (${reference})`,
      },
    });
    await refreshPaymentAccount(tx.accountId, tx.account.userId);
    await createDashboardNotification({
      userId: tx.account.userId,
      dedupeKey: `gateway:ext:${tx.id}:verified`,
      kind: "SUCCESS",
      department: tx.account.domain === "COMMERCE" ? "COMMERCE" : "HEALTHCARE",
      title: "Online payment verified",
      message: `${tx.code} · ${tx.account.currency} ${Number(tx.amount).toFixed(2)}`,
      href: "/dashboard/payments",
    });
    await writeAuditLog({
      actorId: tx.account.userId ?? undefined,
      action: "UPDATE",
      department: tx.account.domain === "COMMERCE" ? "COMMERCE" : "HEALTHCARE",
      targetType: "PaymentTransaction",
      targetId: tx.id,
      metadata: { provider: input.provider, reference, status: "VERIFIED" },
    });
    return { ok: true, status: 200, settled: true, message: "Payment verified via webhook." };
  }

  if (failed && tx.status === "PENDING") {
    await db.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: "REJECTED",
        note: `Marked ${failed ? "failed" : "cancelled"} via ${input.provider.toUpperCase()} webhook`,
      },
    });
    await refreshPaymentAccount(tx.accountId, tx.account.userId);
  }

  return { ok: true, status: 200, settled: false, message: "Webhook processed." };
}

export function parseCallbackParams(rawUrl: string): URLSearchParams {
  const qIndex = rawUrl.indexOf("?");
  if (qIndex === -1) return new URLSearchParams();
  const rawQuery = rawUrl
    .slice(qIndex + 1)
    .replace(/%3f([a-zA-Z0-9_]+)%3d/gi, "&$1=")
    .replace(/%3f/gi, "&")
    .replace(/\?/g, "&");
  return new URLSearchParams(rawQuery);
}

async function settleVerifiedExternalTransaction(input: {
  tx: {
    id: string;
    code: string;
    status: string;
    amount: unknown;
    accountId: string;
    account: {
      userId: string | null;
      currency: string;
      domain: string;
      referenceType: string;
      referenceId: string;
    };
  };
  provider: string;
  reference: string;
  verifiedNote: string;
}) {
  if (input.tx.status === "VERIFIED") return;
  if (input.tx.status === "PENDING") {
    await db.paymentTransaction.update({
      where: { id: input.tx.id },
      data: {
        status: "VERIFIED",
        verifiedAt: new Date(),
        note: input.verifiedNote,
      },
    });
    await refreshPaymentAccount(input.tx.accountId, input.tx.account.userId);
    await createDashboardNotification({
      userId: input.tx.account.userId,
      dedupeKey: `gateway:ext:${input.tx.id}:verified`,
      kind: "SUCCESS",
      department: input.tx.account.domain === "COMMERCE" ? "COMMERCE" : "HEALTHCARE",
      title: "Online payment verified",
      message: `${input.tx.code} · ${input.tx.account.currency} ${Number(input.tx.amount).toFixed(2)}`,
      href: "/dashboard/payments",
    });

    if (
      input.tx.account.domain === "HEALTHCARE" &&
      input.tx.account.referenceType === "Appointment"
    ) {
      const appointment = await db.appointment.findUnique({
        where: { id: input.tx.account.referenceId },
        select: {
          id: true,
          code: true,
          doctor: { select: { userId: true } },
        },
      });
      if (appointment) {
        await createDashboardNotification({
          userId: appointment.doctor.userId,
          dedupeKey: `gateway:ext:${input.tx.id}:doctor-verified`,
          kind: "SUCCESS",
          department: "HEALTHCARE",
          title: "Appointment fee paid",
          message: `${appointment.code} · ${input.tx.account.currency} ${Number(input.tx.amount).toFixed(2)} (${input.provider.toUpperCase()})`,
          href: `/admin/healthcare/appointments/${appointment.id}`,
        });
      }
    }

    await notifySuperAdmins({
      dedupeKey: `gateway:ext:${input.tx.id}:super-admin-verified`,
      kind: "INFO",
      department: input.tx.account.domain === "COMMERCE" ? "COMMERCE" : "HEALTHCARE",
      title: `Online payment settled (${input.provider.toUpperCase()})`,
      message: `${input.tx.code} · ${input.tx.account.currency} ${Number(input.tx.amount).toFixed(2)}`,
      href: "/admin/finance",
      excludeUserId: input.tx.account.userId ?? undefined,
    });

    await writeAuditLog({
      actorId: input.tx.account.userId ?? undefined,
      action: "UPDATE",
      department: input.tx.account.domain === "COMMERCE" ? "COMMERCE" : "HEALTHCARE",
      targetType: "PaymentTransaction",
      targetId: input.tx.id,
      metadata: { provider: input.provider, reference: input.reference, status: "VERIFIED" },
    });
  }
}

export async function verifyExternalGatewayCallback(input: {
  provider: Exclude<GatewayProviderId, "sslcommerz" | "bkash">;
  reference: string;
  doctorProfileId?: string | null;
  queryParams?: URLSearchParams;
}): Promise<{ ok: boolean; settled: boolean; message: string }> {
  const tx = await db.paymentTransaction.findFirst({
    where: { transactionReference: input.reference },
    include: { account: true },
  });
  if (!tx) {
    return { ok: false, settled: false, message: "Transaction reference not found." };
  }
  if (tx.status === "VERIFIED") {
    return { ok: true, settled: true, message: "Already verified." };
  }

  const dbDoctorId = await resolveDoctorProfileIdForAccount(tx.accountId);
  const sanitizedInputDocId = input.doctorProfileId?.split(/[?&]/)[0]?.trim() || null;
  const resolvedDoctorId = dbDoctorId ?? sanitizedInputDocId;
  const resolved = await resolveDecryptedProvider(input.provider, {
    doctorProfileId: resolvedDoctorId,
  });
  if (!resolved) {
    return {
      ok: false,
      settled: false,
      message: `${input.provider.toUpperCase()} gateway configuration not active.`,
    };
  }

  const creds = resolved.config.credentials;

  if (input.provider === "eps") {
    const baseOrigin = epsBaseOrigin(resolved.config.mode);
    const tokenRes = await fetchJsonWithTimeout(`${baseOrigin}/v1/Auth/GetToken`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hash": epsHmacHash(creds.username ?? "", creds.hash_key ?? ""),
      },
      body: JSON.stringify({
        userName: creds.username ?? "",
        password: creds.password ?? "",
      }),
    });
    const jwt =
      typeof tokenRes.data.token === "string"
        ? tokenRes.data.token
        : typeof tokenRes.data.Token === "string"
          ? tokenRes.data.Token
          : "";
    if (!tokenRes.ok || !jwt) {
      return { ok: false, settled: false, message: "EPS verification authentication failed." };
    }

    const checkUrl = new URL(`${baseOrigin}/v1/EPSEngine/CheckMerchantTransactionStatus`);
    checkUrl.searchParams.set("merchantTransactionId", input.reference);
    const checkEps = () =>
      fetchJsonWithTimeout(checkUrl.toString(), {
        method: "GET",
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${jwt}`,
          "x-hash": epsHmacHash(input.reference, creds.hash_key ?? ""),
        },
      });
    let statusRes = await checkEps();
    let statusText = String(statusRes.data.Status ?? statusRes.data.status ?? "")
      .trim()
      .toLowerCase();
    if (statusRes.ok && (statusText === "pending" || statusText === "initiated" || !statusText)) {
      await new Promise((r) => setTimeout(r, 1000));
      statusRes = await checkEps();
      statusText = String(statusRes.data.Status ?? statusRes.data.status ?? "")
        .trim()
        .toLowerCase();
    }
    const paid = statusRes.ok && ["success", "completed", "paid"].includes(statusText);
    const rawTotal = statusRes.data.TotalAmount ?? statusRes.data.totalAmount;
    const verifiedAmount = rawTotal !== undefined && rawTotal !== null ? Number(rawTotal) : null;
    const amountMatches =
      verifiedAmount === null ||
      (!Number.isNaN(verifiedAmount) && Math.abs(verifiedAmount - Number(tx.amount)) <= 0.01);

    if (!paid || !amountMatches) {
      return {
        ok: false,
        settled: false,
        message: `EPS transaction status check returned ${statusText || `HTTP ${statusRes.status}`}.`,
      };
    }

    await settleVerifiedExternalTransaction({
      tx,
      provider: "eps",
      reference: input.reference,
      verifiedNote: `Verified via EPS CheckMerchantTransactionStatus (${input.reference})`,
    });
    return { ok: true, settled: true, message: "EPS payment verified." };
  }

  if (input.provider === "shurjopay") {
    const spOrderFromNote =
      tx.note?.match(/\[sp_order_id:([^\]]+)\]/)?.[1]?.trim() ?? "";
    const orderId = input.queryParams?.get("order_id")?.trim() || spOrderFromNote;
    if (!orderId) {
      return { ok: false, settled: false, message: "ShurjoPay order_id missing for verification." };
    }
    const baseOrigin =
      resolved.config.mode === "live"
        ? "https://engine.shurjopayment.com"
        : "https://sandbox.shurjopayment.com";
    const tokenRes = await fetchJsonWithTimeout(`${baseOrigin}/api/get_token`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: creds.username ?? "",
        password: creds.password ?? "",
      }),
    });
    const token = typeof tokenRes.data.token === "string" ? tokenRes.data.token : "";
    if (!tokenRes.ok || !token) {
      return { ok: false, settled: false, message: "ShurjoPay verification auth failed." };
    }

    const verifyOnce = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      try {
        const verifyRes = await fetch(`${baseOrigin}/api/verification`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ order_id: orderId }),
          signal: controller.signal,
          cache: "no-store",
        });
        if (!verifyRes.ok) {
          return { ok: false, status: verifyRes.status, json: null as unknown };
        }
        return {
          ok: true,
          status: verifyRes.status,
          json: (await verifyRes.json().catch(() => null)) as unknown,
        };
      } finally {
        clearTimeout(timer);
      }
    };

    let verifyOut = await verifyOnce();
    if (!verifyOut.ok) {
      return {
        ok: false,
        settled: false,
        message: `ShurjoPay verification returned HTTP ${verifyOut.status}.`,
      };
    }

    let item = Array.isArray(verifyOut.json)
      ? (verifyOut.json[0] as Record<string, unknown> | undefined)
      : (verifyOut.json as Record<string, unknown> | null);
    let spCode = Number(item?.sp_code ?? 0);
    let bankStatus = String(item?.bank_status ?? "").trim().toLowerCase();
    let txStatus = String(item?.transaction_status ?? "").trim().toLowerCase();
    if (spCode === 1068 || (!bankStatus && txStatus !== "success")) {
      await new Promise((r) => setTimeout(r, 1000));
      verifyOut = await verifyOnce();
      if (verifyOut.ok) {
        item = Array.isArray(verifyOut.json)
          ? (verifyOut.json[0] as Record<string, unknown> | undefined)
          : (verifyOut.json as Record<string, unknown> | null);
        spCode = Number(item?.sp_code ?? 0);
        bankStatus = String(item?.bank_status ?? "").trim().toLowerCase();
        txStatus = String(item?.transaction_status ?? "").trim().toLowerCase();
      }
    }

    const paid =
      spCode === 1000 ||
      bankStatus === "success" ||
      bankStatus === "completed" ||
      txStatus === "success";
    const verifiedAmount = item?.amount != null ? Number(item.amount) : null;
    const amountMatches =
      verifiedAmount === null ||
      (!Number.isNaN(verifiedAmount) && Math.abs(verifiedAmount - Number(tx.amount)) <= 0.01);

    if (!paid || !amountMatches) {
      return {
        ok: false,
        settled: false,
        message: `ShurjoPay verification returned ${item?.sp_message || bankStatus || "unpaid"}.`,
      };
    }

    await settleVerifiedExternalTransaction({
      tx,
      provider: "shurjopay",
      reference: input.reference,
      verifiedNote: `Verified via ShurjoPay API (${orderId})`,
    });
    return { ok: true, settled: true, message: "ShurjoPay payment verified." };
  }

  if (input.provider === "stripe") {
    const sessionId = input.queryParams?.get("session_id")?.trim() || "";
    if (!sessionId) {
      return { ok: false, settled: false, message: "Stripe session_id missing for callback verification." };
    }
    const sessionRes = await fetchJsonWithTimeout(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${creds.secret_key ?? ""}` },
      },
    );
    const meta = (sessionRes.data.metadata ?? {}) as Record<string, unknown>;
    const paid =
      sessionRes.ok &&
      sessionRes.data.payment_status === "paid" &&
      String(meta.reference ?? sessionRes.data.client_reference_id ?? "") === input.reference;
    if (!paid) {
      return { ok: false, settled: false, message: "Stripe checkout session not paid yet." };
    }
    await settleVerifiedExternalTransaction({
      tx,
      provider: "stripe",
      reference: input.reference,
      verifiedNote: `Verified via Stripe Session (${sessionId})`,
    });
    return { ok: true, settled: true, message: "Stripe payment verified." };
  }

  if (input.provider === "aamarpay") {
    const baseOrigin =
      resolved.config.mode === "live"
        ? "https://secure.aamarpay.com"
        : "https://sandbox.aamarpay.com";
    const checkUrl = new URL(`${baseOrigin}/api/v1/trxcheck/request.php`);
    checkUrl.searchParams.set("request_id", input.reference);
    checkUrl.searchParams.set("store_id", creds.store_id ?? "");
    checkUrl.searchParams.set("signature_key", creds.signature_key ?? "");
    checkUrl.searchParams.set("type", "json");
    const statusRes = await fetchJsonWithTimeout(checkUrl.toString(), { method: "GET" });
    const payStatus = String(statusRes.data.pay_status ?? "").trim().toLowerCase();
    const verifiedAmount = statusRes.data.amount != null ? Number(statusRes.data.amount) : null;
    const paid =
      statusRes.ok &&
      payStatus === "successful" &&
      (verifiedAmount === null || Math.abs(verifiedAmount - Number(tx.amount)) <= 0.01);
    if (!paid) {
      return { ok: false, settled: false, message: `aamarPay check returned ${payStatus || "unpaid"}.` };
    }
    await settleVerifiedExternalTransaction({
      tx,
      provider: "aamarpay",
      reference: input.reference,
      verifiedNote: `Verified via aamarPay API (${input.reference})`,
    });
    return { ok: true, settled: true, message: "aamarPay payment verified." };
  }

  if (input.provider === "uddoktapay") {
    const invoiceId = input.queryParams?.get("invoice_id")?.trim() || "";
    if (!invoiceId) {
      return { ok: false, settled: false, message: "UddoktaPay invoice_id missing for verification." };
    }
    const checkoutUrl = new URL((creds.base_url ?? "").trim());
    const verifyEndpoint = `${checkoutUrl.origin}/api/verify-payment`;
    const verifyRes = await fetchJsonWithTimeout(verifyEndpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "RT-UDDOKTAPAY-API-KEY": creds.api_key ?? "",
      },
      body: JSON.stringify({ invoice_id: invoiceId }),
    });
    const statusText = String(verifyRes.data.status ?? "").trim().toUpperCase();
    const meta = (verifyRes.data.metadata ?? {}) as Record<string, unknown>;
    const paid =
      verifyRes.ok &&
      statusText === "COMPLETED" &&
      String(meta.reference ?? "") === input.reference;
    if (!paid) {
      return { ok: false, settled: false, message: `UddoktaPay verify returned ${statusText || "unpaid"}.` };
    }
    await settleVerifiedExternalTransaction({
      tx,
      provider: "uddoktapay",
      reference: input.reference,
      verifiedNote: `Verified via UddoktaPay (${invoiceId})`,
    });
    return { ok: true, settled: true, message: "UddoktaPay payment verified." };
  }

  return { ok: false, settled: false, message: "Callback verification deferred to IPN webhook." };
}

export async function verifyEpsCallbackTransaction(input: {
  reference: string;
  doctorProfileId?: string | null;
}): Promise<{ ok: boolean; settled: boolean; message: string }> {
  return verifyExternalGatewayCallback({
    provider: "eps",
    reference: input.reference,
    doctorProfileId: input.doctorProfileId,
  });
}

export async function rejectExternalPendingTransaction(input: {
  provider: string;
  reference: string;
  outcome: "cancel" | "fail";
}): Promise<void> {
  if (!input.reference.trim()) return;
  const tx = await db.paymentTransaction.findFirst({
    where: { transactionReference: input.reference, status: "PENDING" },
    include: { account: { select: { userId: true } } },
  });
  if (!tx) return;

  await db.paymentTransaction.updateMany({
    where: { id: tx.id, status: "PENDING" },
    data: {
      status: "REJECTED",
      note: `Marked ${input.outcome === "cancel" ? "cancelled" : "failed"} via ${input.provider.toUpperCase()} callback`,
    },
  });
  await refreshPaymentAccount(tx.accountId, tx.account.userId);
}
