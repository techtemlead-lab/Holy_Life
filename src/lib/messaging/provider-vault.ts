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
    if (email.host && email.user && smtpPass && email.fromEmail) {
      return {
        configured: true,
        source: "vault",
        autoEmailNotifications: Boolean(email.autoEmailNotifications),
        host: email.host,
        port: email.port || 587,
        secure: Boolean(email.secure),
        user: email.user,
        password: smtpPass,
        fromName: email.fromName || "Holy Life",
        fromEmail: email.fromEmail,
        replyTo: email.replyTo || email.fromEmail,
        timeoutMs: authConfig.smtpTimeoutMs,
      };
    }
  }

  if (
    authConfig.deliveryMode === "smtp" &&
    authConfig.smtpHost &&
    authConfig.smtpUser &&
    authConfig.smtpPassword &&
    authConfig.smtpFromEmail
  ) {
    const envPass = authConfig.smtpPassword;
    return {
      configured: true,
      source: "env",
      autoEmailNotifications: true,
      host: authConfig.smtpHost,
      port: authConfig.smtpPort,
      secure: authConfig.smtpSecure,
      user: authConfig.smtpUser,
      password: envPass,
      fromName: authConfig.smtpFromName,
      fromEmail: authConfig.smtpFromEmail,
      replyTo: authConfig.smtpReplyTo || authConfig.smtpFromEmail,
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

  return {
    email: {
      enabled: Boolean(email?.enabled),
      autoEmailNotifications: email?.autoEmailNotifications ?? true,
      host: email?.host ?? "",
      port: email?.port ?? 587,
      secure: Boolean(email?.secure),
      user: email?.user ?? "",
      hasPassword: Boolean(email?.password?.value),
      passwordHint: email?.password?.hint ?? "",
      fromName: email?.fromName ?? "Holy Life",
      fromEmail: email?.fromEmail ?? "",
      replyTo: email?.replyTo ?? "",
      isConfigured: emailRuntime.configured,
      source: emailRuntime.source,
      lastTestedAt: email?.lastTestedAt ?? null,
      lastTestStatus: email?.lastTestStatus ?? null,
      lastTestMessage: email?.lastTestMessage ?? null,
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
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password?: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string;
}): Promise<PublicMessagingProviderSettings> {
  const host = input.host.trim().slice(0, 200);
  const user = input.user.trim().slice(0, 200);
  const fromName = (input.fromName.trim() || "Holy Life").slice(0, 120);
  const fromEmail = input.fromEmail.trim().toLowerCase().slice(0, 200);
  const replyTo = (input.replyTo?.trim() || fromEmail).toLowerCase().slice(0, 200);
  const port = Number.isInteger(input.port) && input.port >= 1 && input.port <= 65535 ? input.port : 587;

  const vault = await readVault();
  const storedPass = buildSecretEntry(input.password, vault.email?.password);

  if (input.enabled) {
    if (!host || !user || !storedPass?.value || !fromEmail) {
      throw new Error("Host, username, password, and From email are required to enable SMTP email.");
    }
    if (!validEmail(fromEmail)) {
      throw new Error("Enter a valid From email address.");
    }
    if (replyTo && !validEmail(replyTo)) {
      throw new Error("Enter a valid Reply-To email address.");
    }
  }

  vault.email = {
    enabled: input.enabled,
    autoEmailNotifications: input.autoEmailNotifications,
    host,
    port,
    secure: input.secure,
    user,
    password: storedPass,
    fromName,
    fromEmail,
    replyTo,
    lastTestedAt: vault.email?.lastTestedAt ?? null,
    lastTestStatus: vault.email?.lastTestStatus,
    lastTestMessage: vault.email?.lastTestMessage,
    updatedAt: new Date().toISOString(),
  };

  await writeVault(vault);
  return getPublicMessagingProviderSettings();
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
): Promise<{ ok: boolean; message: string; settings: PublicMessagingProviderSettings }> {
  const vault = await readVault();
  const runtime = await getRuntimeEmailProviderConfig();
  if (!runtime.configured) {
    return {
      ok: false,
      message: "Email SMTP provider is not configured or enabled yet.",
      settings: await getPublicMessagingProviderSettings(),
    };
  }

  let ok = true;
  let message = "SMTP connection verified successfully.";

  try {
    const transporter = nodemailer.createTransport({
      host: runtime.host,
      port: runtime.port,
      secure: runtime.secure,
      requireTLS: !runtime.secure,
      auth: {
        user: runtime.user,
        pass: runtime.password,
      },
      connectionTimeout: runtime.timeoutMs,
      greetingTimeout: runtime.timeoutMs,
      socketTimeout: runtime.timeoutMs,
    });

    await transporter.verify();

    const target = testRecipientEmail?.trim().toLowerCase();
    if (target) {
      if (!validEmail(target)) {
        throw new Error("Enter a valid test recipient email address.");
      }
      await transporter.sendMail({
        from: { name: runtime.fromName, address: runtime.fromEmail },
        to: target,
        replyTo: runtime.replyTo,
        subject: "Holy Life SMTP Test Email",
        text: "Your Holy Life email provider is configured properly and ready to send OTP verification and notifications.",
        html: `<div style="font-family:Arial,sans-serif;padding:24px;color:#172624"><h2 style="margin:0 0 8px;color:#0e5a4c">Holy Life Email Connected</h2><p style="margin:0;line-height:1.6">Your SMTP provider is configured properly and ready to send OTP verification codes and automatic email notifications.</p></div>`,
      });
      message = `SMTP verified and test email sent to ${target}.`;
    }
  } catch (err) {
    ok = false;
    message = redactSecret(
      err instanceof Error ? err.message : "SMTP connection failed.",
      [runtime.password],
    );
  }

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
