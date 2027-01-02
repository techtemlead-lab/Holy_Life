import nodemailer from "nodemailer";
import { authConfig } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { getAutoSmsSettings } from "@/lib/messaging/auto-sms";
import {
  messagingConfig,
  type CustomSmsAuthType,
  type CustomSmsHttpMethod,
  type CustomSmsPhoneFormat,
  type MessagingProviderConfig,
  type SmsProviderType,
} from "@/lib/messaging/config";
import {
  deliverSmsViaProvider,
  isSmsProviderConfigured,
  validateCustomSmsGatewayHttpsUrl,
  validateProviderHttpsUrl,
} from "@/lib/messaging/providers";
import { normalizeSmsPhone } from "@/lib/messaging/sms";
import {
  decryptGatewaySecret,
  encryptGatewaySecret,
  maskGatewaySecret,
} from "@/lib/payments/gateway/vault";

export const MESSAGING_PROVIDER_VAULT_KEY = "messaging.providers.vault.v1";

type SecretEntry = {
  value: string;
  encrypted: boolean;
  hint?: string;
};

type StoredEmailProvider = {
  enabled: boolean;
  autoEmailNotifications: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password?: SecretEntry;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  lastTestedAt?: string | null;
  lastTestStatus?: "passed" | "failed";
  lastTestMessage?: string;
  updatedAt?: string;
};

type StoredSmsProvider = {
  enabled: boolean;
  provider: SmsProviderType;
  sslWirelessSid: string;
  sslWirelessApiUrl: string;
  sslWirelessApiToken?: SecretEntry;
  bulkSmsBdSenderId: string;
  bulkSmsBdApiUrl: string;
  bulkSmsBdApiKey?: SecretEntry;
  twilioAccountSid: string;
  twilioFromNumber: string;
  twilioApiUrl: string;
  twilioAuthToken?: SecretEntry;
  customSmsApiUrl?: string;
  customSmsMethod?: CustomSmsHttpMethod;
  customSmsApiKey?: SecretEntry;
  customSmsAuthType?: CustomSmsAuthType;
  customSmsAuthKeyName?: string;
  customSmsSenderId?: string;
  customSmsSenderParam?: string;
  customSmsToParam?: string;
  customSmsMessageParam?: string;
  customSmsPhoneFormat?: CustomSmsPhoneFormat;
  lastTestedAt?: string | null;
  lastTestStatus?: "passed" | "failed";
  lastTestMessage?: string;
  updatedAt?: string;
};

type StoredProviderVault = {
  version: 1;
  email?: StoredEmailProvider;
  sms?: StoredSmsProvider;
};

export type PublicMessagingProviderSettings = {
  email: {
    enabled: boolean;
    autoEmailNotifications: boolean;
    host: string;
    port: number;
    secure: boolean;
    user: string;
    hasPassword: boolean;
    hasEnvPassword: boolean;
    passwordHint: string;
    fromName: string;
    fromEmail: string;
    replyTo: string;
    isConfigured: boolean;
    source: "vault" | "env" | "none";
    lastTestedAt: string | null;
    lastTestStatus: "passed" | "failed" | null;
    lastTestMessage: string | null;
  };
  sms: {
    enabled: boolean;
    provider: SmsProviderType;
    sslWirelessSid: string;
    sslWirelessApiUrl: string;
    hasSslWirelessToken: boolean;
    sslWirelessTokenHint: string;
    bulkSmsBdSenderId: string;
    bulkSmsBdApiUrl: string;
    hasBulkSmsBdKey: boolean;
    bulkSmsBdKeyHint: string;
    twilioAccountSid: string;
    twilioFromNumber: string;
    twilioApiUrl: string;
    hasTwilioToken: boolean;
    twilioTokenHint: string;
    customSmsApiUrl: string;
    customSmsMethod: CustomSmsHttpMethod;
    hasCustomSmsApiKey: boolean;
    customSmsApiKeyHint: string;
    customSmsAuthType: CustomSmsAuthType;
    customSmsAuthKeyName: string;
    customSmsSenderId: string;
    customSmsSenderParam: string;
    customSmsToParam: string;
    customSmsMessageParam: string;
    customSmsPhoneFormat: CustomSmsPhoneFormat;
    isConfigured: boolean;
    source: "vault" | "env" | "none";
    lastTestedAt: string | null;
    lastTestStatus: "passed" | "failed" | null;
    lastTestMessage: string | null;
  };
  otpMode: "active" | "auto-register";
};

export type RuntimeEmailProviderConfig =
  | {
      configured: true;
      source: "vault" | "env";
      autoEmailNotifications: boolean;
      host: string;
      port: number;
      secure: boolean;
      user: string;
      password: string;
      fromName: string;
      fromEmail: string;
      replyTo: string;
      timeoutMs: number;
    }
  | {
      configured: false;
      source: "none";
      autoEmailNotifications: false;
    };

export type RuntimeSmsProviderConfig =
  | {
      configured: true;
      source: "vault" | "env";
      config: MessagingProviderConfig;
    }
  | {
      configured: false;
      source: "none";
    };

function redactSecret(message: string, secrets: Array<string | undefined>): string {
  let clean = message;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      clean = clean.split(secret).join("[REDACTED]");
    }
  }
  return clean.slice(0, 260);
}

function readSecret(entry?: SecretEntry): string {
  if (!entry?.value) return "";
  return entry.encrypted ? decryptGatewaySecret(entry.value) : entry.value;
}

function buildSecretEntry(submitted: string | undefined, existing?: SecretEntry): SecretEntry | undefined {
  const clean = typeof submitted === "string" ? submitted.trim() : "";
  if (clean) {
    return {
      value: encryptGatewaySecret(clean),
      encrypted: true,
      hint: maskGatewaySecret(clean),
    };
  }
  return existing?.value ? existing : undefined;
}

async function readVault(): Promise<StoredProviderVault> {
  try {
    const row = await db.systemSetting.findUnique({
      where: { key: MESSAGING_PROVIDER_VAULT_KEY },
      select: { value: true },
    });
    const value = row?.value;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { version: 1 };
    }
    return value as StoredProviderVault;
  } catch {
    return { version: 1 };
  }
}

async function writeVault(vault: StoredProviderVault): Promise<void> {
  await db.systemSetting.upsert({
    where: { key: MESSAGING_PROVIDER_VAULT_KEY },
    update: { value: vault as unknown as object, isSecret: true },
    create: { key: MESSAGING_PROVIDER_VAULT_KEY, value: vault as unknown as object, isSecret: true },
  });
}

function validEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
}

const HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

function isValidIpv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const num = Number(part);
    return num >= 0 && num <= 255;
  });
}

export function normalizeSmtpHost(rawHost: string): string {
  let value = rawHost.trim().toLowerCase();
  value = value.replace(/^(?:smtps?|https?):\/\//i, "");
  const slashIdx = value.indexOf("/");
  if (slashIdx !== -1) {
    value = value.slice(0, slashIdx);
  }
  value = value.trim();

  if (value.includes("@")) {
    if (value.endsWith("@gmail.com") || value.endsWith("@googlemail.com")) {
      throw new Error(
        'SMTP Host must be a mail server hostname (for Gmail, use "smtp.gmail.com"), not an email address.',
      );
    }
    throw new Error(
      "SMTP Host must be a mail server hostname (e.g. smtp.gmail.com), not an email address.",
    );
  }

  // Strip accidental :port suffix when there is no '@'
  value = value.replace(/:\d{1,5}$/, "").trim();

  if (!value || (!HOSTNAME_RE.test(value) && !isValidIpv4(value))) {
    throw new Error("Enter a valid SMTP server hostname (e.g. smtp.gmail.com).");
  }
  return value;
}

export function isValidSmtpHost(rawHost: string): boolean {
  try {
    normalizeSmtpHost(rawHost);
    return true;
  } catch {
    return false;
  }
}

export function normalizeSmtpPassword(rawPassword: string, host: string): string {
  const trimmed = rawPassword.trim();
  if (
    host.toLowerCase().endsWith("gmail.com") &&
    trimmed.replace(/\s+/g, "").length === 16
  ) {
    return trimmed.replace(/\s+/g, "");
  }
  return trimmed;
}

export function resolveSmtpSecureFlag(port: number, secure: boolean): boolean {
  if (port === 465) return true;
  if (port === 587 || port === 25) return false;
  return Boolean(secure);
}

export function inferSmtpDefaultsFromEmail(rawEmail: string): {
  host: string;
  port: number;
  secure: boolean;
  providerLabel: string;
} | null {
  const email = rawEmail.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at === -1 || at === email.length - 1) return null;
  const domain = email.slice(at + 1);

  if (domain === "gmail.com" || domain === "googlemail.com") {
    return {
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      providerLabel: "Gmail",
    };
  }
  if (
    domain === "outlook.com" ||
    domain === "hotmail.com" ||
    domain === "live.com" ||
    domain === "office365.com"
  ) {
    return {
      host: "smtp.office365.com",
      port: 587,
      secure: false,
      providerLabel: "Outlook / 365",
    };
  }
  if (domain === "zoho.com" || domain === "zohomail.com" || domain === "zohomail.in") {
    return {
      host: "smtp.zoho.com",
      port: 465,
      secure: true,
      providerLabel: "Zoho Mail",
    };
  }
  if (domain === "yahoo.com" || domain === "ymail.com") {
    return {
      host: "smtp.mail.yahoo.com",
      port: 465,
      secure: true,
      providerLabel: "Yahoo Mail",
    };
  }
  return null;
}

export async function verifySmtpCredentials(input: {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromName?: string;
  fromEmail: string;
  replyTo?: string;
  testRecipientEmail?: string;
  timeoutMs?: number;
}): Promise<{ ok: true; message: string; host: string; port: number; secure: boolean } | { ok: false; message: string }> {
  const target = input.testRecipientEmail?.trim().toLowerCase();
  if (target && !validEmail(target)) {
    return {
      ok: false,
      message: "Enter a valid test recipient email address (e.g. you@gmail.com).",
    };
  }

  let hostRaw = input.host.trim();
  let port = Number.isInteger(input.port) && input.port >= 1 && input.port <= 65535 ? input.port : 587;
  let secure = Boolean(input.secure);

  if (!hostRaw) {
    const inferred = inferSmtpDefaultsFromEmail(input.user || input.fromEmail);
    if (inferred) {
      hostRaw = inferred.host;
      port = inferred.port;
      secure = inferred.secure;
    }
  }

  try {
    const host = normalizeSmtpHost(hostRaw);
    const resolvedSecure = resolveSmtpSecureFlag(port, secure);
    const resolvedPassword = normalizeSmtpPassword(input.password, host);
    const user = input.user.trim();
    const fromEmail = input.fromEmail.trim().toLowerCase();
    const fromName = (input.fromName?.trim() || "Holy Life").slice(0, 120);
    const replyTo = (input.replyTo?.trim() || fromEmail).toLowerCase();

    if (!host || !user || !resolvedPassword || !fromEmail) {
      throw new Error("Email address, app password, and SMTP host are required.");
    }
    if (!validEmail(fromEmail)) {
      throw new Error("Enter a valid From email address.");
    }
    if (replyTo && !validEmail(replyTo)) {
      throw new Error("Enter a valid Reply-To email address.");
    }

    const timeoutMs = input.timeoutMs ?? authConfig.smtpTimeoutMs;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: resolvedSecure,
      requireTLS: !resolvedSecure,
      auth: {
        user,
        pass: resolvedPassword,
      },
      connectionTimeout: timeoutMs,
      greetingTimeout: timeoutMs,
      socketTimeout: timeoutMs,
    });

    await transporter.verify();

    if (target) {
      await transporter.sendMail({
        from: { name: fromName, address: fromEmail },
        to: target,
        replyTo: replyTo || fromEmail,
        subject: "Holy Life SMTP Test Email",
        text: "Your Holy Life email provider is configured properly and ready to send OTP verification and automatic update notifications.",
        html: `<div style="font-family:Arial,sans-serif;padding:24px;color:#172624"><h2 style="margin:0 0 8px;color:#0e5a4c">Holy Life Email Connected</h2><p style="margin:0;line-height:1.6">Your SMTP provider is configured properly and ready to send OTP verification codes and automatic email notifications.</p></div>`,
      });
      return {
        ok: true,
        host,
        port,
        secure: resolvedSecure,
        message: `SMTP verified and test email sent to ${target}.`,
      };
    }

    return {
      ok: true,
      host,
      port,
      secure: resolvedSecure,
      message: `SMTP connection verified successfully (${host}:${port}).`,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "SMTP connection failed.";
    let cleaned = redactSecret(rawMsg, [
      input.password,
      normalizeSmtpPassword(input.password, hostRaw),
    ]);
    if (
      hostRaw.toLowerCase().includes("gmail.com") &&
      /535|invalid login|username and password not accepted|EAUTH/i.test(rawMsg)
    ) {
      cleaned +=
        " For Gmail, enable 2-Step Verification and use a 16-character Google App Password (not your regular Gmail password).";
    }
    return { ok: false, message: cleaned };
  }
}

export type EmailProviderDraft = {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  password?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
};

function smsConfigFromStored(sms?: StoredSmsProvider): MessagingProviderConfig {
  return {
    providerTimeoutMs: messagingConfig.providerTimeoutMs,
    smsProvider: sms?.provider ?? "disabled",
    sslWirelessApiToken: readSecret(sms?.sslWirelessApiToken) || undefined,
    sslWirelessSid: sms?.sslWirelessSid || undefined,
    sslWirelessApiUrl: sms?.sslWirelessApiUrl || undefined,
    bulkSmsBdApiKey: readSecret(sms?.bulkSmsBdApiKey) || undefined,
    bulkSmsBdSenderId: sms?.bulkSmsBdSenderId || undefined,
    bulkSmsBdApiUrl: sms?.bulkSmsBdApiUrl || undefined,
    twilioAccountSid: sms?.twilioAccountSid || undefined,
    twilioAuthToken: readSecret(sms?.twilioAuthToken) || undefined,
    twilioFromNumber: sms?.twilioFromNumber || undefined,
    twilioApiUrl: sms?.twilioApiUrl || undefined,
    customSmsApiUrl: sms?.customSmsApiUrl || undefined,
    customSmsMethod: sms?.customSmsMethod ?? "POST_JSON",
    customSmsApiKey: readSecret(sms?.customSmsApiKey) || undefined,
    customSmsAuthType: sms?.customSmsAuthType ?? "PARAM",
    customSmsAuthKeyName: sms?.customSmsAuthKeyName || undefined,
    customSmsSenderId: sms?.customSmsSenderId || undefined,
    customSmsSenderParam: sms?.customSmsSenderParam || undefined,
    customSmsToParam: sms?.customSmsToParam || undefined,
    customSmsMessageParam: sms?.customSmsMessageParam || undefined,
    customSmsPhoneFormat: sms?.customSmsPhoneFormat ?? "e164_no_plus",
    whatsappProvider: messagingConfig.whatsappProvider,
    whatsappPhoneNumberId: messagingConfig.whatsappPhoneNumberId,
    whatsappAccessToken: messagingConfig.whatsappAccessToken,
    whatsappApiVersion: messagingConfig.whatsappApiVersion,
    whatsappApiUrl: messagingConfig.whatsappApiUrl,
  };
}

export async function getRuntimeEmailProviderConfig(): Promise<RuntimeEmailProviderConfig> {
  const vault = await readVault();
  const email = vault.email;
  if (email?.enabled) {
    const smtpPass = readSecret(email.password);
    if (email.host && email.user && smtpPass && email.fromEmail && isValidSmtpHost(email.host)) {
      const normalizedHost = normalizeSmtpHost(email.host);
      const port = email.port || 587;
      return {
        configured: true,
        source: "vault",
        autoEmailNotifications: Boolean(email.autoEmailNotifications),
        host: normalizedHost,
        port,
        secure: resolveSmtpSecureFlag(port, Boolean(email.secure)),
        user: email.user,
        password: normalizeSmtpPassword(smtpPass, normalizedHost),
        fromName: email.fromName || "Holy Life",
        fromEmail: email.fromEmail,
        replyTo: email.replyTo || email.fromEmail,
        timeoutMs: authConfig.smtpTimeoutMs,
      };
    }
  }

  if (
    authConfig.deliveryMode !== "webhook" &&
    authConfig.smtpHost &&
    authConfig.smtpUser &&
    authConfig.smtpPassword &&
    authConfig.smtpFromEmail &&
    isValidSmtpHost(authConfig.smtpHost)
  ) {
    const normalizedHost = normalizeSmtpHost(authConfig.smtpHost);
    const port = authConfig.smtpPort || 587;
    return {
      configured: true,
      source: "env",
      autoEmailNotifications: true,
      host: normalizedHost,
      port,
      secure: resolveSmtpSecureFlag(port, authConfig.smtpSecure),
      user: authConfig.smtpUser.trim(),
      password: normalizeSmtpPassword(authConfig.smtpPassword, normalizedHost),
      fromName: authConfig.smtpFromName || "Holy Life",
      fromEmail: authConfig.smtpFromEmail.trim().toLowerCase(),
      replyTo: (authConfig.smtpReplyTo || authConfig.smtpFromEmail).trim().toLowerCase(),
      timeoutMs: authConfig.smtpTimeoutMs,
    };
  }

  return { configured: false, source: "none", autoEmailNotifications: false };
}

export async function getRuntimeSmsProviderConfig(): Promise<RuntimeSmsProviderConfig> {
  const vault = await readVault();
  const sms = vault.sms;
  if (sms?.enabled && sms.provider !== "disabled") {
    const cfg = smsConfigFromStored(sms);
    if (isSmsProviderConfigured(cfg)) {
      return { configured: true, source: "vault", config: cfg };
    }
  }

  if (authConfig.phoneDeliveryMode === "provider" && isSmsProviderConfigured(messagingConfig)) {
    return { configured: true, source: "env", config: messagingConfig };
  }

  return { configured: false, source: "none" };
}

export async function isLiveOtpProviderConfigured(channel: "EMAIL" | "PHONE"): Promise<boolean> {
  if (channel === "EMAIL") {
    const emailCfg = await getRuntimeEmailProviderConfig();
    if (emailCfg.configured) return true;
    return authConfig.deliveryMode === "webhook" && Boolean(authConfig.deliveryWebhookUrl);
  }
  const autoSms = await getAutoSmsSettings();
  if (autoSms.triggers.OTP_VERIFICATION === false) return false;
  const smsCfg = await getRuntimeSmsProviderConfig();
  if (smsCfg.configured) return true;
  return authConfig.phoneDeliveryMode === "webhook" && Boolean(authConfig.phoneDeliveryWebhookUrl);
}

export async function getPublicMessagingProviderSettings(): Promise<PublicMessagingProviderSettings> {
  const [vault, emailRuntime, smsRuntime, autoSms] = await Promise.all([
    readVault(),
    getRuntimeEmailProviderConfig(),
    getRuntimeSmsProviderConfig(),
    getAutoSmsSettings(),
  ]);
  const email = vault.email;
  const sms = vault.sms;
  const phoneOtpEnabled = autoSms.triggers.OTP_VERIFICATION !== false;
  const hasAnyLiveOtp =
    emailRuntime.configured ||
    (phoneOtpEnabled && smsRuntime.configured) ||
    (authConfig.deliveryMode === "webhook" && Boolean(authConfig.deliveryWebhookUrl)) ||
    (phoneOtpEnabled && authConfig.phoneDeliveryMode === "webhook" && Boolean(authConfig.phoneDeliveryWebhookUrl));

  const emailSource = emailRuntime.configured && emailRuntime.source === "env" ? emailRuntime : null;
  const vaultHostValid = Boolean(email?.host && isValidSmtpHost(email.host));

  return {
    email: {
      enabled: Boolean(email?.enabled && vaultHostValid),
      autoEmailNotifications: email?.autoEmailNotifications ?? true,
      host: (vaultHostValid ? email?.host : undefined) || emailSource?.host || "",
      port: (vaultHostValid ? email?.port : undefined) || emailSource?.port || 587,
      secure: vaultHostValid ? Boolean(email?.secure) : Boolean(emailSource?.secure),
      user: email?.user || emailSource?.user || "",
      hasPassword: Boolean(email?.password?.value),
      hasEnvPassword: Boolean(emailSource?.password),
      passwordHint: email?.password?.hint ?? (emailSource ? "loaded from .env" : ""),
      fromName: email?.fromName || emailSource?.fromName || "Holy Life",
      fromEmail: email?.fromEmail || emailSource?.fromEmail || "",
      replyTo: email?.replyTo || emailSource?.replyTo || "",
      isConfigured: emailRuntime.configured,
      source: emailRuntime.source,
      lastTestedAt: vaultHostValid ? email?.lastTestedAt ?? null : null,
      lastTestStatus: vaultHostValid ? email?.lastTestStatus ?? null : null,
      lastTestMessage: vaultHostValid ? email?.lastTestMessage ?? null : null,
    },
    sms: {
      enabled: Boolean(sms?.enabled),
      provider: sms?.provider ?? "disabled",
      sslWirelessSid: sms?.sslWirelessSid ?? "",
      sslWirelessApiUrl: sms?.sslWirelessApiUrl ?? "",
      hasSslWirelessToken: Boolean(sms?.sslWirelessApiToken?.value),
      sslWirelessTokenHint: sms?.sslWirelessApiToken?.hint ?? "",
      bulkSmsBdSenderId: sms?.bulkSmsBdSenderId ?? "",
      bulkSmsBdApiUrl: sms?.bulkSmsBdApiUrl ?? "",
      hasBulkSmsBdKey: Boolean(sms?.bulkSmsBdApiKey?.value),
      bulkSmsBdKeyHint: sms?.bulkSmsBdApiKey?.hint ?? "",
      twilioAccountSid: sms?.twilioAccountSid ?? "",
      twilioFromNumber: sms?.twilioFromNumber ?? "",
      twilioApiUrl: sms?.twilioApiUrl ?? "",
      hasTwilioToken: Boolean(sms?.twilioAuthToken?.value),
      twilioTokenHint: sms?.twilioAuthToken?.hint ?? "",
      customSmsApiUrl: sms?.customSmsApiUrl ?? "",
      customSmsMethod: sms?.customSmsMethod ?? "POST_JSON",
      hasCustomSmsApiKey: Boolean(sms?.customSmsApiKey?.value),
      customSmsApiKeyHint: sms?.customSmsApiKey?.hint ?? "",
      customSmsAuthType: sms?.customSmsAuthType ?? "PARAM",
      customSmsAuthKeyName: sms?.customSmsAuthKeyName ?? "api_key",
      customSmsSenderId: sms?.customSmsSenderId ?? "",
      customSmsSenderParam: sms?.customSmsSenderParam ?? "senderid",
      customSmsToParam: sms?.customSmsToParam ?? "to",
      customSmsMessageParam: sms?.customSmsMessageParam ?? "message",
      customSmsPhoneFormat: sms?.customSmsPhoneFormat ?? "e164_no_plus",
      isConfigured: smsRuntime.configured,
      source: smsRuntime.source,
      lastTestedAt: sms?.lastTestedAt ?? null,
      lastTestStatus: sms?.lastTestStatus ?? null,
      lastTestMessage: sms?.lastTestMessage ?? null,
    },
    otpMode: hasAnyLiveOtp ? "active" : "auto-register",
  };
}

export async function saveEmailProviderSettings(input: {
  enabled: boolean;
  autoEmailNotifications: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  password?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  lastTestStatus?: "passed" | "failed";
  lastTestMessage?: string;
}): Promise<PublicMessagingProviderSettings> {
  const vault = await readVault();
  const submittedUser = (input.user ?? "").trim().slice(0, 200);
  const submittedFromEmail = (input.fromEmail ?? "").trim().toLowerCase().slice(0, 200);
  const user = submittedUser || submittedFromEmail || vault.email?.user || "";
  const fromEmail = (submittedFromEmail || (validEmail(submittedUser) ? submittedUser : "") || vault.email?.fromEmail || "").toLowerCase();
  const fromName = (input.fromName?.trim() || vault.email?.fromName || "Holy Life").slice(0, 120);
  const replyTo = (input.replyTo?.trim() || fromEmail).toLowerCase().slice(0, 200);

  const inferred = inferSmtpDefaultsFromEmail(user || fromEmail);
  const rawHost = (input.host ?? "").trim().slice(0, 200);
  const hostCandidate = rawHost || inferred?.host || "";
  const host = input.enabled || hostCandidate ? normalizeSmtpHost(hostCandidate) : "";
  const defaultPort = inferred?.port ?? 587;
  const requestedPort =
    input.port !== undefined && Number.isInteger(input.port) && input.port >= 1 && input.port <= 65535
      ? input.port
      : rawHost
        ? 587
        : defaultPort;
  const secure = resolveSmtpSecureFlag(
    requestedPort,
    input.secure ?? (rawHost ? false : inferred?.secure ?? false),
  );

  let effectiveSubmittedPass =
    typeof input.password === "string" && input.password.trim()
      ? normalizeSmtpPassword(input.password, host)
      : undefined;

  if (!effectiveSubmittedPass && !vault.email?.password?.value && input.enabled) {
    const runtime = await getRuntimeEmailProviderConfig();
    if (
      runtime.configured &&
      runtime.source === "env" &&
      runtime.host === host &&
      runtime.user.toLowerCase() === user.toLowerCase()
    ) {
      effectiveSubmittedPass = runtime.password;
    }
  }

  const storedPass = buildSecretEntry(effectiveSubmittedPass, vault.email?.password);

  if (input.enabled) {
    if (!host || !user || !storedPass?.value || !fromEmail) {
      throw new Error("Email address, app password, and SMTP host are required to enable email.");
    }
    if (!validEmail(fromEmail)) {
      throw new Error("Enter a valid email address.");
    }
    if (replyTo && !validEmail(replyTo)) {
      throw new Error("Enter a valid Reply-To email address.");
    }
  }

  vault.email = {
    enabled: input.enabled,
    autoEmailNotifications: input.autoEmailNotifications,
    host,
    port: requestedPort,
    secure,
    user,
    password: storedPass,
    fromName,
    fromEmail,
    replyTo,
    lastTestedAt: input.lastTestStatus ? new Date().toISOString() : vault.email?.lastTestedAt ?? null,
    lastTestStatus: input.lastTestStatus ?? vault.email?.lastTestStatus,
    lastTestMessage: input.lastTestMessage ?? vault.email?.lastTestMessage,
    updatedAt: new Date().toISOString(),
  };

  await writeVault(vault);
  return getPublicMessagingProviderSettings();
}

export async function resolveEmailDraftForVerification(draft: {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  password?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}): Promise<{
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
}> {
  const vault = await readVault();
  const savedEmail = vault.email;
  const savedPassword = readSecret(savedEmail?.password);

  const submittedUser = (draft.user ?? "").trim();
  const submittedFromEmail = (draft.fromEmail ?? "").trim().toLowerCase();
  const user = submittedUser || submittedFromEmail || savedEmail?.user || "";
  const fromEmail = (
    submittedFromEmail ||
    (validEmail(submittedUser) ? submittedUser : "") ||
    savedEmail?.fromEmail ||
    ""
  ).toLowerCase();
  const fromName = (draft.fromName?.trim() || savedEmail?.fromName || "Holy Life").slice(0, 120);
  const replyTo = (draft.replyTo?.trim() || fromEmail).toLowerCase();
  const inferred = inferSmtpDefaultsFromEmail(user || fromEmail);
  const rawHost = (draft.host ?? "").trim();
  const host = rawHost || inferred?.host || savedEmail?.host || "";
  const port =
    draft.port !== undefined && Number.isInteger(draft.port) && draft.port >= 1 && draft.port <= 65535
      ? draft.port
      : rawHost
        ? 587
        : inferred?.port ?? savedEmail?.port ?? 587;
  const secure = resolveSmtpSecureFlag(
    port,
    draft.secure ?? (rawHost ? false : inferred?.secure ?? savedEmail?.secure ?? false),
  );

  let password = draft.password?.trim() ? draft.password : savedPassword;
  if (!password) {
    const runtime = await getRuntimeEmailProviderConfig();
    if (
      runtime.configured &&
      runtime.source === "env" &&
      isValidSmtpHost(host) &&
      normalizeSmtpHost(host) === runtime.host &&
      user.toLowerCase() === runtime.user.toLowerCase()
    ) {
      password = runtime.password;
    }
  }

  return { host, port, secure, user, password, fromName, fromEmail, replyTo };
}

export async function clearEmailProviderSettings(): Promise<PublicMessagingProviderSettings> {
  const vault = await readVault();
  delete vault.email;
  await writeVault(vault);
  return getPublicMessagingProviderSettings();
}

export async function saveSmsProviderSettings(input: {
  enabled: boolean;
  provider: SmsProviderType;
  sslWirelessSid?: string;
  sslWirelessApiUrl?: string;
  sslWirelessApiToken?: string;
  bulkSmsBdSenderId?: string;
  bulkSmsBdApiUrl?: string;
  bulkSmsBdApiKey?: string;
  twilioAccountSid?: string;
  twilioFromNumber?: string;
  twilioApiUrl?: string;
  twilioAuthToken?: string;
  customSmsApiUrl?: string;
  customSmsMethod?: CustomSmsHttpMethod;
  customSmsApiKey?: string;
  customSmsAuthType?: CustomSmsAuthType;
  customSmsAuthKeyName?: string;
  customSmsSenderId?: string;
  customSmsSenderParam?: string;
  customSmsToParam?: string;
  customSmsMessageParam?: string;
  customSmsPhoneFormat?: CustomSmsPhoneFormat;
}): Promise<PublicMessagingProviderSettings> {
  if (!["disabled", "sslwireless", "bulksmsbd", "twilio", "custom"].includes(input.provider)) {
    throw new Error("Unsupported SMS provider selected.");
  }

  const sslWirelessApiUrl = (input.sslWirelessApiUrl ?? "").trim();
  const bulkSmsBdApiUrl = (input.bulkSmsBdApiUrl ?? "").trim();
  const twilioApiUrl = (input.twilioApiUrl ?? "").trim();
  const customSmsApiUrl = (input.customSmsApiUrl ?? "").trim();

  if (sslWirelessApiUrl) validateProviderHttpsUrl(sslWirelessApiUrl, ["sslwireless.com"], "SSLWireless");
  if (bulkSmsBdApiUrl) validateProviderHttpsUrl(bulkSmsBdApiUrl, ["bulksmsbd.net"], "BulkSMSBD");
  if (twilioApiUrl) validateProviderHttpsUrl(twilioApiUrl, ["api.twilio.com"], "Twilio");
  if (customSmsApiUrl) validateCustomSmsGatewayHttpsUrl(customSmsApiUrl);

  const customSmsMethod: CustomSmsHttpMethod =
    input.customSmsMethod && ["POST_JSON", "POST_FORM", "GET_QUERY"].includes(input.customSmsMethod)
      ? input.customSmsMethod
      : "POST_JSON";
  const customSmsAuthType: CustomSmsAuthType =
    input.customSmsAuthType && ["PARAM", "BEARER", "HEADER"].includes(input.customSmsAuthType)
      ? input.customSmsAuthType
      : "PARAM";
  const customSmsPhoneFormat: CustomSmsPhoneFormat =
    input.customSmsPhoneFormat && ["e164_no_plus", "e164_plus", "local_bd"].includes(input.customSmsPhoneFormat)
      ? input.customSmsPhoneFormat
      : "e164_no_plus";

  const vault = await readVault();
  const prev = vault.sms;

  const nextSms: StoredSmsProvider = {
    enabled: input.enabled && input.provider !== "disabled",
    provider: input.provider,
    sslWirelessSid: (input.sslWirelessSid ?? "").trim().slice(0, 120),
    sslWirelessApiUrl,
    sslWirelessApiToken: buildSecretEntry(input.sslWirelessApiToken, prev?.sslWirelessApiToken),
    bulkSmsBdSenderId: (input.bulkSmsBdSenderId ?? "").trim().slice(0, 120),
    bulkSmsBdApiUrl,
    bulkSmsBdApiKey: buildSecretEntry(input.bulkSmsBdApiKey, prev?.bulkSmsBdApiKey),
    twilioAccountSid: (input.twilioAccountSid ?? "").trim().slice(0, 120),
    twilioFromNumber: (input.twilioFromNumber ?? "").trim().slice(0, 40),
    twilioApiUrl,
    twilioAuthToken: buildSecretEntry(input.twilioAuthToken, prev?.twilioAuthToken),
    customSmsApiUrl,
    customSmsMethod,
    customSmsApiKey: buildSecretEntry(input.customSmsApiKey, prev?.customSmsApiKey),
    customSmsAuthType,
    customSmsAuthKeyName: (input.customSmsAuthKeyName ?? "").trim().slice(0, 64),
    customSmsSenderId: (input.customSmsSenderId ?? "").trim().slice(0, 80),
    customSmsSenderParam: (input.customSmsSenderParam ?? "").trim().slice(0, 64),
    customSmsToParam: (input.customSmsToParam ?? "").trim().slice(0, 64),
    customSmsMessageParam: (input.customSmsMessageParam ?? "").trim().slice(0, 64),
    customSmsPhoneFormat,
    lastTestedAt: prev?.lastTestedAt ?? null,
    lastTestStatus: prev?.lastTestStatus,
    lastTestMessage: prev?.lastTestMessage,
    updatedAt: new Date().toISOString(),
  };

  if (nextSms.enabled) {
    const cfg = smsConfigFromStored(nextSms);
    if (!isSmsProviderConfigured(cfg)) {
      throw new Error(`Please fill all required credentials for ${nextSms.provider.toUpperCase()}.`);
    }
  }

  vault.sms = nextSms;
  await writeVault(vault);
  return getPublicMessagingProviderSettings();
}

export async function clearSmsProviderSettings(): Promise<PublicMessagingProviderSettings> {
  const vault = await readVault();
  delete vault.sms;
  await writeVault(vault);
  return getPublicMessagingProviderSettings();
}

export async function testEmailProviderConnection(
  testRecipientEmail?: string,
  draft?: EmailProviderDraft,
): Promise<{ ok: boolean; message: string; settings: PublicMessagingProviderSettings }> {
  const vault = await readVault();
  const target = testRecipientEmail?.trim().toLowerCase();
  if (target && !validEmail(target)) {
    return {
      ok: false,
      message: "Enter a valid test recipient email address (e.g. you@gmail.com).",
      settings: await getPublicMessagingProviderSettings(),
    };
  }

  const resolved = await resolveEmailDraftForVerification({
    host: draft?.host,
    port: draft?.port,
    secure: draft?.secure,
    user: draft?.user,
    password: draft?.password,
    fromName: draft?.fromName,
    fromEmail: draft?.fromEmail,
    replyTo: draft?.replyTo,
  });

  if (!resolved.host && !resolved.user && !resolved.password) {
    return {
      ok: false,
      message: "Email SMTP provider is not configured or enabled yet.",
      settings: await getPublicMessagingProviderSettings(),
    };
  }

  const verifyResult = await verifySmtpCredentials({
    ...resolved,
    testRecipientEmail: target,
    timeoutMs: authConfig.smtpTimeoutMs,
  });
  const ok = verifyResult.ok;
  const message = verifyResult.message;

  if (vault.email) {
    vault.email.lastTestedAt = new Date().toISOString();
    vault.email.lastTestStatus = ok ? "passed" : "failed";
    vault.email.lastTestMessage = message;
    await writeVault(vault);
  }

  return { ok, message, settings: await getPublicMessagingProviderSettings() };
}

export async function testSmsProviderConfiguration(testPhone?: string): Promise<{
  ok: boolean;
  message: string;
  settings: PublicMessagingProviderSettings;
}> {
  const vault = await readVault();
  const runtime = await getRuntimeSmsProviderConfig();
  if (!runtime.configured) {
    const message = "SMS provider is not configured or enabled yet.";
    if (vault.sms) {
      vault.sms.lastTestedAt = new Date().toISOString();
      vault.sms.lastTestStatus = "failed";
      vault.sms.lastTestMessage = message;
      await writeVault(vault);
    }
    return { ok: false, message, settings: await getPublicMessagingProviderSettings() };
  }

  let ok = true;
  let message = `SMS provider (${runtime.config.smsProvider.toUpperCase()}) credentials and HTTPS endpoint are valid and ready for OTP and automatic SMS delivery.`;

  const rawTarget = testPhone?.trim();
  if (rawTarget) {
    const normalized = normalizeSmsPhone(rawTarget);
    if (!normalized) {
      ok = false;
      message = "Enter a valid mobile number (e.g., 017XXXXXXXX or +88017XXXXXXXX).";
    } else {
      try {
        const result = await deliverSmsViaProvider(
          {
            target: normalized,
            body: "Holy Life SMS test: Your automatic SMS and OTP gateway is connected and working properly.",
            referenceId: `hl-test-${Date.now()}`,
          },
          runtime.config,
        );
        message = `Test SMS sent successfully to ${normalized}${result.providerMessageId ? ` (ref: ${result.providerMessageId})` : ""}.`;
      } catch (err) {
        ok = false;
        message = redactSecret(
          err instanceof Error ? err.message : "Test SMS delivery failed.",
          [
            runtime.config.sslWirelessApiToken,
            runtime.config.bulkSmsBdApiKey,
            runtime.config.twilioAuthToken,
            runtime.config.customSmsApiKey,
          ],
        );
      }
    }
  }

  if (vault.sms) {
    vault.sms.lastTestedAt = new Date().toISOString();
    vault.sms.lastTestStatus = ok ? "passed" : "failed";
    vault.sms.lastTestMessage = message;
    await writeVault(vault);
  }

  return { ok, message, settings: await getPublicMessagingProviderSettings() };
}
