import nodemailer from "nodemailer";
import { authConfig, appOrigin } from "@/lib/auth/config";
import type { WebsiteBranding } from "@/lib/cms/types";
import {
  isPlaceholderOrAgencyEmail,
  isPlaceholderOrAgencyPhone,
} from "@/lib/launch/status";
import { db } from "@/lib/db";
import { getAutoSmsSettings } from "@/lib/messaging/auto-sms";
import {
  deliverSmsViaProvider,
  isSmsProviderConfigured,
} from "@/lib/messaging/providers";
import {
  getRuntimeEmailProviderConfig,
  getRuntimeSmsProviderConfig,
  isValidSmtpHost,
  type RuntimeEmailProviderConfig,
} from "@/lib/messaging/provider-vault";
import { SMS_TRIGGER_TEMPLATE_CODES } from "@/lib/messaging/sms";
import { renderSmsTemplateSafe } from "@/lib/messaging/template";

export type AuthDelivery = {
  channel: "EMAIL" | "PHONE";
  target: string;
  purpose: "EMAIL_VERIFY" | "PHONE_VERIFY" | "PASSWORD_RESET" | "ADMIN_INVITE";
  code: string;
  token: string;
  surface?: "member" | "admin";
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export type AuthEmailSupport = {
  brandName: string;
  address: string;
  supportEmail: string | null;
  supportPhone: string | null;
};

export function resolveAuthEmailSupport(branding?: Partial<WebsiteBranding> | null): AuthEmailSupport {
  const brandName = branding?.name?.trim() || authConfig.smtpFromName || "Holy Life";
  const address = branding?.address?.trim() || "Rangpur, Bangladesh";
  const emailCandidate = [branding?.supportEmail, authConfig.smtpReplyTo, authConfig.smtpFromEmail].find(
    (candidate) => !isPlaceholderOrAgencyEmail(candidate),
  );
  const supportEmail = emailCandidate?.trim() ?? null;
  const supportPhone = !isPlaceholderOrAgencyPhone(branding?.supportPhone)
    ? branding?.supportPhone?.trim() ?? null
    : null;

  return { brandName, address, supportEmail, supportPhone };
}

export function buildAuthEmailContent(
  input: AuthDelivery,
  verificationUrl: string,
  support: AuthEmailSupport = resolveAuthEmailSupport(),
) {
  const copy = input.purpose === "PASSWORD_RESET"
    ? {
        subject: "Reset your Holy Life password",
        eyebrow: "Password recovery",
        title: "Reset your password",
        description: "Use the code below or the secure button to choose a new Holy Life password.",
        button: "Reset password",
      }
    : input.purpose === "ADMIN_INVITE"
      ? {
          subject: "Your Holy Life admin invitation",
          eyebrow: "Admin invitation",
          title: "You have been invited to Holy Life",
          description: "Use the secure button below to accept your invitation and set your password.",
          button: "Accept invitation",
        }
      : {
          subject: "Verify your Holy Life account",
          eyebrow: "Account verification",
          title: "Welcome to Holy Life",
          description: "Use the 6-digit code below or the secure button to verify your email address.",
          button: "Verify email",
        };

  const showCode = input.purpose !== "ADMIN_INVITE";
  const expiry = input.purpose === "PASSWORD_RESET"
    ? `${authConfig.passwordResetTtlMinutes} minutes`
    : `${authConfig.verificationTtlMinutes} minutes`;
  const safeUrl = escapeHtml(verificationUrl);
  const safeCode = escapeHtml(input.code);
  const safeBrand = escapeHtml(support.brandName);
  const safeAddress = escapeHtml(support.address);
  const supportParts = [support.supportEmail, support.supportPhone].filter((part): part is string => Boolean(part));
  const safeSupportHtml = supportParts.length > 0
    ? `<br>Support: ${supportParts.map(escapeHtml).join(" · ")}`
    : "";
  const supportText = supportParts.length > 0 ? `Support: ${supportParts.join(" | ")}` : "";

  const html = `<!doctype html>
<html><body style="margin:0;background:#f3f7f6;font-family:Arial,sans-serif;color:#172624">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;background:#f3f7f6"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;border:1px solid #dfe9e6;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 32px;background:#13272b;color:#fff"><div style="font-size:22px;font-weight:700">${safeBrand}</div><div style="margin-top:5px;color:#bfe2d9;font-size:13px">Complete Healthcare, Shopping &amp; Learning Platform</div></td></tr>
<tr><td style="padding:34px 32px">
<div style="color:#16705d;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">${copy.eyebrow}</div>
<h1 style="margin:10px 0 12px;font-size:28px;line-height:1.25">${copy.title}</h1>
<p style="margin:0 0 24px;color:#526360;line-height:1.65">${copy.description}</p>
${showCode ? `<div style="margin:0 0 22px;padding:18px;text-align:center;background:#eef8f5;border-radius:12px"><div style="font-size:12px;color:#61736f;text-transform:uppercase;letter-spacing:.08em">Your 6-digit code</div><div style="margin-top:7px;font-size:32px;font-weight:800;letter-spacing:.22em;color:#143d35">${safeCode}</div></div>` : ""}
<a href="${safeUrl}" style="display:block;padding:14px 18px;background:#16705d;color:#fff;text-align:center;text-decoration:none;border-radius:10px;font-weight:700">${copy.button}</a>
<p style="margin:20px 0 0;color:#687874;font-size:13px;line-height:1.6">This secure request expires in ${expiry}. If you did not request this action, you can safely ignore this email.</p>
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e4ecea;color:#71817e;font-size:12px;line-height:1.6">${safeBrand} · ${safeAddress}${safeSupportHtml}</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    support.brandName,
    copy.title,
    "",
    copy.description,
    showCode ? `Verification code: ${input.code}` : "",
    `Secure link: ${verificationUrl}`,
    `Expires in ${expiry}.`,
    ...(supportText ? ["", supportText] : []),
  ].filter((line, index, arr) => line !== "" || (index > 0 && arr[index - 1] !== "")).join("\n");

  return { subject: copy.subject, html, text };
}

async function deliverBySmtp(
  input: AuthDelivery,
  verificationUrl: string,
  runtimeSmtp?: Extract<RuntimeEmailProviderConfig, { configured: true }>,
): Promise<void> {
  if (input.channel !== "EMAIL") {
    throw new Error("SMTP auth delivery supports email only. Configure an SMS provider for phone verification.");
  }
  const envPass = authConfig.smtpPassword;
  const smtp = runtimeSmtp ?? (
    authConfig.smtpHost && authConfig.smtpUser && envPass && authConfig.smtpFromEmail
      ? {
          configured: true as const,
          source: "env" as const,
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
        }
      : null
  );
  if (!smtp) {
    throw new Error("SMTP auth delivery is missing required configuration.");
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    requireTLS: !smtp.secure,
    auth: {
      user: smtp.user,
      pass: smtp.password,
    },
    connectionTimeout: authConfig.smtpTimeoutMs,
    greetingTimeout: authConfig.smtpTimeoutMs,
    socketTimeout: authConfig.smtpTimeoutMs,
  });
  const { getWebsiteBranding } = await import("@/lib/cms/queries");
  const branding = await getWebsiteBranding().catch(() => undefined);
  const content = buildAuthEmailContent(input, verificationUrl, resolveAuthEmailSupport(branding));
  const info = await transporter.sendMail({
    from: { name: smtp.fromName, address: smtp.fromEmail },
    to: input.target,
    replyTo: smtp.replyTo || smtp.fromEmail,
    subject: content.subject,
    text: content.text,
    html: content.html,
  });

  if (!info.accepted.map(String).some((address) => address.toLowerCase() === input.target.toLowerCase())) {
    throw new Error("SMTP provider did not accept the authentication email recipient.");
  }
}

export async function deliverNotificationEmailViaRuntimeSmtp(input: {
  to: string;
  title: string;
  message?: string | null;
  href?: string | null;
}): Promise<boolean> {
  const smtp = await getRuntimeEmailProviderConfig();
  if (!smtp.configured || !smtp.autoEmailNotifications) return false;
  const fullUrl = input.href
    ? /^https?:\/\//i.test(input.href)
      ? input.href
      : `${appOrigin()}${input.href.startsWith("/") ? input.href : `/${input.href}`}`
    : null;
  const safeTitle = escapeHtml(input.title);
  const safeMessage = input.message ? escapeHtml(input.message).replaceAll("\n", "<br>") : "";
  const safeUrl = fullUrl ? escapeHtml(fullUrl) : null;
  const safeBrand = escapeHtml(smtp.fromName || "Holy Life");

  const html = `<!doctype html>
<html><body style="margin:0;background:#f3f7f6;font-family:Arial,sans-serif;color:#172624">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;background:#f3f7f6"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #dfe9e6;border-radius:16px;overflow:hidden">
<tr><td style="padding:20px 28px;background:#13272b;color:#fff;font-size:18px;font-weight:700">${safeBrand}</td></tr>
<tr><td style="padding:28px">
<h2 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#13272b">${safeTitle}</h2>
${safeMessage ? `<p style="margin:0 0 20px;color:#4a5d59;font-size:14px;line-height:1.65">${safeMessage}</p>` : ""}
${safeUrl ? `<a href="${safeUrl}" style="display:inline-block;padding:11px 18px;background:#0e5a4c;color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:700">Open details</a>` : ""}
</td></tr>
<tr><td style="padding:14px 28px;border-top:1px solid #e4ecea;color:#71817e;font-size:11px">Sent automatically by ${safeBrand}.</td></tr>
</table></td></tr></table></body></html>`;

  const text = [input.title, input.message ?? "", fullUrl ?? ""].filter(Boolean).join("\n\n");
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    requireTLS: !smtp.secure,
    auth: { user: smtp.user, pass: smtp.password },
    connectionTimeout: authConfig.smtpTimeoutMs,
    greetingTimeout: authConfig.smtpTimeoutMs,
    socketTimeout: authConfig.smtpTimeoutMs,
  });
  await transporter.sendMail({
    from: { name: smtp.fromName, address: smtp.fromEmail },
    to: input.to,
    replyTo: smtp.replyTo || smtp.fromEmail,
    subject: input.title,
    text,
    html,
  });
  return true;
}

async function deliverPhoneByWebhook(input: AuthDelivery, verificationUrl: string): Promise<void> {
  if (authConfig.phoneDeliveryMode !== "webhook" || !authConfig.phoneDeliveryWebhookUrl) {
    throw new Error("Phone authentication delivery is not configured.");
  }
  const response = await fetch(authConfig.phoneDeliveryWebhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(authConfig.phoneDeliveryWebhookSecret
        ? { authorization: `Bearer ${authConfig.phoneDeliveryWebhookSecret}` }
        : {}),
    },
    body: JSON.stringify({ ...input, url: verificationUrl }),
    signal: AbortSignal.timeout(authConfig.smtpTimeoutMs),
  });
  if (!response.ok) throw new Error(`Phone auth delivery webhook failed with status ${response.status}.`);
}

export function buildAuthSmsMessage(input: Pick<AuthDelivery, "purpose" | "code">): string {
  const ttl = input.purpose === "PASSWORD_RESET"
    ? authConfig.passwordResetTtlMinutes
    : authConfig.verificationTtlMinutes;
  const label = input.purpose === "PASSWORD_RESET"
    ? "password reset"
    : "verification";
  return `Your Holy Life ${label} code is ${input.code}. It expires in ${ttl} minutes. Never share this code.`;
}

export async function resolveAuthSmsMessage(input: Pick<AuthDelivery, "purpose" | "code">): Promise<string> {
  const fallback = buildAuthSmsMessage(input);
  const ttl = input.purpose === "PASSWORD_RESET"
    ? authConfig.passwordResetTtlMinutes
    : authConfig.verificationTtlMinutes;
  const label = input.purpose === "PASSWORD_RESET"
    ? "password reset"
    : "verification";

  try {
    const customTemplate = await db.messagingTemplate.findFirst({
      where: {
        code: SMS_TRIGGER_TEMPLATE_CODES.OTP_VERIFICATION,
        channel: "SMS",
        status: "ACTIVE",
      },
      select: { body: true },
    });
    if (!customTemplate?.body?.trim()) return fallback;

    const rendered = renderSmsTemplateSafe(
      customTemplate.body,
      {
        brand: "Holy Life",
        purpose: label,
        code: input.code,
        ttl: String(ttl),
      },
      fallback,
    );

    if (!rendered.includes(input.code)) {
      return `${rendered} Code: ${input.code}`;
    }
    return rendered;
  } catch {
    return fallback;
  }
}

function isLocalhostOrigin(): boolean {
  const hostname = new URL(appOrigin()).hostname;
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export function authDeliveryAvailable(channel: "EMAIL" | "PHONE"): boolean {
  if (channel === "PHONE") {
    if (authConfig.phoneDeliveryMode === "webhook") {
      return Boolean(authConfig.phoneDeliveryWebhookUrl);
    }
    if (authConfig.phoneDeliveryMode === "provider") {
      return isSmsProviderConfigured();
    }
    if (authConfig.phoneDeliveryMode === "log") {
      return isLocalhostOrigin();
    }
    return false;
  }
  if (
    authConfig.deliveryMode !== "webhook" &&
    authConfig.smtpHost &&
    authConfig.smtpUser &&
    authConfig.smtpPassword &&
    authConfig.smtpFromEmail &&
    isValidSmtpHost(authConfig.smtpHost)
  ) {
    return true;
  }
  if (authConfig.deliveryMode === "webhook") return Boolean(authConfig.deliveryWebhookUrl);
  if (authConfig.deliveryMode === "log") {
    return isLocalhostOrigin();
  }
  return false;
}

export async function deliverAuthChallenge(input: AuthDelivery): Promise<void> {
  const verificationUrl = input.purpose === "PASSWORD_RESET"
    ? `${appOrigin()}${input.surface === "admin" ? "/admin-reset-password" : "/reset-password"}?token=${encodeURIComponent(input.token)}`
    : input.purpose === "ADMIN_INVITE"
      ? `${appOrigin()}/admin-invitation?token=${encodeURIComponent(input.token)}`
      : `${appOrigin()}/verify?token=${encodeURIComponent(input.token)}`;

  if (input.channel === "PHONE") {
    const autoSmsSettings = await getAutoSmsSettings();
    if (autoSmsSettings.triggers.OTP_VERIFICATION === false) {
      throw new Error("SMS OTP delivery is disabled in SMS Gateway settings.");
    }
    const smsBody = await resolveAuthSmsMessage(input);
    const runtimeSms = await getRuntimeSmsProviderConfig();
    if (runtimeSms.configured && runtimeSms.source === "vault") {
      await deliverSmsViaProvider(
        {
          target: input.target,
          body: smsBody,
          referenceId: input.purpose,
        },
        runtimeSms.config,
      );
      return;
    }
    if (authConfig.phoneDeliveryMode === "webhook") {
      await deliverPhoneByWebhook(input, verificationUrl);
      return;
    }
    if (authConfig.phoneDeliveryMode === "provider") {
      await deliverSmsViaProvider({
        target: input.target,
        body: smsBody,
        referenceId: input.purpose,
      });
      return;
    }
    if (authConfig.phoneDeliveryMode === "log") {
      if (!isLocalhostOrigin()) {
        throw new Error("AUTH_PHONE_DELIVERY_MODE=log is allowed only for localhost. Configure webhook or provider delivery before deployment.");
      }
      console.info("[Holy Life phone auth delivery]", {
        channel: input.channel,
        target: input.target,
        purpose: input.purpose,
        code: input.code,
        message: smsBody,
      });
      return;
    }
    throw new Error("Phone authentication delivery is disabled. Configure AUTH_PHONE_DELIVERY_MODE.");
  }

  const runtimeEmail = await getRuntimeEmailProviderConfig();
  if (runtimeEmail.configured) {
    await deliverBySmtp(input, verificationUrl, runtimeEmail);
    return;
  }

  if (authConfig.deliveryMode === "log") {
    if (!isLocalhostOrigin()) {
      throw new Error("AUTH_DELIVERY_MODE=log is allowed only for localhost. Configure SMTP or webhook delivery before deployment.");
    }
    console.info("[Holy Life auth delivery]", {
      channel: input.channel,
      target: input.target,
      purpose: input.purpose,
      code: input.code,
      url: verificationUrl,
    });
    return;
  }

  if (authConfig.deliveryMode === "smtp") {
    await deliverBySmtp(input, verificationUrl);
    return;
  }

  if (authConfig.deliveryMode === "webhook") {
    if (!authConfig.deliveryWebhookUrl) throw new Error("AUTH_DELIVERY_WEBHOOK_URL is required for webhook delivery.");
    const response = await fetch(authConfig.deliveryWebhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(authConfig.deliveryWebhookSecret
          ? { authorization: `Bearer ${authConfig.deliveryWebhookSecret}` }
          : {}),
      },
      body: JSON.stringify({ ...input, url: verificationUrl }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Auth delivery webhook failed with status ${response.status}.`);
    return;
  }

  throw new Error("Authentication delivery is disabled. Configure AUTH_DELIVERY_MODE.");
}
