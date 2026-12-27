"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Play,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  AUTO_SMS_TRIGGERS,
  type AutoSmsSettings,
  type AutoSmsTriggerKey,
} from "@/lib/messaging/auto-sms-catalog";
import { estimateSmsSegments } from "@/lib/messaging/sms";
import type { SuperAdminSmsTemplateItem } from "@/lib/messaging/sms-templates";
import { renderSmsTemplateSafe } from "@/lib/messaging/template";
import type { PublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import { cn } from "@/lib/utils";

const CATEGORY_OPTIONS = ["All", "Auth", "Healthcare", "Finance", "Commerce", "Learning"] as const;

const CATEGORY_STYLES: Record<string, string> = {
  Auth: "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-200",
  Healthcare: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200",
  Finance: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200",
  Commerce: "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-200",
  Learning: "border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-200",
};

const ESSENTIAL_TRIGGERS: readonly AutoSmsTriggerKey[] = [
  "OTP_VERIFICATION",
  "APPOINTMENT_CONFIRMED",
  "PRESCRIPTION_READY",
  "PAYMENT_CONFIRMATION",
  "ORDER_PLACED",
];

function previewVariablesFor(template: SuperAdminSmsTemplateItem): Record<string, string> {
  if (template.triggerKey === "OTP_VERIFICATION") {
    return {
      brand: "Holy Life",
      purpose: "verification",
      code: "482910",
      ttl: "10",
    };
  }
  return {
    name: "Rahim Uddin",
    title: template.name,
    message: template.sampleSms,
    link: "https://holylife.bd/dashboard",
    appUrl: "https://holylife.bd",
    referenceId: "HL-20261227-1024",
  };
}

function ToggleSwitch({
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
        checked ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700",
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

export function SmsAutomationAndTemplatesSection({
  initialAutoSms,
  initialTemplates,
  smsConnected,
  onProviderSettingsUpdate,
}: {
  initialAutoSms: AutoSmsSettings;
  initialTemplates: SuperAdminSmsTemplateItem[];
  smsConnected: boolean;
  onProviderSettingsUpdate?: (next: PublicMessagingProviderSettings) => void;
}) {
  const [subTab, setSubTab] = useState<"controls" | "templates">("controls");
  const [categoryFilter, setCategoryFilter] = useState<(typeof CATEGORY_OPTIONS)[number]>("All");
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Per-message trigger rules state
  const [enabled, setEnabled] = useState(initialAutoSms.enabled);
  const [allowUnverifiedServicePhone, setAllowUnverifiedServicePhone] = useState(
    initialAutoSms.allowUnverifiedServicePhone,
  );
  const [appointmentReminderHours, setAppointmentReminderHours] = useState(
    String(initialAutoSms.appointmentReminderHours),
  );
  const [followUpReminderDays, setFollowUpReminderDays] = useState(
    String(initialAutoSms.followUpReminderDays),
  );
  const [triggers, setTriggers] = useState<Record<AutoSmsTriggerKey, boolean>>(
    initialAutoSms.triggers,
  );

  // Template editor state
  const [templates, setTemplates] = useState<SuperAdminSmsTemplateItem[]>(initialTemplates);
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialTemplates.map((item) => [item.code, item.body])),
  );

  const activeTriggerCount = AUTO_SMS_TRIGGERS.filter((t) => triggers[t.key]).length;
  const customizedCount = templates.filter((t) => t.isCustomized).length;
  const filteredTemplates =
    categoryFilter === "All"
      ? templates
      : templates.filter((t) => t.category === categoryFilter);

  function setTriggerPreset(mode: "all" | "essential" | "off_auto") {
    if (mode === "all") {
      setEnabled(true);
      setTriggers(
        Object.fromEntries(AUTO_SMS_TRIGGERS.map((t) => [t.key, true])) as Record<
          AutoSmsTriggerKey,
          boolean
        >,
      );
      return;
    }
    if (mode === "essential") {
      setEnabled(true);
      const essentialSet = new Set(ESSENTIAL_TRIGGERS);
      setTriggers(
        Object.fromEntries(
          AUTO_SMS_TRIGGERS.map((t) => [t.key, essentialSet.has(t.key)]),
        ) as Record<AutoSmsTriggerKey, boolean>,
      );
      return;
    }
    setEnabled(false);
  }

  function syncTemplatesFromServer(nextList: SuperAdminSmsTemplateItem[]) {
    setTemplates(nextList);
    setDrafts(Object.fromEntries(nextList.map((item) => [item.code, item.body])));
  }

  async function callApi(
    action: string,
    payload: Record<string, unknown> = {},
    busyKey: string = action,
  ) {
    setBusy(busyKey);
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
        autoSmsSettings?: AutoSmsSettings;
        smsTemplates?: SuperAdminSmsTemplateItem[];
      };

      if (data.settings && onProviderSettingsUpdate) {
        onProviderSettingsUpdate(data.settings);
      }
      if (data.autoSmsSettings) {
        setEnabled(data.autoSmsSettings.enabled);
        setAllowUnverifiedServicePhone(data.autoSmsSettings.allowUnverifiedServicePhone);
        setAppointmentReminderHours(String(data.autoSmsSettings.appointmentReminderHours));
        setFollowUpReminderDays(String(data.autoSmsSettings.followUpReminderDays));
        setTriggers(data.autoSmsSettings.triggers);
      }
      if (data.smsTemplates) {
        syncTemplatesFromServer(data.smsTemplates);
      }

      if (!res.ok || !data.ok) {
        setFeedback({ ok: false, text: data.error || data.message || "Operation failed." });
      } else {
        setFeedback({ ok: true, text: data.message || "Saved successfully." });
      }
    } catch {
      setFeedback({ ok: false, text: "Network error while updating SMS settings." });
    } finally {
      setBusy(null);
    }
  }

  function insertVariable(code: string, variable: string) {
    const token = `{{${variable}}}`;
    setDrafts((prev) => {
      const current = prev[code] ?? "";
      const spacer = current.length > 0 && !current.endsWith(" ") && !current.endsWith("\n") ? " " : "";
      return { ...prev, [code]: `${current}${spacer}${token}` };
    });
  }

  return (
    <div className="space-y-4">
      {/* Sub-navigation between Controls & Template Editor */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 shadow-2xs">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="SMS automation and templates">
          <button
            aria-selected={subTab === "controls"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm",
              subTab === "controls"
                ? "bg-emerald-700 text-white shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={() => setSubTab("controls")}
            role="tab"
            type="button"
          >
            <SlidersHorizontal className="size-4" />
            <span>Message Controls (ON/OFF)</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                subTab === "controls"
                  ? "bg-white/20 text-white"
                  : "bg-muted text-foreground",
              )}
            >
              {activeTriggerCount}/{AUTO_SMS_TRIGGERS.length}
            </span>
          </button>

          <button
            aria-selected={subTab === "templates"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm",
              subTab === "templates"
                ? "bg-emerald-700 text-white shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={() => setSubTab("templates")}
            role="tab"
            type="button"
          >
            <FileText className="size-4" />
            <span>SMS Templates (Edit Messages)</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                subTab === "templates"
                  ? "bg-white/20 text-white"
                  : "bg-muted text-foreground",
              )}
            >
              {customizedCount} custom
            </span>
          </button>
        </div>

        <Badge variant={enabled && smsConnected ? "success" : smsConnected ? "secondary" : "warning"}>
          {enabled && smsConnected
            ? `Auto-SMS Live · ${activeTriggerCount}/10 ON`
            : !smsConnected
              ? "Gateway Not Connected"
              : "Auto-SMS Paused"}
        </Badge>
      </div>

      {feedback ? (
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium",
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-200",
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

      {/* SUB-TAB 1: Per-Message ON/OFF Controls */}
      {subTab === "controls" ? (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Which SMS messages should be sent? (কোন মেসেজ পাঠাবেন বা বন্ধ করবেন)
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Toggle individual automated messages ON/OFF to control SMS cost and user notifications.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted"
                onClick={() => setTriggerPreset("all")}
                type="button"
              >
                Enable All
              </button>
              <button
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                onClick={() => setTriggerPreset("essential")}
                type="button"
              >
                Essential Only
              </button>
              <button
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                onClick={() => setTriggerPreset("off_auto")}
                type="button"
              >
                Pause Auto-SMS
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Master automated SMS</p>
                <p className="text-xs text-muted-foreground">
                  Controls transactional appointment, prescription, order, payment, and course SMS.
                </p>
              </div>
              <ToggleSwitch
                checked={enabled}
                label="Master automated SMS"
                onChange={setEnabled}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Send to unverified profile phones</p>
                <p className="text-xs text-muted-foreground">
                  Allow transactional booking/order/payment SMS even before phone OTP verification.
                </p>
              </div>
              <ToggleSwitch
                checked={allowUnverifiedServicePhone}
                label="Send to unverified profile phones"
                onChange={setAllowUnverifiedServicePhone}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-muted/15 p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span className="text-muted-foreground">Appointment reminder (hours before)</span>
                <input
                  className="h-9 w-28 rounded-lg border border-input bg-background px-3 text-sm tabular-nums"
                  max={168}
                  min={1}
                  onChange={(e) => setAppointmentReminderHours(e.target.value)}
                  type="number"
                  value={appointmentReminderHours}
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-foreground">
                <span className="text-muted-foreground">Follow-up reminder (days before)</span>
                <input
                  className="h-9 w-28 rounded-lg border border-input bg-background px-3 text-sm tabular-nums"
                  max={30}
                  min={0}
                  onChange={(e) => setFollowUpReminderDays(e.target.value)}
                  type="number"
                  value={followUpReminderDays}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                className="ui-button ui-button-secondary inline-flex items-center gap-1.5"
                disabled={busy !== null}
                onClick={() => void callApi("run_sms_dispatch")}
                type="button"
              >
                <Play className="size-3.5" />
                {busy === "run_sms_dispatch" ? "Running..." : "Run Reminders & Queue"}
              </button>
              <button
                className="ui-button ui-button-primary inline-flex items-center gap-1.5"
                disabled={busy !== null}
                onClick={() =>
                  void callApi("save_sms_rules", {
                    enabled,
                    allowUnverifiedServicePhone,
                    appointmentReminderHours: Number.parseInt(appointmentReminderHours, 10) || 24,
                    followUpReminderDays: Number.parseInt(followUpReminderDays, 10) || 1,
                    triggers,
                  })
                }
                type="button"
              >
                <Save className="size-3.5" />
                {busy === "save_sms_rules" ? "Saving..." : "Save Delivery Rules"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {AUTO_SMS_TRIGGERS.map((trigger) => {
              const isOtp = trigger.key === "OTP_VERIFICATION";
              const isOn = triggers[trigger.key];
              const isEffectiveOn = isOtp ? isOn : enabled && isOn;
              const tpl = templates.find((item) => item.triggerKey === trigger.key);

              return (
                <div
                  className={cn(
                    "flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition",
                    isEffectiveOn
                      ? "border-border bg-background"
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
                            <Clock className="size-2.5" />
                          ) : (
                            <Zap className="size-2.5 text-emerald-600" />
                          )}
                          {trigger.timing}
                        </span>
                        {tpl?.isCustomized ? (
                          <Badge variant="success">Custom Text</Badge>
                        ) : null}
                      </div>
                      <p className="text-sm font-semibold text-foreground">{trigger.titleEn}</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{trigger.reasonBn}</p>
                    </div>
                    <ToggleSwitch
                      checked={isOn}
                      disabled={!isOtp && !enabled}
                      label={trigger.titleEn}
                      onChange={(next) =>
                        setTriggers((prev) => ({ ...prev, [trigger.key]: next }))
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                    <span>
                      Code: <code className="rounded bg-muted px-1">{trigger.templateCode}</code>
                    </span>
                    <button
                      className="cursor-pointer font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                      onClick={() => {
                        setCategoryFilter("All");
                        setSubTab("templates");
                      }}
                      type="button"
                    >
                      Edit message →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* SUB-TAB 2: SMS Template Editor */}
      {subTab === "templates" ? (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                SMS Template Messages (মেসেজের লেখা পরিবর্তন করুন)
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Click any variable chip to insert dynamic details. GSM-7 holds 160 chars per SMS; Unicode/Bangla holds 70 chars per SMS.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map((cat) => (
                <button
                  className={cn(
                    "cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition",
                    categoryFilter === cat
                      ? "border-emerald-700 bg-emerald-700 text-white"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  type="button"
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredTemplates.map((template) => {
              const draft = drafts[template.code] ?? template.body;
              const stats = estimateSmsSegments(draft);
              const previewText = renderSmsTemplateSafe(
                draft,
                previewVariablesFor(template),
                template.defaultBody,
              );
              const isDirty = draft.trim() !== template.body.trim();
              const isOn =
                template.triggerKey === "OTP_VERIFICATION"
                  ? triggers[template.triggerKey]
                  : enabled && triggers[template.triggerKey];
              const isSavingThis = busy === `save_tpl_${template.code}`;
              const isResettingThis = busy === `reset_tpl_${template.code}`;

              return (
                <div
                  className="space-y-3 rounded-xl border border-border bg-background p-4"
                  key={template.code}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            CATEGORY_STYLES[template.category] ?? "border-border bg-muted text-foreground",
                          )}
                        >
                          {template.category}
                        </span>
                        <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-foreground">
                          {template.code}
                        </code>
                        <Badge variant={template.isCustomized ? "success" : "secondary"}>
                          {template.isCustomized ? "Custom" : "Default"}
                        </Badge>
                        <Badge variant={isOn ? "info" : "warning"}>
                          {isOn ? "ON" : "OFF"}
                        </Badge>
                      </div>
                      <h4 className="text-sm font-bold text-foreground">{template.name}</h4>
                      <p className="text-xs text-muted-foreground">{template.reasonBn}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                      <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 font-medium text-foreground">
                        {stats.length} chars · {stats.encoding}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-semibold",
                          stats.segments > 2
                            ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                            : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
                        )}
                      >
                        {stats.segments} SMS {stats.segments === 1 ? "part" : "parts"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Insert variable:
                      </span>
                      {template.variables.map((variable) => (
                        <button
                          className="cursor-pointer rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-foreground hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          key={variable}
                          onClick={() => insertVariable(template.code, variable)}
                          type="button"
                        >
                          {`{{${variable}}}`}
                        </button>
                      ))}
                    </div>

                    <textarea
                      className="w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      maxLength={1000}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [template.code]: e.target.value,
                        }))
                      }
                      rows={3}
                      value={draft}
                    />
                    {template.triggerKey === "OTP_VERIFICATION" && !draft.includes("{{code}}") ? (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        Note: Keep <code>{"{{code}}"}</code> in the message. If omitted, the 6-digit OTP code is automatically appended at delivery.
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-dashed border-border bg-muted/25 px-3 py-2">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Sparkles className="size-3 text-emerald-600" />
                      Live preview
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-foreground">
                      {previewText}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MessageSquare className="size-3" />
                      {template.updatedAt
                        ? `Last edited ${new Date(template.updatedAt).toLocaleDateString("en-GB")}`
                        : "Using built-in default message"}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {template.isCustomized ? (
                        <button
                          className="ui-button ui-button-quiet inline-flex items-center gap-1.5 text-muted-foreground"
                          disabled={busy !== null}
                          onClick={() =>
                            void callApi(
                              "reset_sms_template",
                              { code: template.code },
                              `reset_tpl_${template.code}`,
                            )
                          }
                          type="button"
                        >
                          <RotateCcw className="size-3.5" />
                          {isResettingThis ? "Resetting..." : "Reset Default"}
                        </button>
                      ) : null}
                      <button
                        className="ui-button ui-button-primary inline-flex items-center gap-1.5"
                        disabled={busy !== null || (!isDirty && template.isCustomized)}
                        onClick={() =>
                          void callApi(
                            "save_sms_template",
                            {
                              code: template.code,
                              body: draft,
                            },
                            `save_tpl_${template.code}`,
                          )
                        }
                        type="button"
                      >
                        <Save className="size-3.5" />
                        {isSavingThis ? "Saving..." : "Save Message"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
