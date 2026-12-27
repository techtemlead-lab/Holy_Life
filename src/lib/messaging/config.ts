export type MessagingMode = "disabled" | "webhook" | "provider";
export type ConfiguredMessagingChannel = "EMAIL" | "SMS" | "WHATSAPP";
export type SmsProviderType = "disabled" | "sslwireless" | "bulksmsbd" | "twilio" | "custom";
export type CustomSmsHttpMethod = "POST_JSON" | "POST_FORM" | "GET_QUERY";
export type CustomSmsAuthType = "PARAM" | "BEARER" | "HEADER";
export type CustomSmsPhoneFormat = "e164_no_plus" | "e164_plus" | "local_bd";
export type WhatsAppProviderType = "disabled" | "meta_cloud";

function integerFromEnv(name: string, fallback: number, minimum: number, maximum: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value;
}

export function parseSmsProvider(raw = process.env.SMS_PROVIDER ?? "disabled"): SmsProviderType {
  const value = raw.trim().toLowerCase();
  if (!["disabled", "sslwireless", "bulksmsbd", "twilio", "custom"].includes(value)) {
    throw new Error("SMS_PROVIDER must be 'disabled', 'sslwireless', 'bulksmsbd', 'twilio', or 'custom'.");
  }
  return value as SmsProviderType;
}

export function parseWhatsAppProvider(raw = process.env.WHATSAPP_PROVIDER ?? "disabled"): WhatsAppProviderType {
  const value = raw.trim().toLowerCase();
  if (!["disabled", "meta_cloud"].includes(value)) {
    throw new Error("WHATSAPP_PROVIDER must be 'disabled' or 'meta_cloud'.");
  }
  return value as WhatsAppProviderType;
}

export function parseConfiguredChannels(raw = process.env.MESSAGING_AUTO_CHANNELS ?? ""): ConfiguredMessagingChannel[] {
  const allowed = new Set<ConfiguredMessagingChannel>(["EMAIL", "SMS", "WHATSAPP"]);
  const values = raw
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const result: ConfiguredMessagingChannel[] = [];
  for (const value of values) {
    if (!allowed.has(value as ConfiguredMessagingChannel)) {
      throw new Error(`MESSAGING_AUTO_CHANNELS contains unsupported channel '${value}'.`);
    }
    if (!result.includes(value as ConfiguredMessagingChannel)) result.push(value as ConfiguredMessagingChannel);
  }
  return result;
}

const mode = (process.env.MESSAGING_MODE ?? "disabled").toLowerCase();
if (!(["disabled", "webhook", "provider"] as const).includes(mode as MessagingMode)) {
  throw new Error("MESSAGING_MODE must be 'disabled', 'webhook', or 'provider'.");
}

export const messagingConfig = {
  mode: mode as MessagingMode,
  webhookUrl: process.env.MESSAGING_WEBHOOK_URL,
  webhookSecret: process.env.MESSAGING_WEBHOOK_SECRET,
  callbackSecret: process.env.MESSAGING_CALLBACK_SECRET,
  dispatchSecret: process.env.MESSAGING_DISPATCH_SECRET,
  autoChannels: parseConfiguredChannels(),
  maxAttempts: integerFromEnv("MESSAGING_MAX_ATTEMPTS", 5, 1, 12),
  dispatchBatchSize: integerFromEnv("MESSAGING_DISPATCH_BATCH_SIZE", 50, 1, 250),
  campaignMaxRecipients: integerFromEnv("MESSAGING_CAMPAIGN_MAX_RECIPIENTS", 5000, 1, 50000),
  retryBaseSeconds: integerFromEnv("MESSAGING_RETRY_BASE_SECONDS", 60, 5, 3600),
  providerTimeoutMs: integerFromEnv("MESSAGING_PROVIDER_TIMEOUT_MS", 10000, 1000, 60000),
  staleLockMinutes: integerFromEnv("MESSAGING_STALE_LOCK_MINUTES", 10, 1, 120),
  appointmentReminderHours: integerFromEnv("MESSAGING_APPOINTMENT_REMINDER_HOURS", 24, 1, 168),
  followUpReminderDays: integerFromEnv("MESSAGING_FOLLOW_UP_REMINDER_DAYS", 1, 0, 30),
  automationLookaheadDays: integerFromEnv("MESSAGING_AUTOMATION_LOOKAHEAD_DAYS", 7, 1, 30),
  smsProvider: parseSmsProvider(),
  sslWirelessApiToken: process.env.SSLWIRELESS_API_TOKEN?.trim(),
  sslWirelessSid: process.env.SSLWIRELESS_SID?.trim(),
  sslWirelessApiUrl: process.env.SSLWIRELESS_API_URL?.trim(),
  bulkSmsBdApiKey: process.env.BULKSMSBD_API_KEY?.trim(),
  bulkSmsBdSenderId: process.env.BULKSMSBD_SENDER_ID?.trim(),
  bulkSmsBdApiUrl: process.env.BULKSMSBD_API_URL?.trim(),
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID?.trim(),
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN?.trim(),
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER?.trim(),
  twilioApiUrl: process.env.TWILIO_API_URL?.trim(),
  whatsappProvider: parseWhatsAppProvider(),
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim(),
  whatsappApiVersion: (process.env.WHATSAPP_API_VERSION?.trim() || "v21.0"),
  whatsappApiUrl: process.env.WHATSAPP_API_URL?.trim(),
} as const;

export type MessagingProviderConfig = {
  providerTimeoutMs: number;
  smsProvider: SmsProviderType;
  sslWirelessApiToken?: string;
  sslWirelessSid?: string;
  sslWirelessApiUrl?: string;
  bulkSmsBdApiKey?: string;
  bulkSmsBdSenderId?: string;
  bulkSmsBdApiUrl?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioFromNumber?: string;
  twilioApiUrl?: string;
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
  whatsappProvider: WhatsAppProviderType;
  whatsappPhoneNumberId?: string;
  whatsappAccessToken?: string;
  whatsappApiVersion: string;
  whatsappApiUrl?: string;
};
