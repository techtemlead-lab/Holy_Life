"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Mail,
  MessageSquare,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { SmsAutomationAndTemplatesSection } from "@/components/super-admin/sms-gateway-studio";
import { Badge } from "@/components/ui/badge";
import type { AutoSmsSettings } from "@/lib/messaging/auto-sms-catalog";
import type {
  CustomSmsAuthType,
  CustomSmsHttpMethod,
  CustomSmsPhoneFormat,
  SmsProviderType,
} from "@/lib/messaging/config";
import type { PublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import type { SuperAdminSmsTemplateItem } from "@/lib/messaging/sms-templates";
import { cn } from "@/lib/utils";

function InlineToggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        aria-checked={checked}
        aria-label={label}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors",
          checked ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700",
        )}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span
          className={cn(
            "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    </div>
  );
}

export function MessagingProviderPanel({
  initial,
  initialAutoSms,
  initialTemplates,
  focus = "all",
}: {
  initial: PublicMessagingProviderSettings;
  initialAutoSms?: AutoSmsSettings;
  initialTemplates?: SuperAdminSmsTemplateItem[];
  focus?: "all" | "sms";
}) {
  const [settings, setSettings] = useState<PublicMessagingProviderSettings>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Email SMTP state
  const [emailEnabled, setEmailEnabled] = useState(initial.email.enabled);
  const [autoEmailNotifications, setAutoEmailNotifications] = useState(
    initial.email.autoEmailNotifications,
  );
  const [host, setHost] = useState(initial.email.host);
  const [port, setPort] = useState(String(initial.email.port || 587));
  const [secure, setSecure] = useState(initial.email.secure);
  const [user, setUser] = useState(initial.email.user);
  const [password, setPassword] = useState("");
  const [fromName, setFromName] = useState(initial.email.fromName || "Holy Life");
  const [fromEmail, setFromEmail] = useState(initial.email.fromEmail);
  const [replyTo, setReplyTo] = useState(initial.email.replyTo);
  const [testEmail, setTestEmail] = useState("");

  // SMS provider state
  const [smsEnabled, setSmsEnabled] = useState(initial.sms.enabled);
  const [smsProvider, setSmsProvider] = useState<SmsProviderType>(initial.sms.provider);
  const [sslWirelessSid, setSslWirelessSid] = useState(initial.sms.sslWirelessSid);
  const [sslWirelessApiUrl, setSslWirelessApiUrl] = useState(initial.sms.sslWirelessApiUrl);
  const [sslWirelessApiToken, setSslWirelessApiToken] = useState("");
  const [bulkSmsBdSenderId, setBulkSmsBdSenderId] = useState(initial.sms.bulkSmsBdSenderId);
  const [bulkSmsBdApiUrl, setBulkSmsBdApiUrl] = useState(initial.sms.bulkSmsBdApiUrl);
  const [bulkSmsBdApiKey, setBulkSmsBdApiKey] = useState("");
  const [twilioAccountSid, setTwilioAccountSid] = useState(initial.sms.twilioAccountSid);
  const [twilioFromNumber, setTwilioFromNumber] = useState(initial.sms.twilioFromNumber);
  const [twilioApiUrl, setTwilioApiUrl] = useState(initial.sms.twilioApiUrl);
  const [twilioAuthToken, setTwilioAuthToken] = useState("");
  const [customSmsApiUrl, setCustomSmsApiUrl] = useState(initial.sms.customSmsApiUrl);
  const [customSmsMethod, setCustomSmsMethod] = useState<CustomSmsHttpMethod>(
    initial.sms.customSmsMethod,
  );
  const [customSmsApiKey, setCustomSmsApiKey] = useState("");
  const [customSmsAuthType, setCustomSmsAuthType] = useState<CustomSmsAuthType>(
    initial.sms.customSmsAuthType,
  );
  const [customSmsAuthKeyName, setCustomSmsAuthKeyName] = useState(
    initial.sms.customSmsAuthKeyName,
  );
  const [customSmsSenderId, setCustomSmsSenderId] = useState(initial.sms.customSmsSenderId);
  const [customSmsSenderParam, setCustomSmsSenderParam] = useState(
    initial.sms.customSmsSenderParam,
  );
  const [customSmsToParam, setCustomSmsToParam] = useState(initial.sms.customSmsToParam);
  const [customSmsMessageParam, setCustomSmsMessageParam] = useState(
    initial.sms.customSmsMessageParam,
  );
  const [customSmsPhoneFormat, setCustomSmsPhoneFormat] = useState<CustomSmsPhoneFormat>(
    initial.sms.customSmsPhoneFormat,
  );
  const [testPhone, setTestPhone] = useState("");

  async function callApi(action: string, payload: Record<string, unknown> = {}) {
    setBusy(action);
    setFeedback(null);
    try {
      const res = await fetch("/api/super-admin/settings/messaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        settings?: PublicMessagingProviderSettings;
      };
      if (data.settings) {
        setSettings(data.settings);
      }
      if (!res.ok || !data.ok) {
        setFeedback({ ok: false, text: data.error || data.message || "Operation failed." });
      } else {
        setFeedback({ ok: true, text: data.message || "Saved successfully." });
        if (action === "save_email") setPassword("");
        if (action === "clear_email") {
          setEmailEnabled(false);
          setHost("");
          setPort("587");
          setSecure(false);
          setUser("");
          setPassword("");
          setFromEmail("");
          setReplyTo("");
        }
        if (action === "save_sms") {
          setSslWirelessApiToken("");
          setBulkSmsBdApiKey("");
          setTwilioAuthToken("");
          setCustomSmsApiKey("");
        }
        if (action === "clear_sms") {
          setSmsEnabled(false);
          setSmsProvider("disabled");
          setSslWirelessSid("");
          setSslWirelessApiUrl("");
          setSslWirelessApiToken("");
          setBulkSmsBdSenderId("");
          setBulkSmsBdApiUrl("");
          setBulkSmsBdApiKey("");
          setTwilioAccountSid("");
          setTwilioFromNumber("");
          setTwilioApiUrl("");
          setTwilioAuthToken("");
          setCustomSmsApiUrl("");
          setCustomSmsMethod("POST_JSON");
          setCustomSmsApiKey("");
          setCustomSmsAuthType("PARAM");
          setCustomSmsAuthKeyName("api_key");
          setCustomSmsSenderId("");
          setCustomSmsSenderParam("senderid");
          setCustomSmsToParam("to");
          setCustomSmsMessageParam("message");
          setCustomSmsPhoneFormat("e164_no_plus");
        }
      }
    } catch {
      setFeedback({ ok: false, text: "Network error while saving provider settings." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Live OTP Mode Banner */}
      <div
        className={cn(
          "flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4",
          settings.otpMode === "active"
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100"
            : "border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100",
        )}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="size-4 shrink-0" />
            <strong className="text-sm font-bold">
              {settings.otpMode === "active"
                ? "OTP Verification Active"
                : "Auto-Register Mode (No OTP Provider Active)"}
            </strong>
            <Badge
              variant={settings.otpMode === "active" ? "success" : "warning"}
            >
              {settings.otpMode === "active" ? "OTP Required" : "Auto-Verify On"}
            </Badge>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed opacity-90">
            {settings.otpMode === "active"
              ? "New customer registrations automatically receive a 6-digit OTP code via your configured Email or SMS provider and verify on /verify. Credentials are encrypted with AES-256-GCM."
              : "No live Email SMTP or SMS provider is enabled right now. New customers can register immediately without OTP verification until you enable a provider below."}
          </p>
        </div>
      </div>

      {feedback ? (
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium",
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900",
          )}
          role={feedback.ok ? "status" : "alert"}
        >
          {feedback.ok ? (
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="size-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* SMTP Email Provider Card */}
      {focus === "all" ? (
      <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
              <Mail className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">Email Provider (SMTP)</h3>
              <p className="text-xs text-muted-foreground">
                Used for registration OTP, password reset, and automatic email notifications.
              </p>
            </div>
          </div>
          <Badge variant={settings.email.isConfigured ? "success" : "secondary"}>
            {settings.email.isConfigured
              ? `Active (${settings.email.source.toUpperCase()})`
              : "Not configured"}
          </Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <InlineToggle
            checked={emailEnabled}
            description="Enable SMTP email OTP verification for signups & recovery."
            label="Enable email provider"
            onChange={setEmailEnabled}
          />
          <InlineToggle
            checked={autoEmailNotifications}
            description="Automatically email users for appointments, orders, and payments."
            label="Automatic email notifications"
            onChange={setAutoEmailNotifications}
          />
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1 text-xs font-semibold text-foreground">
            <span>SMTP Host</span>
            <input
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setHost(e.target.value)}
              placeholder="smtp.gmail.com"
              value={host}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-foreground">
            <span>SMTP Port</span>
            <input
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setPort(e.target.value)}
              placeholder="587"
              type="number"
              value={port}
            />
          </label>
          <div className="flex items-end">
            <label className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg border border-input bg-muted/20 px-3 text-xs font-semibold text-foreground">
              <input
                checked={secure}
                onChange={(e) => setSecure(e.target.checked)}
                type="checkbox"
              />
              <span>Use SSL/TLS (port 465)</span>
            </label>
          </div>
          <label className="space-y-1 text-xs font-semibold text-foreground">
            <span>SMTP Username</span>
            <input
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setUser(e.target.value)}
              placeholder="no-reply@yourdomain.com"
              value={user}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-foreground">
            <span>
              SMTP Password{" "}
              {settings.email.hasPassword ? (
                <span className="font-normal text-emerald-700">
                  (saved {settings.email.passwordHint})
                </span>
              ) : null}
            </span>
            <input
              autoComplete="new-password"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setPassword(e.target.value)}
              placeholder={settings.email.hasPassword ? "Leave blank to keep saved" : "App password / key"}
              type="password"
              value={password}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-foreground">
            <span>From Name</span>
            <input
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setFromName(e.target.value)}
              placeholder="Holy Life"
              value={fromName}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-foreground">
            <span>From Email</span>
            <input
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder="no-reply@yourdomain.com"
              type="email"
              value={fromEmail}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
            <span>Reply-To Email (optional)</span>
            <input
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              onChange={(e) => setReplyTo(e.target.value)}
              placeholder="support@yourdomain.com"
              type="email"
              value={replyTo}
            />
          </label>
        </div>

        {smsProvider === "custom" ? (
          <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/15 p-4">
            <p className="text-xs text-muted-foreground">
              Connect any local Bangladesh or global SMS gateway (e.g., GreenWeb, Alpha SMS, MiMSMS, Elitbuzz) using a public HTTPS endpoint. API key is encrypted with AES-256-GCM.
            </p>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
                <span>HTTPS API Endpoint URL *</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsApiUrl(e.target.value)}
                  placeholder="https://api.your-sms-provider.com/v1/send"
                  value={customSmsApiUrl}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>HTTP Method & Body</span>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
                  onChange={(e) => setCustomSmsMethod(e.target.value as CustomSmsHttpMethod)}
                  value={customSmsMethod}
                >
                  <option value="POST_JSON">POST (JSON)</option>
                  <option value="POST_FORM">POST (Form URL-Encoded)</option>
                  <option value="GET_QUERY">GET (Query Parameters)</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Auth Mode</span>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
                  onChange={(e) => setCustomSmsAuthType(e.target.value as CustomSmsAuthType)}
                  value={customSmsAuthType}
                >
                  <option value="PARAM">Query / Body Param</option>
                  <option value="BEARER">Authorization: Bearer</option>
                  <option value="HEADER">Custom Header</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>
                  API Key / Token *{" "}
                  {settings.sms.hasCustomSmsApiKey ? (
                    <span className="font-normal text-emerald-700">
                      (saved {settings.sms.customSmsApiKeyHint})
                    </span>
                  ) : null}
                </span>
                <input
                  autoComplete="new-password"
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                  onChange={(e) => setCustomSmsApiKey(e.target.value)}
                  placeholder={settings.sms.hasCustomSmsApiKey ? "Leave blank to keep saved" : "API key or token"}
                  type="password"
                  value={customSmsApiKey}
                />
              </label>
              {customSmsAuthType !== "BEARER" ? (
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>{customSmsAuthType === "HEADER" ? "Header Name" : "API Key Param Name"}</span>
                  <input
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                    onChange={(e) => setCustomSmsAuthKeyName(e.target.value)}
                    placeholder={customSmsAuthType === "HEADER" ? "X-API-Key" : "api_key"}
                    value={customSmsAuthKeyName}
                  />
                </label>
              ) : null}
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Sender ID (optional)</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                  onChange={(e) => setCustomSmsSenderId(e.target.value)}
                  placeholder="HOLYLIFE"
                  value={customSmsSenderId}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Sender ID Param Name</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsSenderParam(e.target.value)}
                  placeholder="senderid"
                  value={customSmsSenderParam}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Recipient Phone Param Name</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsToParam(e.target.value)}
                  placeholder="to"
                  value={customSmsToParam}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Message Body Param Name</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsMessageParam(e.target.value)}
                  placeholder="message"
                  value={customSmsMessageParam}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Phone Number Format</span>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
                  onChange={(e) => setCustomSmsPhoneFormat(e.target.value as CustomSmsPhoneFormat)}
                  value={customSmsPhoneFormat}
                >
                  <option value="e164_no_plus">88017XXXXXXXX (no +)</option>
                  <option value="e164_plus">+88017XXXXXXXX (E.164)</option>
                  <option value="local_bd">017XXXXXXXX (BD local)</option>
                </select>
              </label>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="h-9 w-56 rounded-lg border border-input bg-background px-3 text-xs"
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Optional test recipient email"
              type="email"
              value={testEmail}
            />
            <button
              className="ui-button ui-button-secondary inline-flex items-center gap-1.5"
              disabled={busy !== null}
              onClick={() => void callApi("test_email", { testEmail })}
              type="button"
            >
              <Send className="size-3.5" />
              {busy === "test_email" ? "Testing..." : "Test SMTP"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {settings.email.hasPassword || settings.email.host ? (
              <button
                className="ui-button ui-button-quiet inline-flex items-center gap-1.5 text-rose-700"
                disabled={busy !== null}
                onClick={() => void callApi("clear_email")}
                type="button"
              >
                <Trash2 className="size-3.5" />
                Clear
              </button>
            ) : null}
            <button
              className="ui-button ui-button-primary inline-flex items-center gap-1.5"
              disabled={busy !== null}
              onClick={() =>
                void callApi("save_email", {
                  enabled: emailEnabled,
                  autoEmailNotifications,
                  host,
                  port: Number.parseInt(port, 10) || 587,
                  secure,
                  user,
                  password: password || undefined,
                  fromName,
                  fromEmail,
                  replyTo,
                })
              }
              type="button"
            >
              <Save className="size-3.5" />
              {busy === "save_email" ? "Saving..." : "Save Email Provider"}
            </button>
          </div>
        </div>

        {settings.email.lastTestMessage ? (
          <p className="text-[11px] text-muted-foreground">
            Last test ({settings.email.lastTestStatus?.toUpperCase()}): {settings.email.lastTestMessage}
          </p>
        ) : null}
      </div>
      ) : null}

      {/* SMS Gateway & OTP Provider Card */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
              <MessageSquare className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">SMS Gateway & OTP Provider</h3>
              <p className="text-xs text-muted-foreground">
                Configure SSLWireless, BulkSMSBD, Twilio, or any custom HTTPS REST SMS API.
              </p>
            </div>
          </div>
          <Badge variant={settings.sms.isConfigured ? "success" : "secondary"}>
            {settings.sms.isConfigured
              ? `Active · ${settings.sms.provider.toUpperCase()} (${settings.sms.source.toUpperCase()})`
              : "Not configured"}
          </Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <InlineToggle
            checked={smsEnabled}
            description="Enable SMS gateway for OTP verification and automated notifications."
            label="Enable SMS Gateway"
            onChange={setSmsEnabled}
          />
          <label className="flex flex-col justify-center space-y-1 rounded-xl border border-border bg-muted/20 px-4 py-2.5 text-xs font-semibold text-foreground">
            <span>Gateway Provider</span>
            <select
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
              onChange={(e) => {
                const next = e.target.value as SmsProviderType;
                setSmsProvider(next);
                if (next !== "disabled" && !smsEnabled) {
                  setSmsEnabled(true);
                }
              }}
              value={smsProvider}
            >
              <option value="disabled">Disabled</option>
              <option value="sslwireless">SSLWireless (Bangladesh)</option>
              <option value="bulksmsbd">BulkSMSBD (Bangladesh)</option>
              <option value="twilio">Twilio (Global)</option>
              <option value="custom">Custom HTTPS API (Any Provider)</option>
            </select>
          </label>
        </div>

        {smsProvider === "sslwireless" ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>SID (Sender ID)</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setSslWirelessSid(e.target.value)}
                value={sslWirelessSid}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>
                API Token{" "}
                {settings.sms.hasSslWirelessToken ? (
                  <span className="font-normal text-emerald-700">
                    (saved {settings.sms.sslWirelessTokenHint})
                  </span>
                ) : null}
              </span>
              <input
                autoComplete="new-password"
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setSslWirelessApiToken(e.target.value)}
                placeholder={settings.sms.hasSslWirelessToken ? "Leave blank to keep saved" : "API token"}
                type="password"
                value={sslWirelessApiToken}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Custom HTTPS API URL (optional)</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setSslWirelessApiUrl(e.target.value)}
                placeholder="https://smsplus.sslwireless.com/api/v3/send-sms"
                value={sslWirelessApiUrl}
              />
            </label>
          </div>
        ) : null}

        {smsProvider === "bulksmsbd" ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Sender ID</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setBulkSmsBdSenderId(e.target.value)}
                value={bulkSmsBdSenderId}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>
                API Key{" "}
                {settings.sms.hasBulkSmsBdKey ? (
                  <span className="font-normal text-emerald-700">
                    (saved {settings.sms.bulkSmsBdKeyHint})
                  </span>
                ) : null}
              </span>
              <input
                autoComplete="new-password"
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setBulkSmsBdApiKey(e.target.value)}
                placeholder={settings.sms.hasBulkSmsBdKey ? "Leave blank to keep saved" : "API key"}
                type="password"
                value={bulkSmsBdApiKey}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Custom HTTPS API URL (optional)</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setBulkSmsBdApiUrl(e.target.value)}
                placeholder="https://bulksmsbd.net/api/smsapi"
                value={bulkSmsBdApiUrl}
              />
            </label>
          </div>
        ) : null}

        {smsProvider === "twilio" ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Account SID</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setTwilioAccountSid(e.target.value)}
                value={twilioAccountSid}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>
                Auth Token{" "}
                {settings.sms.hasTwilioToken ? (
                  <span className="font-normal text-emerald-700">
                    (saved {settings.sms.twilioTokenHint})
                  </span>
                ) : null}
              </span>
              <input
                autoComplete="new-password"
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setTwilioAuthToken(e.target.value)}
                placeholder={settings.sms.hasTwilioToken ? "Leave blank to keep saved" : "Auth token"}
                type="password"
                value={twilioAuthToken}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>From Number</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setTwilioFromNumber(e.target.value)}
                placeholder="+15005550006"
                value={twilioFromNumber}
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              <span>Custom HTTPS API URL (optional)</span>
              <input
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                onChange={(e) => setTwilioApiUrl(e.target.value)}
                placeholder="https://api.twilio.com"
                value={twilioApiUrl}
              />
            </label>
          </div>
        ) : null}

        {smsProvider === "custom" ? (
          <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/15 p-4">
            <p className="text-xs text-muted-foreground">
              Connect any local Bangladesh or global SMS gateway (e.g., GreenWeb, Alpha SMS, MiMSMS, Elitbuzz) using a public HTTPS endpoint. API key is encrypted with AES-256-GCM.
            </p>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
                <span>HTTPS API Endpoint URL *</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsApiUrl(e.target.value)}
                  placeholder="https://api.your-sms-provider.com/v1/send"
                  value={customSmsApiUrl}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>HTTP Method & Body</span>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
                  onChange={(e) => setCustomSmsMethod(e.target.value as CustomSmsHttpMethod)}
                  value={customSmsMethod}
                >
                  <option value="POST_JSON">POST (JSON)</option>
                  <option value="POST_FORM">POST (Form URL-Encoded)</option>
                  <option value="GET_QUERY">GET (Query Parameters)</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Auth Mode</span>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
                  onChange={(e) => setCustomSmsAuthType(e.target.value as CustomSmsAuthType)}
                  value={customSmsAuthType}
                >
                  <option value="PARAM">Query / Body Param</option>
                  <option value="BEARER">Authorization: Bearer</option>
                  <option value="HEADER">Custom Header</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>
                  API Key / Token *{" "}
                  {settings.sms.hasCustomSmsApiKey ? (
                    <span className="font-normal text-emerald-700">
                      (saved {settings.sms.customSmsApiKeyHint})
                    </span>
                  ) : null}
                </span>
                <input
                  autoComplete="new-password"
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                  onChange={(e) => setCustomSmsApiKey(e.target.value)}
                  placeholder={settings.sms.hasCustomSmsApiKey ? "Leave blank to keep saved" : "API key or token"}
                  type="password"
                  value={customSmsApiKey}
                />
              </label>
              {customSmsAuthType !== "BEARER" ? (
                <label className="space-y-1 text-xs font-semibold text-foreground">
                  <span>{customSmsAuthType === "HEADER" ? "Header Name" : "API Key Param Name"}</span>
                  <input
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                    onChange={(e) => setCustomSmsAuthKeyName(e.target.value)}
                    placeholder={customSmsAuthType === "HEADER" ? "X-API-Key" : "api_key"}
                    value={customSmsAuthKeyName}
                  />
                </label>
              ) : null}
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Sender ID (optional)</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                  onChange={(e) => setCustomSmsSenderId(e.target.value)}
                  placeholder="HOLYLIFE"
                  value={customSmsSenderId}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Sender ID Param Name</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsSenderParam(e.target.value)}
                  placeholder="senderid"
                  value={customSmsSenderParam}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Recipient Phone Param Name</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsToParam(e.target.value)}
                  placeholder="to"
                  value={customSmsToParam}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Message Body Param Name</span>
                <input
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs font-normal"
                  onChange={(e) => setCustomSmsMessageParam(e.target.value)}
                  placeholder="message"
                  value={customSmsMessageParam}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span>Phone Number Format</span>
                <select
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-normal"
                  onChange={(e) => setCustomSmsPhoneFormat(e.target.value as CustomSmsPhoneFormat)}
                  value={customSmsPhoneFormat}
                >
                  <option value="e164_no_plus">88017XXXXXXXX (no +)</option>
                  <option value="e164_plus">+88017XXXXXXXX (E.164)</option>
                  <option value="local_bd">017XXXXXXXX (BD local)</option>
                </select>
              </label>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="h-9 w-52 rounded-lg border border-input bg-background px-3 text-xs"
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="Optional test phone (017…)"
              type="tel"
              value={testPhone}
            />
            <button
              className="ui-button ui-button-secondary inline-flex items-center gap-1.5"
              disabled={busy !== null}
              onClick={() => void callApi("test_sms", { testPhone })}
              type="button"
            >
              <ShieldCheck className="size-3.5" />
              {busy === "test_sms" ? "Testing..." : testPhone.trim() ? "Send Test SMS" : "Validate SMS Config"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {settings.sms.provider !== "disabled" ? (
              <button
                className="ui-button ui-button-quiet inline-flex items-center gap-1.5 text-rose-700"
                disabled={busy !== null}
                onClick={() => void callApi("clear_sms")}
                type="button"
              >
                <Trash2 className="size-3.5" />
                Clear
              </button>
            ) : null}
            <button
              className="ui-button ui-button-primary inline-flex items-center gap-1.5"
              disabled={busy !== null}
              onClick={() =>
                void callApi("save_sms", {
                  enabled: smsEnabled,
                  provider: smsProvider,
                  sslWirelessSid,
                  sslWirelessApiUrl,
                  sslWirelessApiToken: sslWirelessApiToken || undefined,
                  bulkSmsBdSenderId,
                  bulkSmsBdApiUrl,
                  bulkSmsBdApiKey: bulkSmsBdApiKey || undefined,
                  twilioAccountSid,
                  twilioFromNumber,
                  twilioApiUrl,
                  twilioAuthToken: twilioAuthToken || undefined,
                  customSmsApiUrl,
                  customSmsMethod,
                  customSmsApiKey: customSmsApiKey || undefined,
                  customSmsAuthType,
                  customSmsAuthKeyName,
                  customSmsSenderId,
                  customSmsSenderParam,
                  customSmsToParam,
                  customSmsMessageParam,
                  customSmsPhoneFormat,
                })
              }
              type="button"
            >
              <Save className="size-3.5" />
              {busy === "save_sms" ? "Saving..." : "Save SMS Provider"}
            </button>
          </div>
        </div>

        {settings.sms.lastTestMessage ? (
          <p className="text-[11px] text-muted-foreground">
            Last check ({settings.sms.lastTestStatus?.toUpperCase()}): {settings.sms.lastTestMessage}
          </p>
        ) : null}
      </div>

      {initialAutoSms && initialTemplates ? (
        <SmsAutomationAndTemplatesSection
          initialAutoSms={initialAutoSms}
          initialTemplates={initialTemplates}
          onProviderSettingsUpdate={setSettings}
          smsConnected={settings.sms.isConfigured}
        />
      ) : null}
    </div>
  );
}
