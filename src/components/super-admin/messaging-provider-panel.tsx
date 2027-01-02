"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  HelpCircle,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  Save,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { SmsAutomationAndTemplatesSection } from "@/components/super-admin/sms-gateway-studio";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/ui/toast";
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
  focus?: "all" | "sms" | "email";
}) {
  const [settings, setSettings] = useState<PublicMessagingProviderSettings>(initial);
  const [busy, setBusy] = useState<string | null>(null);

  // Email SMTP state
  const [emailEnabled, setEmailEnabled] = useState(
    initial.email.enabled || initial.email.isConfigured,
  );
  const [autoEmailNotifications, setAutoEmailNotifications] = useState(
    initial.email.autoEmailNotifications ?? true,
  );
  const [host, setHost] = useState(initial.email.host);
  const [port, setPort] = useState(String(initial.email.port || 587));
  const [secure, setSecure] = useState(initial.email.secure);
  const [user, setUser] = useState(initial.email.user);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fromName, setFromName] = useState(initial.email.fromName || "Holy Life");
  const [fromEmail, setFromEmail] = useState(initial.email.fromEmail);
  const [replyTo, setReplyTo] = useState(initial.email.replyTo);
  const [testEmail, setTestEmail] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(
    Boolean(
      initial.email.host &&
        initial.email.host.toLowerCase() !== "smtp.gmail.com",
    ),
  );
  const [envGuideOpen, setEnvGuideOpen] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);

  const envSnippet = [
    "AUTH_DELIVERY_MODE=smtp",
    `SMTP_HOST=${host || "smtp.gmail.com"}`,
    `SMTP_PORT=${port || "587"}`,
    `SMTP_SECURE=${secure ? "true" : "false"}`,
    `SMTP_USER=${user || "your-email@gmail.com"}`,
    "SMTP_PASSWORD=your-16-char-app-password",
    `SMTP_FROM_NAME=${fromName || "Holy Life"}`,
    `SMTP_FROM_EMAIL=${fromEmail || user || "your-email@gmail.com"}`,
    `SMTP_REPLY_TO=${replyTo || fromEmail || user || "your-email@gmail.com"}`,
  ].join("\n");

  async function handleCopyEnv() {
    try {
      await navigator.clipboard.writeText(envSnippet);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2200);
    } catch {
      setCopiedEnv(false);
    }
  }

  function inferClientSmtp(rawEmail: string) {
    const clean = rawEmail.trim().toLowerCase();
    const at = clean.lastIndexOf("@");
    if (at === -1 || at === clean.length - 1) return null;
    const domain = clean.slice(at + 1);
    if (domain === "gmail.com" || domain === "googlemail.com") {
      return { host: "smtp.gmail.com", port: "587", secure: false, label: "Gmail" };
    }
    if (
      domain === "outlook.com" ||
      domain === "hotmail.com" ||
      domain === "live.com" ||
      domain === "office365.com"
    ) {
      return { host: "smtp.office365.com", port: "587", secure: false, label: "Outlook / 365" };
    }
    if (domain === "zoho.com" || domain === "zohomail.com" || domain === "zohomail.in") {
      return { host: "smtp.zoho.com", port: "465", secure: true, label: "Zoho Mail" };
    }
    if (domain === "yahoo.com" || domain === "ymail.com") {
      return { host: "smtp.mail.yahoo.com", port: "465", secure: true, label: "Yahoo Mail" };
    }
    return null;
  }

  const detectedSmtp = inferClientSmtp(user || fromEmail);

  function handleQuickEmailChange(nextEmail: string) {
    const prevUser = user.trim().toLowerCase();
    const prevFrom = fromEmail.trim().toLowerCase();
    const prevReply = replyTo.trim().toLowerCase();
    setUser(nextEmail);
    if (!prevFrom || prevFrom === prevUser) {
      setFromEmail(nextEmail);
    }
    if (!prevReply || prevReply === prevUser || prevReply === prevFrom) {
      setReplyTo(nextEmail);
    }
    const inferred = inferClientSmtp(nextEmail);
    if (inferred) {
      setHost(inferred.host);
      setPort(inferred.port);
      setSecure(inferred.secure);
    }
  }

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
        toast.error(data.error || data.message || "Operation failed.");
      } else {
        toast.success(data.message || "Saved successfully.");
        if (action === "save_email") {
          setPassword("");
          if (data.settings) {
            setEmailEnabled(data.settings.email.enabled || data.settings.email.isConfigured);
            setAutoEmailNotifications(data.settings.email.autoEmailNotifications);
            setHost(data.settings.email.host);
            setPort(String(data.settings.email.port || 587));
            setSecure(data.settings.email.secure);
            setUser(data.settings.email.user);
            setFromName(data.settings.email.fromName || "Holy Life");
            setFromEmail(data.settings.email.fromEmail);
            setReplyTo(data.settings.email.replyTo);
          }
        }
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
      toast.error("Network error while saving provider settings.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Plain-English Status Summary (focus === "email") */}
      {focus === "email" ? (
        <div
          className={cn(
            "overflow-hidden rounded-2xl border shadow-2xs",
            settings.email.isConfigured
              ? "border-emerald-200/90 bg-card dark:border-emerald-900/60"
              : "border-amber-200 bg-card dark:border-amber-900/60",
          )}
        >
          <div
            className={cn(
              "flex flex-wrap items-start justify-between gap-4 px-5 py-4",
              settings.email.isConfigured
                ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                : "bg-amber-50/70 dark:bg-amber-950/25",
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl",
                  settings.email.isConfigured
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-500 text-white",
                )}
              >
                {settings.email.isConfigured ? (
                  <CheckCircle2 className="size-5" />
                ) : (
                  <AlertCircle className="size-5" />
                )}
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-foreground sm:text-base">
                    {settings.email.isConfigured
                      ? "Email is connected and working!"
                      : "Email is not connected yet"}
                  </h2>
                  <Badge variant={settings.email.isConfigured ? "success" : "warning"}>
                    {settings.email.isConfigured
                      ? settings.email.source === "vault"
                        ? "Saved on this page"
                        : "Using server .env file"
                      : "Setup needed"}
                  </Badge>
                </div>
                <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                  {settings.email.isConfigured ? (
                    <>
                      Your website is currently sending OTP codes and update emails from{" "}
                      <strong className="font-semibold text-foreground">
                        {settings.email.fromEmail || settings.email.user}
                      </strong>
                      {settings.email.source === "env"
                        ? " (loaded automatically from your .env file). You do not need to change anything unless you want to switch to a different email."
                        : " (saved securely in the database). You can change it anytime below — no .env edit needed."}
                    </>
                  ) : (
                    <>
                      Follow the 3 simple steps below to connect your Gmail in about 2 minutes.{" "}
                      <strong className="font-semibold text-foreground">
                        No coding or .env editing is required
                      </strong>{" "}
                      — saving on this page activates emails immediately.
                    </>
                  )}
                </p>
              </div>
            </div>

            <a
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-semibold text-foreground shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40"
              href="https://myaccount.google.com/apppasswords"
              rel="noopener noreferrer"
              target="_blank"
            >
              Get Gmail App Password
              <ExternalLink className="size-3.5 text-muted-foreground" />
            </a>
          </div>
        </div>
      ) : (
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
      )}

      {/* SMTP Email Provider Studio */}
      {focus === "all" || focus === "email" ? (
      <div
        className={cn(
          focus === "email"
            ? "grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.95fr)]"
            : "",
        )}
      >
        {/* Main Setup Card */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
                <Mail className="size-5" />
              </span>
              <div>
                <h3 className="text-base font-bold tracking-tight text-foreground">
                  Email Provider (SMTP)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Enter your email and App Password — SMTP settings are detected and verified automatically.
                </p>
              </div>
            </div>
            <Badge variant={settings.email.isConfigured ? "success" : "secondary"}>
              {settings.email.isConfigured
                ? `Active · ${settings.email.source.toUpperCase()}`
                : "Not configured"}
            </Badge>
          </div>

          <div className="space-y-5 p-5">
            {/* 3-Step Visual Guide */}
            {focus === "email" ? (
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/20 p-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                    1
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-foreground">Create App Password</p>
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      In Google Account, turn on 2-Step Verification and generate a 16-letter App Password.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/20 p-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                    2
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-foreground">Fill 2 Boxes Below</p>
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      Type your Email Address and paste the App Password. We auto-fill server settings.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/20 p-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                    3
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-foreground">Save &amp; Verify</p>
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      We test Gmail before saving. If wrong, your old working email stays untouched.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Quick Setup: Email & App Password */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  <Sparkles className="size-3.5" />
                  <span>Quick Setup — Email &amp; App Password</span>
                </div>
                {detectedSmtp ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                    <CheckCircle2 className="size-3" />
                    Auto-detected {detectedSmtp.label} · no server setup needed
                  </span>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                  <span>Email Address *</span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      autoComplete="email"
                      className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 text-sm font-normal shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      onChange={(e) => handleQuickEmailChange(e.target.value)}
                      placeholder="example: holylifehealth@gmail.com"
                      type="email"
                      value={user}
                    />
                  </div>
                  <p className="text-[11px] font-normal text-muted-foreground">
                    Customers will receive OTP codes and update notifications from this email address.
                  </p>
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span className="flex flex-wrap items-center justify-between gap-1">
                    <span>16-Character App Password *</span>
                    {settings.email.hasPassword ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Saved {settings.email.passwordHint}
                      </span>
                    ) : settings.email.hasEnvPassword ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Using .env password
                      </span>
                    ) : null}
                  </span>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      autoComplete="new-password"
                      className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-10 font-mono text-sm font-normal tracking-wide shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        settings.email.hasPassword || settings.email.hasEnvPassword
                          ? "Leave blank to keep saved password"
                          : "xxxx xxxx xxxx xxxx"
                      }
                      type={showPassword ? "text" : "password"}
                      value={password}
                    />
                    <button
                      aria-label={showPassword ? "Hide app password" : "Show app password"}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition hover:text-foreground"
                      onClick={() => setShowPassword((prev) => !prev)}
                      type="button"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] font-normal text-muted-foreground">
                    Do <strong className="font-semibold text-foreground">not</strong> use your regular Gmail login password. Spaces are removed automatically.
                  </p>
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Sender / Display Name</span>
                  <input
                    className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    onChange={(e) => setFromName(e.target.value)}
                    placeholder="Holy Life"
                    value={fromName}
                  />
                  <p className="text-[11px] font-normal text-muted-foreground">
                    Shown as the sender name in customer inboxes.
                  </p>
                </label>
              </div>
            </div>

            {/* Delivery Switches */}
            <div className="grid gap-3 sm:grid-cols-2">
              <InlineToggle
                checked={emailEnabled}
                description="Send 6-digit OTP verification & password reset emails."
                label="Enable email provider"
                onChange={setEmailEnabled}
              />
              <InlineToggle
                checked={autoEmailNotifications}
                description="Email users automatically on status, link & order updates."
                label="Automatic email notifications"
                onChange={setAutoEmailNotifications}
              />
            </div>

            {/* Collapsible Advanced SMTP Settings */}
            <div className="overflow-hidden rounded-xl border border-border bg-muted/15">
              <button
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-foreground transition hover:bg-muted/35"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                type="button"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <Server className="size-3.5 text-muted-foreground" />
                  <span>Advanced SMTP Settings</span>
                  <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">
                    {host || "auto"}:{port || "587"} · {secure ? "SSL/TLS" : "STARTTLS"}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    advancedOpen ? "rotate-180" : "",
                  )}
                />
              </button>

              {advancedOpen ? (
                <div className="space-y-4 border-t border-border bg-background/60 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-muted-foreground">Quick presets:</span>
                    <button
                      className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground transition hover:border-emerald-300 hover:bg-emerald-50/50"
                      onClick={() => {
                        setHost("smtp.gmail.com");
                        setPort("587");
                        setSecure(false);
                      }}
                      type="button"
                    >
                      Gmail (smtp.gmail.com · 587)
                    </button>
                    <button
                      className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground transition hover:border-emerald-300 hover:bg-emerald-50/50"
                      onClick={() => {
                        setHost("smtp.office365.com");
                        setPort("587");
                        setSecure(false);
                      }}
                      type="button"
                    >
                      Outlook / 365 (smtp.office365.com · 587)
                    </button>
                    <button
                      className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground transition hover:border-emerald-300 hover:bg-emerald-50/50"
                      onClick={() => {
                        setHost("smtp.zoho.com");
                        setPort("465");
                        setSecure(true);
                      }}
                      type="button"
                    >
                      Zoho (smtp.zoho.com · 465)
                    </button>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="space-y-1 text-xs font-semibold text-foreground">
                      <span>SMTP Host</span>
                      <input
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        onChange={(e) => setHost(e.target.value)}
                        placeholder="smtp.gmail.com"
                        value={host}
                      />
                      {host.includes("@") ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                          <span>
                            Enter the mail server hostname (e.g. <code>smtp.gmail.com</code>), not an email address.
                          </span>
                          {host.trim().toLowerCase().endsWith("@gmail.com") ||
                          host.trim().toLowerCase().endsWith("@googlemail.com") ? (
                            <button
                              className="rounded bg-rose-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-800"
                              onClick={() => {
                                setHost("smtp.gmail.com");
                                setPort("587");
                                setSecure(false);
                              }}
                              type="button"
                            >
                              Use smtp.gmail.com
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-foreground">
                      <span>SMTP Port</span>
                      <input
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        onChange={(e) => {
                          const nextPort = e.target.value;
                          setPort(nextPort);
                          if (nextPort.trim() === "465") setSecure(true);
                          else if (nextPort.trim() === "587") setSecure(false);
                        }}
                        placeholder="587"
                        type="number"
                        value={port}
                      />
                    </label>
                    <div className="flex items-end">
                      <label className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 text-xs font-semibold text-foreground">
                        <input
                          checked={secure}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSecure(checked);
                            if (checked && port.trim() === "587") setPort("465");
                            else if (!checked && port.trim() === "465") setPort("587");
                          }}
                          type="checkbox"
                        />
                        <span>Use SSL/TLS (port 465)</span>
                      </label>
                    </div>
                    <label className="space-y-1 text-xs font-semibold text-foreground">
                      <span>From Email</span>
                      <input
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        onChange={(e) => setFromEmail(e.target.value)}
                        placeholder="no-reply@yourdomain.com"
                        type="email"
                        value={fromEmail}
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
                      <span>Reply-To Email (optional)</span>
                      <input
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        onChange={(e) => setReplyTo(e.target.value)}
                        placeholder="support@yourdomain.com"
                        type="email"
                        value={replyTo}
                      />
                    </label>
                  </div>
                </div>
              ) : null}
            </div>

            {focus !== "email" ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <input
                  className="h-9 w-64 rounded-lg border border-input bg-background px-3 text-xs"
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Test recipient email (e.g. you@gmail.com)"
                  type="email"
                  value={testEmail}
                />
                <button
                  className="ui-button ui-button-secondary inline-flex items-center gap-1.5"
                  disabled={busy !== null}
                  onClick={() =>
                    void callApi("test_email", {
                      testEmail,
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
                  <Send className="size-3.5" />
                  {busy === "test_email" ? "Testing..." : "Test SMTP"}
                </button>
              </div>
            ) : null}
          </div>

          {/* Card Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3.5">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              Credentials encrypted with AES-256-GCM before saving
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {settings.email.hasPassword || settings.email.host ? (
                <button
                  className="ui-button ui-button-quiet inline-flex items-center gap-1.5 text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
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
                    fromEmail: fromEmail || user,
                    replyTo: replyTo || fromEmail || user,
                    testEmail: testEmail || undefined,
                  })
                }
                type="button"
              >
                <Save className="size-3.5" />
                {busy === "save_email"
                  ? "Verifying & saving..."
                  : emailEnabled
                    ? "Save & Verify Email"
                    : "Save Email Settings"}
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Companion Sidebar (focus === "email") */}
        {focus === "email" ? (
          <aside className="space-y-5 xl:sticky xl:top-20">
            {/* Test & Health Card */}
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
              <div className="border-b border-border px-5 py-3.5">
                <h4 className="text-sm font-bold text-foreground">Send Test Email</h4>
                <p className="text-xs text-muted-foreground">
                  Verify your connection and deliver a sample inbox message.
                </p>
              </div>
              <div className="space-y-3.5 p-5">
                <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Active sender</span>
                    <span className="truncate font-semibold text-foreground">
                      {settings.email.fromEmail || user || "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Source</span>
                    <span className="font-semibold uppercase text-foreground">
                      {settings.email.source === "none" ? "None" : settings.email.source}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Connection</span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-semibold",
                        settings.email.isConfigured
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-amber-700 dark:text-amber-400",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          settings.email.isConfigured ? "bg-emerald-500" : "bg-amber-500",
                        )}
                      />
                      {settings.email.isConfigured ? "Ready" : "Pending setup"}
                    </span>
                  </div>
                </div>

                <label className="block space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Recipient email</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="Test recipient email (e.g. you@gmail.com)"
                    type="email"
                    value={testEmail}
                  />
                </label>

                <button
                  className="ui-button ui-button-secondary inline-flex h-10 w-full items-center justify-center gap-2 font-semibold"
                  disabled={busy !== null}
                  onClick={() =>
                    void callApi("test_email", {
                      testEmail,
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
                  <Send className="size-3.5" />
                  {busy === "test_email" ? "Sending test..." : "Test SMTP"}
                </button>

                {settings.email.lastTestMessage ? (
                  <div
                    className={cn(
                      "rounded-lg border px-3 py-2 text-[11px] leading-relaxed",
                      settings.email.lastTestStatus === "passed"
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200",
                    )}
                  >
                    <strong className="font-semibold">
                      Last check ({settings.email.lastTestStatus?.toUpperCase()}):
                    </strong>{" "}
                    {settings.email.lastTestMessage}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Automatic Email Coverage Card */}
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
              <div className="border-b border-border px-5 py-3.5">
                <h4 className="text-sm font-bold text-foreground">Automatic Email Events</h4>
                <p className="text-xs text-muted-foreground">
                  Delivered automatically when SMTP is active.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 xl:grid-cols-1">
                {[
                  "OTP & Account Verification",
                  "Password Reset Links",
                  "Appointments & Meeting Links",
                  "Digital Prescriptions",
                  "Orders & Courier Tracking",
                  "Payments & Refund Updates",
                  "Courses & Certificates",
                  "Support Tickets & Replies",
                ].map((item) => (
                  <div
                    className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-xs font-medium text-foreground"
                    key={item}
                  >
                    <CheckCircle2
                      className={cn(
                        "size-3.5 shrink-0",
                        settings.email.isConfigured && autoEmailNotifications
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground/50",
                      )}
                    />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Gmail App Password Guide */}
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
              <button
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-5 py-3.5 text-left transition hover:bg-muted/25"
                onClick={() => setEnvGuideOpen((prev) => !prev)}
                type="button"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <FileCode2 className="size-4 text-emerald-700 dark:text-emerald-400" />
                  How to set up .env (Optional)
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    envGuideOpen ? "rotate-180" : "",
                  )}
                />
              </button>
              {envGuideOpen ? (
                <div className="space-y-3 border-t border-border p-4">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    <strong className="font-semibold text-foreground">Do I need to edit .env?</strong> No! Saving your email &amp; App Password on this page works immediately and takes priority over <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">.env</code>. Use <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">.env</code> only if you want server-side setup on your VPS:
                  </p>
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-[11px] text-slate-400">
                      <span className="font-mono">.env</span>
                      <button
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
                        onClick={() => void handleCopyEnv()}
                        type="button"
                      >
                        {copiedEnv ? (
                          <>
                            <Check className="size-3 text-emerald-400" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
                      {envSnippet}
                    </pre>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    After editing <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px]">.env</code>, restart Docker with:{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                      docker compose up -d --build app
                    </code>
                  </p>
                </div>
              ) : (
                <p className="border-t border-border/60 px-5 py-2.5 text-[11px] text-muted-foreground">
                  Only needed for VPS / developer setup. Click to view &amp; copy exact <code className="font-mono">.env</code> lines.
                </p>
              )}
            </div>

            {/* Common Problems & Fixes */}
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
              <button
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-5 py-3.5 text-left transition hover:bg-muted/25"
                onClick={() => setFaqOpen((prev) => !prev)}
                type="button"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <HelpCircle className="size-4 text-sky-600 dark:text-sky-400" />
                  Common Problems &amp; Fixes
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    faqOpen ? "rotate-180" : "",
                  )}
                />
              </button>
              {faqOpen ? (
                <div className="space-y-3 border-t border-border p-4 text-xs leading-relaxed">
                  <div>
                    <p className="font-semibold text-foreground">Why does Gmail say &ldquo;Invalid login / 535&rdquo;?</p>
                    <p className="text-muted-foreground">
                      Google blocks normal Gmail passwords. Turn on 2-Step Verification and create a 16-character App Password.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Why did I see &ldquo;ENOTFOUND yourname@gmail.com&rdquo;?</p>
                    <p className="text-muted-foreground">
                      Never type your email in SMTP Host — for Gmail the host is always <code className="rounded bg-muted px-1 font-mono text-[11px]">smtp.gmail.com</code> (auto-filled for you now).
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Which wins: this page or .env?</p>
                    <p className="text-muted-foreground">
                      Settings saved on this page always win. Click <strong className="font-semibold text-foreground">Clear</strong> if you want to fall back to <code className="rounded bg-muted px-1 font-mono text-[11px]">.env</code>.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="border-t border-border/60 px-5 py-2.5 text-[11px] text-muted-foreground">
                  Quick answers for Gmail 535 errors, host setup &amp; .env priority.
                </p>
              )}
            </div>
          </aside>
        ) : null}
      </div>
      ) : null}

      {/* SMS Gateway & OTP Provider Card */}
      {focus !== "email" ? (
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
      ) : null}

      {focus !== "email" && initialAutoSms && initialTemplates ? (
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
