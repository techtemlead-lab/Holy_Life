"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AUTO_SMS_TRIGGERS,
  type AutoSmsSettings,
  type AutoSmsTriggerKey,
} from "@/lib/messaging/auto-sms-catalog";
import { cn } from "@/lib/utils";

function Switch({
  checked,
  label,
  disabled,
  onChange,
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-emerald-700" : "bg-slate-300 dark:bg-slate-700",
      )}
      disabled={disabled}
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
  );
}

const CATEGORY_STYLES: Record<string, string> = {
  Auth: "border-sky-200 bg-sky-50 text-sky-900",
  Healthcare: "border-emerald-200 bg-emerald-50 text-emerald-900",
  Finance: "border-amber-200 bg-amber-50 text-amber-900",
  Commerce: "border-violet-200 bg-violet-50 text-violet-900",
  Learning: "border-indigo-200 bg-indigo-50 text-indigo-900",
};

export function AutoSmsPanel({
  initialSettings,
  smsConnected,
  smsProviderLabel,
  canManage,
  isSuperAdmin,
  activeTemplateCodes,
}: {
  initialSettings: AutoSmsSettings;
  smsConnected: boolean;
  smsProviderLabel: string;
  canManage: boolean;
  isSuperAdmin: boolean;
  activeTemplateCodes: string[];
}) {
  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [allowUnverifiedServicePhone, setAllowUnverifiedServicePhone] = useState(
    initialSettings.allowUnverifiedServicePhone,
  );
  const [appointmentReminderHours, setAppointmentReminderHours] = useState(
    String(initialSettings.appointmentReminderHours),
  );
  const [followUpReminderDays, setFollowUpReminderDays] = useState(
    String(initialSettings.followUpReminderDays),
  );
  const [triggers, setTriggers] = useState<Record<AutoSmsTriggerKey, boolean>>(
    initialSettings.triggers,
  );
  const [testPhone, setTestPhone] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const activeCount = AUTO_SMS_TRIGGERS.filter((t) => triggers[t.key]).length;
  const activeTemplatesSet = new Set(activeTemplateCodes);

  function toggleTrigger(key: AutoSmsTriggerKey, next: boolean) {
    setTriggers((prev) => ({ ...prev, [key]: next }));
  }

  async function postAction(action: string, payload: Record<string, unknown> = {}) {
    setBusy(action);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/messages/auto-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        settings?: AutoSmsSettings;
      };
      if (data.settings) {
        setEnabled(data.settings.enabled);
        setAllowUnverifiedServicePhone(data.settings.allowUnverifiedServicePhone);
        setAppointmentReminderHours(String(data.settings.appointmentReminderHours));
        setFollowUpReminderDays(String(data.settings.followUpReminderDays));
        setTriggers(data.settings.triggers);
      }
      if (!res.ok || !data.ok) {
        setFeedback({ ok: false, text: data.error || data.message || "Operation failed." });
      } else {
        setFeedback({ ok: true, text: data.message || "Completed successfully." });
      }
    } catch {
      setFeedback({ ok: false, text: "Network error. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="overflow-hidden border-violet-200/80 bg-card shadow-xs" id="auto-sms">
      <CardHeader className="border-b border-border/60 bg-gradient-to-r from-violet-50/70 via-background to-emerald-50/50 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white shadow-xs">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base font-bold text-foreground">
                  Automatic SMS Flow & Rules
                </CardTitle>
                <Badge variant={enabled && smsConnected ? "success" : smsConnected ? "secondary" : "warning"}>
                  {enabled && smsConnected
                    ? `Live · ${activeCount}/${AUTO_SMS_TRIGGERS.length} ON`
                    : !smsConnected
                      ? "Provider Setup Needed"
                      : "Paused"}
                </Badge>
              </div>
              <CardDescription className="mt-0.5 text-xs">
                কখন এবং কোন কারণে ইউজার বা রোগীর ফোনে অটোমেটিক SMS যাবে—পুরো ফ্লো ও কন্ট্রোল এখানে সাজানো আছে।
              </CardDescription>
            </div>
          </div>

          {!smsConnected && isSuperAdmin ? (
            <Link
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 !text-xs !font-semibold !text-white transition hover:opacity-95"
              href="/super-admin/sms-gateway"
              style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Connect SMS Gateway</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
              <Smartphone className="h-3.5 w-3.5 text-violet-700" />
              <span>{smsProviderLabel}</span>
            </span>
          )}
        </div>

        {/* Visual 4-Step Flow Diagram */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "1",
              title: "Event happens",
              desc: "অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন, পেমেন্ট, অর্ডার বা এনরোলমেন্ট হলে",
              icon: Sparkles,
            },
            {
              step: "2",
              title: "Rule & phone check",
              desc: "ট্রিগার ON আছে কি না ও মোবাইল নম্বর সঠিক আছে কি না যাচাই করে",
              icon: ShieldCheck,
            },
            {
              step: "3",
              title: "Template / default SMS",
              desc: "কাস্টম SMS_* টেমপ্লেট থাকলে সেটি, না হলে সেফ ডিফল্ট লেখা নেয়",
              icon: Smartphone,
            },
            {
              step: "4",
              title: "Auto send & log",
              desc: "তাত্ক্ষণিক (Instant) বা রিমাইন্ডার শিডিউলে পাঠায়, ফেইল হলে Retry হয়",
              icon: Send,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                className="relative flex items-start gap-2.5 rounded-xl border border-border/70 bg-background/90 p-3"
                key={item.step}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-[11px] font-bold text-white">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-xs font-semibold text-foreground">
                    <Icon className="h-3 w-3 text-emerald-700" />
                    <span>{item.title}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{item.desc}</p>
                </div>
                {idx < 3 ? (
                  <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50 lg:block" />
                ) : null}
              </div>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-5">
        {feedback ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
              feedback.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900",
            )}
            role={feedback.ok ? "status" : "alert"}
          >
            {feedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {/* Master Controls */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Master Auto-SMS switch</p>
              <p className="text-xs text-muted-foreground">
                চালু থাকলে SMS প্রোভাইডার কানেক্ট থাকলেই নিচের সব ON ইভেন্টে অটো SMS যাবে।
              </p>
            </div>
            <Switch
              checked={enabled}
              disabled={!canManage}
              label="Master Auto-SMS switch"
              onChange={setEnabled}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Send to unverified profile phones (transactional)
              </p>
              <p className="text-xs text-muted-foreground">
                Auto-register মোডে ফোন ভেরিফাই করা না থাকলেও বুকিং/পেমেন্ট/অর্ডার SMS পাঠানো যাবে।
              </p>
            </div>
            <Switch
              checked={allowUnverifiedServicePhone}
              disabled={!canManage}
              label="Allow unverified profile phones for transactional SMS"
              onChange={setAllowUnverifiedServicePhone}
            />
          </div>
        </div>

        {/* Reminder Timing + Save + Quick Operations */}
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border/80 bg-muted/15 p-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Appointment reminder (hours before)</span>
              <input
                className="h-9 w-28 rounded-lg border border-border bg-background px-3 text-sm tabular-nums"
                disabled={!canManage}
                max={168}
                min={1}
                onChange={(e) => setAppointmentReminderHours(e.target.value)}
                type="number"
                value={appointmentReminderHours}
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Follow-up reminder (days before)</span>
              <input
                className="h-9 w-28 rounded-lg border border-border bg-background px-3 text-sm tabular-nums"
                disabled={!canManage}
                max={30}
                min={0}
                onChange={(e) => setFollowUpReminderDays(e.target.value)}
                type="number"
                value={followUpReminderDays}
              />
            </label>
            {canManage ? (
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs !font-semibold !text-white shadow-xs transition hover:opacity-95 disabled:opacity-60"
                disabled={busy !== null}
                onClick={() =>
                  void postAction("save_rules", {
                    enabled,
                    allowUnverifiedServicePhone,
                    appointmentReminderHours: Number.parseInt(appointmentReminderHours, 10) || 24,
                    followUpReminderDays: Number.parseInt(followUpReminderDays, 10) || 1,
                    triggers,
                  })
                }
                style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
                type="button"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{busy === "save_rules" ? "Saving..." : "Save Auto-SMS Rules"}</span>
              </button>
            ) : null}
          </div>

          {canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="h-9 w-44 rounded-lg border border-border bg-background px-3 text-xs"
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Test phone: 017…"
                type="tel"
                value={testPhone}
              />
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 !text-xs !font-semibold text-foreground transition hover:bg-muted disabled:opacity-60"
                disabled={busy !== null}
                onClick={() => void postAction("send_test_sms", { testPhone })}
                type="button"
              >
                <Send className="h-3.5 w-3.5 text-emerald-700" />
                <span>{busy === "send_test_sms" ? "Sending..." : "Send Test SMS"}</span>
              </button>
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 !text-xs !font-semibold !text-violet-900 transition hover:bg-violet-100 disabled:opacity-60"
                disabled={busy !== null}
                onClick={() => void postAction("run_dispatch")}
                type="button"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{busy === "run_dispatch" ? "Running..." : "Run Reminders & Queue"}</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* 10 Trigger Rules Grid */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {AUTO_SMS_TRIGGERS.map((trigger) => {
            const isOn = triggers[trigger.key];
            const hasCustomTemplate = trigger.templateCode
              ? activeTemplatesSet.has(trigger.templateCode)
              : false;

            return (
              <div
                className={cn(
                  "flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition",
                  enabled && isOn
                    ? "border-border/90 bg-background"
                    : "border-border/60 bg-muted/20 opacity-80",
                )}
                key={trigger.key}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          CATEGORY_STYLES[trigger.category] ?? "border-border bg-muted text-foreground",
                        )}
                      >
                        {trigger.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {trigger.timing === "Scheduled" ? (
                          <Clock className="h-2.5 w-2.5" />
                        ) : (
                          <Zap className="h-2.5 w-2.5 text-emerald-700" />
                        )}
                        {trigger.timing}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground">{trigger.titleEn}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{trigger.reasonBn}</p>
                  </div>

                  <Switch
                    checked={isOn}
                    disabled={!canManage || (trigger.key !== "OTP_VERIFICATION" && !enabled)}
                    label={trigger.titleEn}
                    onChange={(next) => toggleTrigger(trigger.key, next)}
                  />
                </div>

                <div className="space-y-1.5 border-t border-border/50 pt-2">
                  <p className="rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px] italic text-muted-foreground">
                    “{trigger.sampleSms}”
                  </p>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    {trigger.templateCode ? (
                      <>
                        <span className="text-muted-foreground">
                          Template: <code className="rounded bg-muted px-1">{trigger.templateCode}</code>{" "}
                          <strong className={hasCustomTemplate ? "text-emerald-800" : "text-muted-foreground"}>
                            ({hasCustomTemplate ? "Custom Active" : "Default"})
                          </strong>
                        </span>
                        {canManage ? (
                          <Link
                            className="shrink-0 font-semibold text-emerald-800 hover:underline"
                            href={`/admin/messages?view=add&presetCode=${encodeURIComponent(trigger.templateCode)}&presetChannel=SMS&presetName=${encodeURIComponent(trigger.titleEn)}#template-creator`}
                          >
                            {hasCustomTemplate ? "Edit →" : "Customize →"}
                          </Link>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        {trigger.lockedByProvider
                          ? "Managed automatically when SMS OTP Provider is ON."
                          : "Uses smart built-in transactional wording automatically."}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
