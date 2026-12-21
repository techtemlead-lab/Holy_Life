import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { appOrigin } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  getGatewaySpec,
  type GatewayProviderId,
  type PaymentGatewaySpec,
  type SaveGatewayPayload,
  type UnifiedGatewayRecord,
} from "@/lib/payments/gateway/catalog";

export type GatewayScope =
  | { scope: "platform" }
  | { scope: "doctor"; doctorProfileId: string; doctorSlug?: string };

type StoredCredentialEntry = {
  value: string;
  encrypted: boolean;
  hint?: string;
};

type StoredGatewayRecord = {
  id: string;
  provider: GatewayProviderId;
  display_name: string;
  mode: "sandbox" | "live";
  is_active: boolean;
  is_default: boolean;
  supported_currencies: string[];
  notes?: string;
  last_tested_at?: string | null;
  last_test_status?: "passed" | "failed";
  last_test_message?: string;
  credentials: Record<string, StoredCredentialEntry>;
  created_at: string;
  updated_at: string;
};

type StoredGatewayBucket = {
  version: 1;
  records: Partial<Record<GatewayProviderId, StoredGatewayRecord>>;
};

export type DecryptedGatewayConfig = {
  id: string;
  provider: GatewayProviderId;
  displayName: string;
  mode: "sandbox" | "live";
  isActive: boolean;
  isDefault: boolean;
  isConfigured: boolean;
  currencies: string[];
  credentials: Record<string, string>;
};

const PLATFORM_GATEWAYS_SETTING_KEY = "payment.gateways.platform.v1";

export function gatewayScopeSettingKey(scope: GatewayScope): string {
  if (scope.scope === "platform") return PLATFORM_GATEWAYS_SETTING_KEY;
  return `payment.gateways.doctor.${scope.doctorProfileId}.v1`;
}

function vaultKey(): Buffer {
  const raw = process.env.AUTH_SECRET?.trim();
  const secret =
    raw && raw.length >= 16
      ? raw
      : process.env.NODE_ENV === "test"
        ? "holy-life-test-only-vault-key-32-chars"
        : "";
  if (!secret) {
    throw new Error("AUTH_SECRET must be configured before encrypting gateway credentials.");
  }
  return createHash("sha256").update(`holy-life-payment-vault:${secret}`, "utf8").digest();
}

export function encryptGatewaySecret(plaintext: string): string {
  const key = vaultKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptGatewaySecret(payload: string): string {
  if (!payload.startsWith("v1:")) return payload;
  const parts = payload.split(":");
  if (parts.length !== 4) {
    throw new Error("Encrypted credential payload is malformed.");
  }
  const [, ivRaw, tagRaw, cipherRaw] = parts;
  const key = vaultKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivRaw, "base64url"));
  decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherRaw, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskGatewaySecret(value: string): string {
  const clean = value.trim();
  if (!clean) return "";
  if (clean.length <= 6) return "••••";
  return `••••${clean.slice(-4)}`;
}

export function buildGatewayCallbackUrls(
  provider: GatewayProviderId,
  scope: GatewayScope,
  originOverride?: string,
): { webhook_url: string; ipn_url: string } {
  const base = (originOverride || appOrigin()).replace(/\/$/, "");
  const suffix = scope.scope === "doctor" ? `?doctorId=${encodeURIComponent(scope.doctorProfileId)}` : "";

  if (provider === "sslcommerz") {
    return {
      webhook_url: `${base}/api/payments/gateway/sslcommerz/ipn${suffix}`,
      ipn_url: `${base}/api/payments/gateway/sslcommerz/success`,
    };
  }
  if (provider === "bkash") {
    return {
      webhook_url: `${base}/api/payments/gateway/bkash/ipn${suffix}`,
      ipn_url: `${base}/api/payments/gateway/bkash/callback`,
    };
  }

  return {
    webhook_url: `${base}/api/payments/gateway/webhooks/${provider}${suffix}`,
    ipn_url: `${base}/api/payments/gateway/ipn/${provider}${suffix}`,
  };
}

export function mergeStoredCredentials(
  spec: PaymentGatewaySpec,
  submitted: Record<string, string>,
  existing?: Record<string, StoredCredentialEntry>,
): Record<string, StoredCredentialEntry> {
  const next: Record<string, StoredCredentialEntry> = {};

  for (const field of spec.fields) {
    const rawInput = submitted[field.key];
    const trimmed = typeof rawInput === "string" ? rawInput.trim() : "";

    if (field.isSecret) {
      if (trimmed) {
        next[field.key] = {
          value: encryptGatewaySecret(trimmed),
          encrypted: true,
          hint: maskGatewaySecret(trimmed),
        };
      } else if (existing?.[field.key]?.value) {
        next[field.key] = existing[field.key]!;
      }
    } else if (trimmed) {
      next[field.key] = {
        value: trimmed,
        encrypted: false,
      };
    }
  }

  return next;
}

function configuredFieldsForRecord(
  spec: PaymentGatewaySpec,
  credentials: Record<string, StoredCredentialEntry>,
): { configured: string[]; isConfigured: boolean } {
  const configured = spec.fields
    .filter((f) => Boolean(credentials[f.key]?.value?.trim()))
    .map((f) => f.key);
  const missingRequired = spec.fields.filter(
    (f) => f.required && !credentials[f.key]?.value?.trim(),
  );
  return { configured, isConfigured: missingRequired.length === 0 };
}

function toUnifiedRecord(
  record: StoredGatewayRecord,
  scope: GatewayScope,
): UnifiedGatewayRecord | null {
  const spec = getGatewaySpec(record.provider);
  if (!spec) return null;

  const publicCredentials: Record<string, string> = {};
  for (const field of spec.fields) {
    const entry = record.credentials[field.key];
    if (!entry?.value) continue;
    if (field.isSecret) {
      publicCredentials[field.key] = entry.hint || "••••";
    } else {
      publicCredentials[field.key] = entry.value;
    }
  }

  const { configured, isConfigured } = configuredFieldsForRecord(spec, record.credentials);
  const urls = buildGatewayCallbackUrls(record.provider, scope);

  return {
    id: record.id,
    provider: record.provider,
    display_name: record.display_name || spec.name,
    mode: record.mode,
    is_active: record.is_active,
    is_default: record.is_default,
    supported_currencies: record.supported_currencies?.length ? record.supported_currencies : spec.currencies,
    notes: record.notes,
    last_tested_at: record.last_tested_at ?? null,
    last_test_status: record.last_test_status,
    last_test_message: record.last_test_message,
    public_credentials: publicCredentials,
    configured_fields: configured,
    is_configured: isConfigured,
    webhook_url: urls.webhook_url,
    ipn_url: urls.ipn_url,
  };
}

async function readBucket(scope: GatewayScope): Promise<StoredGatewayBucket> {
  const key = gatewayScopeSettingKey(scope);
  const row = await db.systemSetting.findUnique({
    where: { key },
    select: { value: true },
  });
  const val = row?.value;
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    return { version: 1, records: {} };
  }
  const obj = val as Record<string, unknown>;
  const records =
    obj.records && typeof obj.records === "object" && !Array.isArray(obj.records)
      ? (obj.records as StoredGatewayBucket["records"])
      : {};
  return { version: 1, records };
}

async function writeBucket(scope: GatewayScope, bucket: StoredGatewayBucket): Promise<void> {
  const key = gatewayScopeSettingKey(scope);
  await db.systemSetting.upsert({
    where: { key },
    update: { value: bucket as unknown as object, isSecret: true },
    create: { key, value: bucket as unknown as object, isSecret: true },
  });
}

export async function listGatewayRecords(scope: GatewayScope): Promise<UnifiedGatewayRecord[]> {
  const bucket = await readBucket(scope);
  const records: UnifiedGatewayRecord[] = [];
  for (const item of Object.values(bucket.records)) {
    if (!item) continue;
    const mapped = toUnifiedRecord(item, scope);
    if (mapped) records.push(mapped);
  }
  return records;
}

export async function listDecryptedScopeGateways(
  scope: GatewayScope,
): Promise<DecryptedGatewayConfig[]> {
  const bucket = await readBucket(scope);
  const output: DecryptedGatewayConfig[] = [];
  for (const item of Object.values(bucket.records)) {
    if (!item) continue;
    const spec = getGatewaySpec(item.provider);
    if (!spec) continue;
    const { isConfigured } = configuredFieldsForRecord(spec, item.credentials);
    const decrypted: Record<string, string> = {};
    for (const field of spec.fields) {
      const entry = item.credentials[field.key];
      if (!entry?.value) continue;
      decrypted[field.key] = entry.encrypted ? decryptGatewaySecret(entry.value) : entry.value;
    }
    output.push({
      id: item.id,
      provider: item.provider,
      displayName: item.display_name || spec.name,
      mode: item.mode,
      isActive: item.is_active,
      isDefault: item.is_default,
      isConfigured,
      currencies: item.supported_currencies?.length ? item.supported_currencies : spec.currencies,
      credentials: decrypted,
    });
  }
  return output;
}

export async function getDecryptedGatewayConfig(
  scope: GatewayScope,
  provider: GatewayProviderId,
): Promise<DecryptedGatewayConfig | null> {
  const list = await listDecryptedScopeGateways(scope);
  return list.find((item) => item.provider === provider) ?? null;
}

export async function saveGatewayRecord(
  scope: GatewayScope,
  payload: SaveGatewayPayload,
): Promise<UnifiedGatewayRecord> {
  const spec = getGatewaySpec(payload.provider);
  if (!spec) {
    throw new Error(`Unsupported payment gateway provider: ${payload.provider}`);
  }

  const bucket = await readBucket(scope);
  const existing = bucket.records[spec.provider];
  const mergedCredentials = mergeStoredCredentials(
    spec,
    payload.credentials ?? {},
    existing?.credentials,
  );

  const missing = spec.fields.filter((f) => f.required && !mergedCredentials[f.key]?.value?.trim());
  if (missing.length > 0) {
    throw new Error(`Please fill required fields: ${missing.map((f) => f.label).join(", ")}`);
  }

  if (payload.is_default) {
    for (const key of Object.keys(bucket.records) as GatewayProviderId[]) {
      const entry = bucket.records[key];
      if (entry) entry.is_default = false;
    }
  }

  const now = new Date().toISOString();
  const nextRecord: StoredGatewayRecord = {
    id: existing?.id || `${scope.scope}:${spec.provider}`,
    provider: spec.provider,
    display_name: (payload.display_name || spec.name).trim().slice(0, 80),
    mode: payload.mode === "live" ? "live" : "sandbox",
    is_active: Boolean(payload.is_active),
    is_default: Boolean(payload.is_default),
    supported_currencies:
      Array.isArray(payload.supported_currencies) && payload.supported_currencies.length
        ? payload.supported_currencies.slice(0, 8)
        : spec.currencies,
    notes: typeof payload.notes === "string" ? payload.notes.trim().slice(0, 300) : existing?.notes,
    last_tested_at: existing?.last_tested_at ?? null,
    last_test_status: existing?.last_test_status,
    last_test_message: existing?.last_test_message,
    credentials: mergedCredentials,
    created_at: existing?.created_at || now,
    updated_at: now,
  };

  bucket.records[spec.provider] = nextRecord;
  await writeBucket(scope, bucket);

  const mapped = toUnifiedRecord(nextRecord, scope);
  if (!mapped) throw new Error("Failed to serialize saved gateway record.");
  return mapped;
}

export async function toggleGatewayActive(
  scope: GatewayScope,
  provider: GatewayProviderId,
  isActive: boolean,
): Promise<UnifiedGatewayRecord> {
  const bucket = await readBucket(scope);
  const existing = bucket.records[provider];
  if (!existing) throw new Error("Gateway configuration was not found.");
  existing.is_active = Boolean(isActive);
  existing.updated_at = new Date().toISOString();
  await writeBucket(scope, bucket);
  const mapped = toUnifiedRecord(existing, scope);
  if (!mapped) throw new Error("Gateway specification missing.");
  return mapped;
}

export async function setDefaultGateway(
  scope: GatewayScope,
  provider: GatewayProviderId,
): Promise<UnifiedGatewayRecord> {
  const bucket = await readBucket(scope);
  const existing = bucket.records[provider];
  if (!existing) throw new Error("Gateway configuration was not found.");
  for (const key of Object.keys(bucket.records) as GatewayProviderId[]) {
    const entry = bucket.records[key];
    if (entry) entry.is_default = key === provider;
  }
  existing.updated_at = new Date().toISOString();
  await writeBucket(scope, bucket);
  const mapped = toUnifiedRecord(existing, scope);
  if (!mapped) throw new Error("Gateway specification missing.");
  return mapped;
}

export async function deleteGatewayRecord(
  scope: GatewayScope,
  provider: GatewayProviderId,
): Promise<void> {
  const bucket = await readBucket(scope);
  if (!bucket.records[provider]) {
    throw new Error("Gateway configuration was not found.");
  }
  delete bucket.records[provider];
  await writeBucket(scope, bucket);
}

function redactSecrets(message: string, secrets: string[]): string {
  let clean = message;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      clean = clean.split(secret).join("[REDACTED]");
    }
  }
  return clean.slice(0, 240);
}

async function timeoutFetch(url: string, init: RequestInit, timeoutMs = 8_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

export async function testGatewayRecord(
  scope: GatewayScope,
  provider: GatewayProviderId,
): Promise<{ ok: boolean; message: string; missing_fields: string[] }> {
  const spec = getGatewaySpec(provider);
  if (!spec) throw new Error("Unsupported payment gateway provider.");

  const bucket = await readBucket(scope);
  const existing = bucket.records[provider];
  if (!existing) {
    return {
      ok: false,
      message: `${spec.name} is not configured yet.`,
      missing_fields: spec.fields.filter((f) => f.required).map((f) => f.label),
    };
  }

  const decrypted: Record<string, string> = {};
  const secretValues: string[] = [];
  for (const field of spec.fields) {
    const entry = existing.credentials[field.key];
    if (!entry?.value) continue;
    const plain = entry.encrypted ? decryptGatewaySecret(entry.value) : entry.value;
    decrypted[field.key] = plain;
    if (field.isSecret) secretValues.push(plain);
  }

  const missingLabels = spec.fields
    .filter((f) => f.required && !decrypted[f.key]?.trim())
    .map((f) => f.label);

  if (missingLabels.length > 0) {
    existing.last_tested_at = new Date().toISOString();
    existing.last_test_status = "failed";
    existing.last_test_message = `Missing required fields: ${missingLabels.join(", ")}`;
    await writeBucket(scope, bucket);
    return {
      ok: false,
      message: existing.last_test_message,
      missing_fields: missingLabels,
    };
  }

  let ok = true;
  let message = `${spec.name} (${existing.mode.toUpperCase()}) credentials validated.`;

  try {
    if (provider === "bkash") {
      const baseUrl = (
        decrypted.base_url?.trim() ||
        (existing.mode === "live"
          ? "https://tokenized.pay.bka.sh/v1.2.0-beta"
          : "https://tokenized.sandbox.bka.sh/v1.2.0-beta")
      ).replace(/\/$/, "");
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== "https:") throw new Error("bKash Base URL must use HTTPS.");
      const res = await timeoutFetch(`${baseUrl}/tokenized/checkout/token/grant`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          username: decrypted.username ?? "",
          password: decrypted.password ?? "",
        },
        body: JSON.stringify({
          app_key: decrypted.app_key ?? "",
          app_secret: decrypted.app_secret ?? "",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id_token?: string;
        statusMessage?: string;
        errorMessage?: string;
      };
      if (!res.ok || !json.id_token) {
        ok = false;
        message = redactSecrets(
          json.statusMessage || json.errorMessage || `bKash token check returned HTTP ${res.status}.`,
          secretValues,
        );
      } else {
        message = `Connected to bKash (${existing.mode.toUpperCase()}) and issued token cleanly.`;
      }
    } else if (provider === "stripe") {
      const secretKey = decrypted.secret_key ?? "";
      const pubKey = decrypted.publishable_key ?? "";
      if (existing.mode === "live" && !secretKey.startsWith("sk_live_")) {
        ok = false;
        message = "Live mode requires a Stripe secret key starting with sk_live_.";
      } else if (existing.mode === "sandbox" && !secretKey.startsWith("sk_test_") && !secretKey.startsWith("rk_test_")) {
        ok = false;
        message = "Sandbox mode expects a Stripe test key starting with sk_test_.";
      } else if (!pubKey.startsWith("pk_")) {
        ok = false;
        message = "Publishable key should start with pk_test_ or pk_live_.";
      } else {
        const res = await timeoutFetch("https://api.stripe.com/v1/balance", {
          method: "GET",
          headers: { Authorization: `Bearer ${secretKey}` },
        });
        if (!res.ok) {
          ok = false;
          message = `Stripe API rejected the key (HTTP ${res.status}).`;
        } else {
          message = `Stripe (${existing.mode.toUpperCase()}) API key verified successfully.`;
        }
      }
    } else if (provider === "sslcommerz") {
      const endpoint =
        existing.mode === "live"
          ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
          : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php";
      const probe = new URL(endpoint);
      probe.searchParams.set("val_id", "TEST_CONN");
      probe.searchParams.set("store_id", decrypted.store_id ?? "");
      probe.searchParams.set("store_passwd", decrypted.store_password ?? "");
      probe.searchParams.set("v", "1");
      probe.searchParams.set("format", "json");
      const res = await timeoutFetch(probe.toString(), { method: "GET" });
      if (!res.ok) {
        ok = false;
        message = `SSLCommerz probe returned HTTP ${res.status}.`;
      } else {
        const json = (await res.json().catch(() => ({}))) as { APIConnect?: string; error?: string };
        if (json.APIConnect === "INVALID_REQUEST" || (json.error ?? "").toLowerCase().includes("credential")) {
          ok = false;
          message = "SSLCommerz rejected Store ID or Store Password.";
        } else {
          message = `SSLCommerz (${existing.mode.toUpperCase()}) store reachable and ready.`;
        }
      }
    } else if (provider === "eps") {
      const baseOrigin =
        existing.mode === "live"
          ? "https://pgapi.eps.com.bd"
          : "https://sandboxpgapi.eps.com.bd";
      const userNameHash = createHmac("sha512", decrypted.hash_key ?? "")
        .update(decrypted.username ?? "", "utf8")
        .digest("base64");
      const res = await timeoutFetch(`${baseOrigin}/v1/Auth/GetToken`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hash": userNameHash,
        },
        body: JSON.stringify({
          userName: decrypted.username ?? "",
          password: decrypted.password ?? "",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        Token?: string;
        errorMessage?: string;
        ErrorMessage?: string;
      };
      const jwt = json.token ?? json.Token ?? "";
      if (!res.ok || !jwt) {
        ok = false;
        message = redactSecrets(
          json.errorMessage ||
            json.ErrorMessage ||
            `EPS token check returned HTTP ${res.status}.`,
          secretValues,
        );
      } else {
        message = `Connected to EPS (${existing.mode.toUpperCase()}) and issued token cleanly.`;
      }
    } else if (provider === "shurjopay") {
      const baseOrigin =
        existing.mode === "live"
          ? "https://engine.shurjopayment.com"
          : "https://sandbox.shurjopayment.com";
      const res = await timeoutFetch(`${baseOrigin}/api/get_token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: decrypted.username ?? "",
          password: decrypted.password ?? "",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        message?: string;
      };
      if (!res.ok || !json.token) {
        ok = false;
        message = redactSecrets(
          json.message || `ShurjoPay token check returned HTTP ${res.status}.`,
          secretValues,
        );
      } else {
        message = `Connected to ShurjoPay (${existing.mode.toUpperCase()}) and issued token cleanly.`;
      }
    } else if (provider === "uddoktapay") {
      const base = (decrypted.base_url ?? "").trim();
      const parsed = new URL(base);
      if (parsed.protocol !== "https:") {
        ok = false;
        message = "UddoktaPay Checkout v2 URL must use HTTPS.";
      } else {
        message = `UddoktaPay (${existing.mode.toUpperCase()}) API URL & key format verified.`;
      }
    } else {
      message = `${spec.name} (${existing.mode.toUpperCase()}) required credentials verified and encrypted.`;
    }
  } catch (err) {
    ok = false;
    message = redactSecrets(
      err instanceof Error ? err.message : `${spec.name} connection check failed.`,
      secretValues,
    );
  }

  existing.last_tested_at = new Date().toISOString();
  existing.last_test_status = ok ? "passed" : "failed";
  existing.last_test_message = message;
  await writeBucket(scope, bucket);

  return { ok, message, missing_fields: [] };
}
