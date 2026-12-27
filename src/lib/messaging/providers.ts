import nodemailer from "nodemailer";
import { authConfig } from "@/lib/auth/config";
import {
  messagingConfig,
  type CustomSmsPhoneFormat,
  type MessagingProviderConfig,
} from "@/lib/messaging/config";
import { normalizeSmsPhone } from "@/lib/messaging/sms";
import { normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

export type ProviderDeliveryResult = {
  status: "SENT" | "DELIVERED";
  providerMessageId: string | null;
  providerStatus: string | null;
};

const DEFAULT_SSLWIRELESS_URL = "https://smsplus.sslwireless.com/api/v3/send-sms";
const DEFAULT_BULKSMSBD_URL = "https://bulksmsbd.net/api/smsapi";
const DEFAULT_TWILIO_API_URL = "https://api.twilio.com";
const DEFAULT_WHATSAPP_GRAPH_URL = "https://graph.facebook.com";

export function validateProviderHttpsUrl(
  rawUrl: string,
  allowedHosts: readonly string[],
  label: string,
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`${label} must be a valid HTTPS URL.`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`${label} must use HTTPS.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`${label} must not embed credentials.`);
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.includes(":") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
  ) {
    throw new Error(`${label} must use an official provider hostname, not an IP or localhost.`);
  }
  const allowed = allowedHosts.some((candidate) => host === candidate || host.endsWith(`.${candidate}`));
  if (!allowed) {
    throw new Error(`${label} must use an official ${label} host.`);
  }
  return parsed;
}

export function validateCustomSmsGatewayHttpsUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Custom SMS gateway URL must be a valid HTTPS URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("Custom SMS gateway URL must use HTTPS.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Custom SMS gateway URL must not embed credentials.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    !host.includes(".") ||
    host === "localhost" ||
    host.includes(":") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
    [".local", ".internal", ".localhost", ".lan", ".home.arpa"].some((suffix) => host.endsWith(suffix))
  ) {
    throw new Error("Custom SMS gateway URL must use a public HTTPS hostname, not an IP or internal host.");
  }
  return parsed;
}

export function formatSmsPhoneForCustomGateway(
  e164Phone: string,
  format: CustomSmsPhoneFormat = "e164_no_plus",
): string {
  const digits = e164Phone.startsWith("+") ? e164Phone.slice(1) : e164Phone.replace(/\D/g, "");
  if (format === "e164_plus") {
    return `+${digits}`;
  }
  if (format === "local_bd") {
    if (digits.startsWith("8801") && digits.length === 13) {
      return `0${digits.slice(3)}`;
    }
    return digits;
  }
  return digits;
}

function resolveSslWirelessUrl(config: MessagingProviderConfig): string {
  return validateProviderHttpsUrl(
    config.sslWirelessApiUrl || DEFAULT_SSLWIRELESS_URL,
    ["sslwireless.com"],
    "SSLWireless",
  ).toString();
}

function resolveBulkSmsBdUrl(config: MessagingProviderConfig): string {
  return validateProviderHttpsUrl(
    config.bulkSmsBdApiUrl || DEFAULT_BULKSMSBD_URL,
    ["bulksmsbd.net"],
    "BulkSMSBD",
  ).toString();
}

function resolveTwilioUrl(config: MessagingProviderConfig, accountSid: string): string {
  const base = validateProviderHttpsUrl(
    config.twilioApiUrl || DEFAULT_TWILIO_API_URL,
    ["api.twilio.com"],
    "Twilio",
  )
    .toString()
    .replace(/\/$/, "");
  return `${base}/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
}

function resolveMetaWhatsAppUrl(config: MessagingProviderConfig, phoneNumberId: string): string {
  const version = config.whatsappApiVersion.trim();
  if (!/^v\d+\.\d+$/.test(version)) {
    throw new Error("WHATSAPP_API_VERSION must match format v21.0.");
  }
  const base = validateProviderHttpsUrl(
    config.whatsappApiUrl || DEFAULT_WHATSAPP_GRAPH_URL,
    ["graph.facebook.com"],
    "Meta WhatsApp Cloud API",
  )
    .toString()
    .replace(/\/$/, "");
  return `${base}/${version}/${encodeURIComponent(phoneNumberId)}/messages`;
}

export function isSmsProviderConfigured(config: MessagingProviderConfig = messagingConfig): boolean {
  try {
    if (config.smsProvider === "sslwireless") {
      if (!config.sslWirelessApiToken || !config.sslWirelessSid) return false;
      resolveSslWirelessUrl(config);
      return true;
    }
    if (config.smsProvider === "bulksmsbd") {
      if (!config.bulkSmsBdApiKey || !config.bulkSmsBdSenderId) return false;
      resolveBulkSmsBdUrl(config);
      return true;
    }
    if (config.smsProvider === "twilio") {
      if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioFromNumber) return false;
      resolveTwilioUrl(config, config.twilioAccountSid);
      return true;
    }
    if (config.smsProvider === "custom") {
      if (!config.customSmsApiUrl || !config.customSmsApiKey) return false;
      validateCustomSmsGatewayHttpsUrl(config.customSmsApiUrl);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isWhatsAppProviderConfigured(config: MessagingProviderConfig = messagingConfig): boolean {
  try {
    if (config.whatsappProvider !== "meta_cloud") return false;
    if (!config.whatsappPhoneNumberId || !config.whatsappAccessToken) return false;
    resolveMetaWhatsAppUrl(config, config.whatsappPhoneNumberId);
    return true;
  } catch {
    return false;
  }
}

export function isSmtpEmailConfigured(): boolean {
  return Boolean(
    authConfig.smtpHost &&
      authConfig.smtpUser &&
      authConfig.smtpPassword &&
      authConfig.smtpFromEmail,
  );
}

export function isMessagingProviderReady(config: MessagingProviderConfig = messagingConfig): boolean {
  return (
    isSmsProviderConfigured(config) ||
    isWhatsAppProviderConfigured(config) ||
    isSmtpEmailConfigured()
  );
}

async function parseJsonSafe(response: Response, providerLabel: string): Promise<Record<string, unknown>> {
  const raw = await response.text();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new Error(`${providerLabel} returned an invalid response payload.`);
  }
}

export async function deliverSmsViaProvider(
  input: { target: string; body: string; referenceId?: string | null },
  config: MessagingProviderConfig = messagingConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<ProviderDeliveryResult> {
  const normalizedPhone = normalizeSmsPhone(input.target);
  if (!normalizedPhone) {
    throw new Error("A valid recipient mobile number is required for SMS delivery.");
  }
  const messageBody = input.body.trim();
  if (!messageBody) {
    throw new Error("SMS message body cannot be empty.");
  }

  if (config.smsProvider === "sslwireless") {
    if (!config.sslWirelessApiToken || !config.sslWirelessSid) {
      throw new Error("SSLWireless SMS credentials are not configured.");
    }
    const url = resolveSslWirelessUrl(config);
    const csmsId = (input.referenceId ?? `hl-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || `hl-${Date.now()}`;
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        api_token: config.sslWirelessApiToken,
        sid: config.sslWirelessSid,
        msisdn: normalizedPhone.slice(1),
        sms: messageBody,
        csms_id: csmsId,
      }),
      signal: AbortSignal.timeout(config.providerTimeoutMs),
    });
    const data = await parseJsonSafe(response, "SSLWireless");
    const statusText = typeof data.status === "string" ? data.status.toUpperCase() : "";
    const statusCode = typeof data.status_code === "number" ? data.status_code : Number(data.status_code ?? 0);
    if (!response.ok || (statusText !== "SUCCESS" && statusCode !== 200)) {
      throw new Error(`SSLWireless SMS delivery failed (${statusText || response.status}).`);
    }
    const smsInfo = Array.isArray(data.smsinfo) && data.smsinfo[0] && typeof data.smsinfo[0] === "object"
      ? (data.smsinfo[0] as Record<string, unknown>)
      : null;
    const providerMessageId =
      typeof smsInfo?.reference_id === "string"
        ? smsInfo.reference_id.slice(0, 500)
        : typeof data.reference_id === "string"
          ? data.reference_id.slice(0, 500)
          : csmsId;
    return {
      status: "SENT",
      providerMessageId,
      providerStatus: statusText || "SUCCESS",
    };
  }

  if (config.smsProvider === "bulksmsbd") {
    if (!config.bulkSmsBdApiKey || !config.bulkSmsBdSenderId) {
      throw new Error("BulkSMSBD credentials are not configured.");
    }
    const url = resolveBulkSmsBdUrl(config);
    const form = new URLSearchParams({
      type: "text",
      number: normalizedPhone.slice(1),
      senderid: config.bulkSmsBdSenderId,
      message: messageBody,
    });
    form.set("api_key", config.bulkSmsBdApiKey);
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: form.toString(),
      signal: AbortSignal.timeout(config.providerTimeoutMs),
    });
    const data = await parseJsonSafe(response, "BulkSMSBD");
    const responseCode = Number(data.response_code ?? 0);
    if (!response.ok || responseCode !== 202) {
      throw new Error(`BulkSMSBD SMS delivery failed (code ${responseCode || response.status}).`);
    }
    const providerMessageId =
      typeof data.message_id === "string" || typeof data.message_id === "number"
        ? String(data.message_id).slice(0, 500)
        : null;
    return {
      status: "SENT",
      providerMessageId,
      providerStatus: String(responseCode),
    };
  }

  if (config.smsProvider === "twilio") {
    if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioFromNumber) {
      throw new Error("Twilio SMS credentials are not configured.");
    }
    const url = resolveTwilioUrl(config, config.twilioAccountSid);
    const basicAuth = Buffer.from(`${config.twilioAccountSid}:${config.twilioAuthToken}`, "utf8").toString("base64");
    const form = new URLSearchParams({
      To: normalizedPhone,
      From: config.twilioFromNumber,
      Body: messageBody,
    });
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        authorization: `Basic ${basicAuth}`,
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(config.providerTimeoutMs),
    });
    const data = await parseJsonSafe(response, "Twilio");
    if (!response.ok || typeof data.sid !== "string") {
      throw new Error(`Twilio SMS delivery failed (HTTP ${response.status}).`);
    }
    return {
      status: "SENT",
      providerMessageId: data.sid.slice(0, 500),
      providerStatus: typeof data.status === "string" ? data.status.slice(0, 100) : "queued",
    };
  }

  if (config.smsProvider === "custom") {
    if (!config.customSmsApiUrl || !config.customSmsApiKey) {
      throw new Error("Custom SMS gateway URL and API key are required.");
    }
    const endpoint = validateCustomSmsGatewayHttpsUrl(config.customSmsApiUrl);
    const method = config.customSmsMethod ?? "POST_JSON";
    const authType = config.customSmsAuthType ?? "PARAM";
    const authKeyName =
      config.customSmsAuthKeyName?.trim() || (authType === "HEADER" ? "X-API-Key" : "api_key");
    const toParam = config.customSmsToParam?.trim() || "to";
    const messageParam = config.customSmsMessageParam?.trim() || "message";
    const senderParam = config.customSmsSenderParam?.trim() || "senderid";
    const formattedPhone = formatSmsPhoneForCustomGateway(
      normalizedPhone,
      config.customSmsPhoneFormat ?? "e164_no_plus",
    );

    const payload: Record<string, string> = {
      [toParam]: formattedPhone,
      [messageParam]: messageBody,
    };
    if (config.customSmsSenderId?.trim()) {
      payload[senderParam] = config.customSmsSenderId.trim();
    }

    const headers: Record<string, string> = { accept: "application/json, text/plain;q=0.9, */*;q=0.8" };
    if (authType === "BEARER") {
      headers.authorization = `Bearer ${config.customSmsApiKey}`;
    } else if (authType === "HEADER") {
      headers[authKeyName] = config.customSmsApiKey;
    } else {
      payload[authKeyName] = config.customSmsApiKey;
    }

    let requestUrl = endpoint.toString();
    let fetchInit: RequestInit;
    if (method === "GET_QUERY") {
      const urlWithParams = new URL(endpoint.toString());
      for (const [key, value] of Object.entries(payload)) {
        urlWithParams.searchParams.set(key, value);
      }
      requestUrl = urlWithParams.toString();
      fetchInit = {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(config.providerTimeoutMs),
      };
    } else if (method === "POST_FORM") {
      headers["content-type"] = "application/x-www-form-urlencoded";
      fetchInit = {
        method: "POST",
        headers,
        body: new URLSearchParams(payload).toString(),
        signal: AbortSignal.timeout(config.providerTimeoutMs),
      };
    } else {
      headers["content-type"] = "application/json";
      fetchInit = {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(config.providerTimeoutMs),
      };
    }

    const response = await fetchImpl(requestUrl, fetchInit);
    const raw = await response.text();
    let data: Record<string, unknown> | null = null;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          data = parsed as Record<string, unknown>;
        }
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      throw new Error(`Custom SMS gateway delivery failed (HTTP ${response.status}).`);
    }

    if (data) {
      const statusText = typeof data.status === "string" ? data.status.toUpperCase() : "";
      if (
        data.success === false ||
        data.error === true ||
        statusText === "FAILED" ||
        statusText === "ERROR" ||
        statusText === "FAIL"
      ) {
        throw new Error(`Custom SMS gateway reported failure (${statusText || "error"}).`);
      }
    }

    const nestedData =
      data?.data && typeof data.data === "object" && !Array.isArray(data.data)
        ? (data.data as Record<string, unknown>)
        : null;
    const rawId =
      data?.message_id ??
      data?.messageId ??
      data?.id ??
      data?.reference_id ??
      data?.sid ??
      data?.request_id ??
      data?.trxid ??
      nestedData?.id ??
      null;
    const providerMessageId =
      typeof rawId === "string" || typeof rawId === "number"
        ? String(rawId).slice(0, 500)
        : null;
    const providerStatus =
      typeof data?.status === "string"
        ? data.status.slice(0, 100)
        : typeof data?.response_code === "number" || typeof data?.response_code === "string"
          ? String(data.response_code).slice(0, 100)
          : "SENT";

    return {
      status: "SENT",
      providerMessageId,
      providerStatus,
    };
  }

  throw new Error("SMS provider is disabled. Configure SMS_PROVIDER.");
}

export async function deliverWhatsAppViaProvider(
  input: { target: string; body: string },
  config: MessagingProviderConfig = messagingConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<ProviderDeliveryResult> {
  if (config.whatsappProvider !== "meta_cloud") {
    throw new Error("WhatsApp provider is disabled. Configure WHATSAPP_PROVIDER=meta_cloud.");
  }
  if (!config.whatsappPhoneNumberId || !config.whatsappAccessToken) {
    throw new Error("Meta WhatsApp Cloud API credentials are not configured.");
  }
  const normalizedPhone = normalizeWhatsAppPhone(input.target);
  if (!normalizedPhone) {
    throw new Error("A valid recipient WhatsApp phone number is required.");
  }
  const messageBody = input.body.trim();
  if (!messageBody) {
    throw new Error("WhatsApp message body cannot be empty.");
  }

  const url = resolveMetaWhatsAppUrl(config, config.whatsappPhoneNumberId);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.whatsappAccessToken}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizedPhone,
      type: "text",
      text: { preview_url: false, body: messageBody },
    }),
    signal: AbortSignal.timeout(config.providerTimeoutMs),
  });
  const data = await parseJsonSafe(response, "Meta WhatsApp Cloud API");
  const firstMessage =
    Array.isArray(data.messages) && data.messages[0] && typeof data.messages[0] === "object"
      ? (data.messages[0] as Record<string, unknown>)
      : null;
  const providerMessageId = typeof firstMessage?.id === "string" ? firstMessage.id.slice(0, 500) : null;

  if (!response.ok || !providerMessageId) {
    throw new Error(`Meta WhatsApp Cloud API delivery failed (HTTP ${response.status}).`);
  }

  return {
    status: "SENT",
    providerMessageId,
    providerStatus: "ACCEPTED",
  };
}

export async function deliverMessagingEmailViaSmtp(input: {
  target: string;
  subject: string | null;
  body: string;
  html?: string;
  smtpOverride?: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
    fromName: string;
    fromEmail: string;
    replyTo?: string;
    timeoutMs?: number;
  };
}): Promise<ProviderDeliveryResult> {
  const envPass = authConfig.smtpPassword ?? "";
  const cfg = input.smtpOverride ?? {
    host: authConfig.smtpHost ?? "",
    port: authConfig.smtpPort,
    secure: authConfig.smtpSecure,
    user: authConfig.smtpUser ?? "",
    password: envPass,
    fromName: authConfig.smtpFromName,
    fromEmail: authConfig.smtpFromEmail ?? "",
    replyTo: authConfig.smtpReplyTo || authConfig.smtpFromEmail || "",
    timeoutMs: authConfig.smtpTimeoutMs,
  };
  if (!cfg.host || !cfg.user || !cfg.password || !cfg.fromEmail) {
    throw new Error("SMTP email delivery is missing required configuration.");
  }
  const timeoutMs = cfg.timeoutMs ?? authConfig.smtpTimeoutMs;
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    requireTLS: !cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.password,
    },
    connectionTimeout: timeoutMs,
    greetingTimeout: timeoutMs,
    socketTimeout: timeoutMs,
  });
  const info = await transporter.sendMail({
    from: { name: cfg.fromName, address: cfg.fromEmail },
    to: input.target,
    replyTo: cfg.replyTo || cfg.fromEmail,
    subject: input.subject?.trim() || "Holy Life notification",
    text: input.body,
    ...(input.html ? { html: input.html } : {}),
  });
  if (!info.accepted.map(String).some((address) => address.toLowerCase() === input.target.toLowerCase())) {
    throw new Error("SMTP provider did not accept the message recipient.");
  }
  return {
    status: "SENT",
    providerMessageId: typeof info.messageId === "string" ? info.messageId.slice(0, 500) : null,
    providerStatus: "ACCEPTED",
  };
}

export async function deliverViaConfiguredProvider(
  delivery: {
    channel: "EMAIL" | "SMS" | "WHATSAPP";
    target: string;
    subject: string | null;
    body: string;
    referenceId: string | null;
  },
  config: MessagingProviderConfig = messagingConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<ProviderDeliveryResult> {
  if (delivery.channel === "SMS") {
    return deliverSmsViaProvider(
      { target: delivery.target, body: delivery.body, referenceId: delivery.referenceId },
      config,
      fetchImpl,
    );
  }
  if (delivery.channel === "WHATSAPP") {
    return deliverWhatsAppViaProvider(
      { target: delivery.target, body: delivery.body },
      config,
      fetchImpl,
    );
  }
  return deliverMessagingEmailViaSmtp({
    target: delivery.target,
    subject: delivery.subject,
    body: delivery.body,
  });
}
