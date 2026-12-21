"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  Globe,
  Lock,
  Radio,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import {
  PAYMENT_GATEWAYS_CATALOG,
  extractApiErrorMessage,
  type PaymentGatewaySpec,
  type SaveGatewayPayload,
  type UnifiedGatewayRecord,
} from "@/lib/payments/gateway/catalog";

interface PaymentGatewaysManagerProps {
  scope: "platform" | "doctor";
  scopeLabel?: string;
  doctorSlug?: string;
  canWrite?: boolean;
  items: UnifiedGatewayRecord[];
  isLoading: boolean;
  isSaving?: boolean;
  onRefresh: () => void;
  onSave: (payload: SaveGatewayPayload) => Promise<unknown>;
  onToggleActive: (item: UnifiedGatewayRecord, nextActive: boolean) => Promise<unknown>;
  onDelete: (item: UnifiedGatewayRecord) => Promise<unknown>;
  onTest: (item: UnifiedGatewayRecord) => Promise<{
    ok?: boolean;
    message?: string;
    missing_fields?: string[];
  }>;
}

const GROUP_TABS: Array<{
  id: "all" | "bd_aggregator" | "mfs" | "international" | "configured";
  label: string;
}> = [
  { id: "all", label: "All Gateways" },
  { id: "bd_aggregator", label: "BD Gateways" },
  { id: "mfs", label: "Mobile Banking (MFS)" },
  { id: "international", label: "International" },
  { id: "configured", label: "Configured" },
];

type ToastItem = {
  id: number;
  kind: "success" | "warning" | "error";
  text: string;
};

export default function PaymentGatewaysManager({
  scope,
  scopeLabel,
  doctorSlug,
  canWrite = true,
  items,
  isLoading,
  isSaving = false,
  onRefresh,
  onSave,
  onToggleActive,
  onDelete,
  onTest,
}: PaymentGatewaysManagerProps) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<
    "all" | "bd_aggregator" | "mfs" | "international" | "configured"
  >("all");
  const [selectedSpec, setSelectedSpec] = useState<PaymentGatewaySpec | null>(null);

  const [mode, setMode] = useState<"sandbox" | "live">("sandbox");
  const [isActive, setIsActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [notes, setNotes] = useState("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<{
    ok: boolean;
    message: string;
    missing_fields?: string[];
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeqRef = useRef(0);

  const pushToast = (kind: ToastItem["kind"], text: string) => {
    toastSeqRef.current += 1;
    const id = toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  };

  const recordByProvider = useMemo(() => {
    const map = new Map<string, UnifiedGatewayRecord>();
    items.forEach((item) => {
      const key = (item.provider || "").trim().toLowerCase();
      if (key) map.set(key, item);
    });
    return map;
  }, [items]);

  const stats = useMemo(() => {
    const configured = items.filter(
      (i) => i.is_configured || (i.configured_fields?.length || 0) > 0,
    ).length;
    const activeLive = items.filter((i) => i.is_active && i.mode === "live").length;
    const activeSandbox = items.filter((i) => i.is_active && i.mode === "sandbox").length;
    return { configured, activeLive, activeSandbox };
  }, [items]);

  const filteredSpecs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PAYMENT_GATEWAYS_CATALOG.filter((spec) => {
      const saved = recordByProvider.get(spec.provider);
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "configured"
            ? Boolean(saved)
            : spec.group === activeTab;
      if (!matchesTab) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.provider.toLowerCase().includes(q) ||
        spec.tagline.toLowerCase().includes(q) ||
        spec.description.toLowerCase().includes(q)
      );
    });
  }, [search, activeTab, recordByProvider]);

  const browserOrigin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const buildWebhookUrl = (provider: string, existing?: UnifiedGatewayRecord) => {
    if (existing?.webhook_url) return existing.webhook_url;
    if (provider === "sslcommerz") return `${browserOrigin}/api/payments/gateway/sslcommerz/ipn`;
    if (provider === "bkash") return `${browserOrigin}/api/payments/gateway/bkash/ipn`;
    return `${browserOrigin}/api/payments/gateway/webhooks/${provider}`;
  };

  const buildIpnUrl = (provider: string, existing?: UnifiedGatewayRecord) => {
    if (existing?.ipn_url) return existing.ipn_url;
    if (provider === "sslcommerz") return `${browserOrigin}/api/payments/gateway/sslcommerz/success`;
    if (provider === "bkash") return `${browserOrigin}/api/payments/gateway/bkash/callback`;
    return `${browserOrigin}/api/payments/gateway/ipn/${provider}`;
  };

  const handleOpenModal = (spec: PaymentGatewaySpec) => {
    const existing = recordByProvider.get(spec.provider);
    setSelectedSpec(spec);
    setMode(existing?.mode === "live" ? "live" : "sandbox");
    setIsActive(existing ? Boolean(existing.is_active) : true);
    setIsDefault(Boolean(existing?.is_default));
    setNotes(existing?.notes || "");
    setShowSecrets({});
    setTestFeedback(null);

    const initialForm: Record<string, string> = {};
    spec.fields.forEach((f) => {
      if (!f.isSecret && existing?.public_credentials?.[f.key]) {
        initialForm[f.key] = existing.public_credentials[f.key];
      } else {
        initialForm[f.key] = "";
      }
    });
    setFormValues(initialForm);
  };

  const handleCopy = (key: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      pushToast("success", "Copied URL to clipboard");
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpec || !canWrite) return;

    const existing = recordByProvider.get(selectedSpec.provider);
    const configuredSet = new Set(existing?.configured_fields || []);

    const missingRequired = selectedSpec.fields.filter((f) => {
      if (!f.required) return false;
      const entered = (formValues[f.key] || "").trim();
      if (entered) return false;
      if (f.isSecret && configuredSet.has(f.key)) return false;
      return true;
    });

    if (missingRequired.length > 0) {
      pushToast(
        "error",
        `Please fill required fields: ${missingRequired.map((f) => f.label).join(", ")}`,
      );
      return;
    }

    const credentialsPayload: Record<string, string> = {};
    selectedSpec.fields.forEach((f) => {
      const val = (formValues[f.key] || "").trim();
      if (f.isSecret) {
        if (val) credentialsPayload[f.key] = val;
      } else {
        credentialsPayload[f.key] = val;
      }
    });

    try {
      await onSave({
        existingId: existing?.id,
        provider: selectedSpec.provider,
        display_name: selectedSpec.name,
        mode,
        is_active: isActive,
        is_default: isDefault,
        supported_currencies: selectedSpec.currencies,
        notes,
        credentials: credentialsPayload,
      });
      pushToast("success", `${selectedSpec.name} (${mode.toUpperCase()}) credentials saved.`);
      setSelectedSpec(null);
      onRefresh();
    } catch (err) {
      pushToast("error", extractApiErrorMessage(err, `Failed to save ${selectedSpec.name}.`));
    }
  };

  const handleTestGateway = async (item: UnifiedGatewayRecord, fromModal = false) => {
    setTestingId(item.id);
    if (fromModal) setTestFeedback(null);
    try {
      const res = await onTest(item);
      const ok = Boolean(res?.ok);
      const message = res?.message || (ok ? "Credentials validated!" : "Validation failed.");
      if (fromModal) {
        setTestFeedback({
          ok,
          message,
          missing_fields: res?.missing_fields || [],
        });
      }
      pushToast(ok ? "success" : "warning", message);
      onRefresh();
    } catch (err) {
      const msg = extractApiErrorMessage(err, "Connection test failed.");
      if (fromModal) setTestFeedback({ ok: false, message: msg });
      pushToast("error", msg);
    } finally {
      setTestingId(null);
    }
  };

  const handleQuickToggle = async (item: UnifiedGatewayRecord) => {
    if (!canWrite) return;
    setTogglingId(item.id);
    try {
      await onToggleActive(item, !item.is_active);
      pushToast(
        "success",
        `${item.display_name || item.provider.toUpperCase()} is now ${!item.is_active ? "Active" : "Disabled"}.`,
      );
      onRefresh();
    } catch (err) {
      pushToast("error", extractApiErrorMessage(err, "Failed to update gateway status."));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteGateway = async (item: UnifiedGatewayRecord) => {
    if (!canWrite) return;
    try {
      await onDelete(item);
      pushToast("success", `${item.display_name || item.provider.toUpperCase()} credentials removed.`);
      setSelectedSpec(null);
      onRefresh();
    } catch (err) {
      pushToast("error", extractApiErrorMessage(err, "Failed to remove gateway."));
    }
  };

  const activeExisting = selectedSpec ? recordByProvider.get(selectedSpec.provider) : undefined;
  const activeConfiguredSet = new Set(activeExisting?.configured_fields || []);

  return (
    <div className="pgw-manager space-y-5">
      {/* Toast Stack */}
      {toasts.length > 0 ? (
        <div
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 flex max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg backdrop-blur-sm ${
                toast.kind === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/90 dark:text-emerald-200"
                  : toast.kind === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/90 dark:text-amber-200"
                    : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/90 dark:text-rose-200"
              }`}
            >
              {toast.kind === "success" ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertTriangle className="size-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-300">
            <CreditCard className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                {scope === "platform"
                  ? "Platform Payment Gateways"
                  : "Doctor Consultation Payment Gateways"}
              </h1>
              <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-muted-foreground">
                {scope === "platform"
                  ? scopeLabel || "Shop, Courses & Clinic Billing"
                  : `Doctor: ${scopeLabel || doctorSlug || "active"}`}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {scope === "platform"
                ? "Configure SSLCommerz, bKash, Nagad, aamarPay, ShurjoPay, EPS, UddoktaPay & Stripe API keys + webhooks. Active gateways automatically appear in shop checkout, doctor payments, and course payments."
                : "Configure your own SSLCommerz, bKash, Nagad, or Stripe credentials for your appointments. Patients paying your consultation fee automatically use your active gateways (or fall back to clinic gateways)."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="pgw-btn pgw-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>Reload</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Configured Gateways
          </span>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-foreground">
              {stats.configured}
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              of {PAYMENT_GATEWAYS_CATALOG.length} supported
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Active Live Mode
          </span>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.activeLive}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Radio className="size-3" /> Production
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Active Sandbox Mode
          </span>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {stats.activeSandbox}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
              <FlaskConical className="size-3" /> Test Mode
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-teal-200/80 bg-teal-50/60 p-4 dark:border-teal-800/60 dark:bg-teal-950/30">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-300">
            <ShieldCheck className="size-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-foreground">Encrypted Secret Vault</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              AES-256-GCM encrypted server-side; secrets never return unmasked to browsers.
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-border bg-card p-3 shadow-xs lg:flex-row lg:items-center">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-secondary p-1">
          {GROUP_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pgw-tab ${activeTab === tab.id ? "pgw-tab-active" : ""}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SSLCommerz, bKash, Stripe..."
            className="w-full rounded-xl border border-border bg-secondary/40 py-1.5 pr-3 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Gateways Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredSpecs.map((spec) => {
          const saved = recordByProvider.get(spec.provider);
          const isConfigured = Boolean(saved?.is_configured);
          const isSaved = Boolean(saved);
          const isActiveNow = Boolean(saved?.is_active);
          const isLive = saved?.mode === "live";
          const isDefaultGw = Boolean(saved?.is_default);

          return (
            <div
              key={spec.provider}
              className={`flex flex-col justify-between rounded-2xl border bg-card p-5 shadow-xs transition-all ${
                isSaved && isActiveNow
                  ? "border-teal-600/35 ring-1 ring-teal-600/15"
                  : "border-border hover:border-border/80"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex size-11 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold ${spec.badgeStyle}`}
                    >
                      {spec.shortCode}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {spec.name}
                        </h3>
                        {isDefaultGw ? (
                          <span className="inline-flex items-center gap-0.5 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
                            <Star className="size-2.5 fill-amber-500 text-amber-500" />
                            Default
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">{spec.tagline}</p>
                    </div>
                  </div>

                  {isSaved && canWrite ? (
                    <label
                      className="relative inline-flex shrink-0 cursor-pointer items-center"
                      title={isActiveNow ? "Disable Gateway" : "Enable Gateway"}
                    >
                      <input
                        type="checkbox"
                        checked={isActiveNow}
                        disabled={togglingId === saved?.id}
                        onChange={() => saved && handleQuickToggle(saved)}
                        className="peer sr-only"
                      />
                      <div className="h-5 w-9 rounded-full bg-zinc-200 transition-colors after:absolute after:top-[2px] after:left-[2px] after:size-4 after:rounded-full after:border after:border-zinc-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-teal-600 peer-checked:after:translate-x-full peer-checked:after:border-white dark:bg-zinc-700 dark:after:border-zinc-600" />
                    </label>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {isSaved ? (
                    <>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          isActiveNow
                            ? isLive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300"
                            : "border-border bg-secondary text-muted-foreground"
                        }`}
                      >
                        {isActiveNow ? `Active · ${isLive ? "Live" : "Sandbox"}` : "Disabled"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isConfigured
                            ? "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                            : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        }`}
                      >
                        {isConfigured
                          ? `${saved?.configured_fields?.length || spec.fields.length} keys saved`
                          : "Incomplete keys"}
                      </span>
                    </>
                  ) : (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Not Configured
                    </span>
                  )}

                  {spec.currencies.map((cur) => (
                    <span
                      key={cur}
                      className="rounded border border-border bg-secondary/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground"
                    >
                      {cur}
                    </span>
                  ))}
                </div>

                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {spec.description}
                </p>

                {saved?.last_test_status ? (
                  <div
                    className={`mt-3 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] ${
                      saved.last_test_status === "passed"
                        ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                    }`}
                  >
                    {saved.last_test_status === "passed" ? (
                      <CheckCircle2 className="size-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="size-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {saved.last_test_message || `Last test: ${saved.last_test_status}`}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-4">
                <a
                  href={spec.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span>API Docs</span>
                  <ExternalLink className="size-3" />
                </a>

                <div className="flex items-center gap-1.5">
                  {isSaved ? (
                    <button
                      type="button"
                      disabled={testingId === saved?.id}
                      onClick={() => saved && handleTestGateway(saved, false)}
                      className="pgw-btn pgw-btn-secondary pgw-btn-sm"
                    >
                      <Zap
                        className={`size-3 text-amber-500 ${
                          testingId === saved?.id ? "animate-pulse" : ""
                        }`}
                      />
                      <span>{testingId === saved?.id ? "Testing..." : "Test"}</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => handleOpenModal(spec)}
                    className={`pgw-btn ${isSaved ? "pgw-btn-secondary" : "pgw-btn-primary"}`}
                  >
                    <Settings className="size-3.5" />
                    <span>{isSaved ? "Configure Keys" : "Configure API"}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Configuration Modal */}
      {selectedSpec ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div
            aria-modal="true"
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div
                  className={`flex size-10 items-center justify-center rounded-xl border text-xs font-extrabold ${selectedSpec.badgeStyle}`}
                >
                  {selectedSpec.shortCode}
                </div>
                <div>
                  <h3 className="text-base font-semibold text-foreground">{selectedSpec.name}</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {scope === "platform"
                      ? "Platform Checkout & Clinic Billing Credentials"
                      : `Doctor Consultation Credentials (${scopeLabel || doctorSlug || "active"})`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedSpec(null)}
                className="pgw-icon-btn"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    Environment Mode
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1">
                    <button
                      type="button"
                      onClick={() => setMode("sandbox")}
                      className={`pgw-mode-btn ${mode === "sandbox" ? "pgw-mode-sandbox" : ""}`}
                    >
                      Sandbox / Test
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("live")}
                      className={`pgw-mode-btn ${mode === "live" ? "pgw-mode-live" : ""}`}
                    >
                      Live Production
                    </button>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Gateway Enabled</span>
                    <label className="relative inline-flex cursor-pointer items-center">
                      <input
                        type="checkbox"
                        checked={isActive}
                        disabled={!canWrite}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="peer sr-only"
                      />
                      <div className="h-5 w-9 rounded-full bg-zinc-200 after:absolute after:top-[2px] after:left-[2px] after:size-4 after:rounded-full after:border after:border-zinc-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-teal-600 peer-checked:after:translate-x-full peer-checked:after:border-white dark:bg-zinc-700" />
                    </label>
                  </div>

                  <label className="mt-2 flex cursor-pointer items-center gap-2 border-t border-border pt-2 text-[11px] font-medium text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={isDefault}
                      disabled={!canWrite}
                      onChange={(e) => setIsDefault(e.target.checked)}
                      className="rounded border-border text-teal-600 focus:ring-teal-600"
                    />
                    <span>Set as Default Gateway</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-2 text-[11px]">
                <span className="flex shrink-0 items-center gap-1 font-medium text-muted-foreground">
                  <Globe className="size-3.5" /> API Endpoint:
                </span>
                <code className="truncate font-mono text-foreground">
                  {mode === "sandbox" ? selectedSpec.sandboxEndpoint : selectedSpec.liveEndpoint}
                </code>
              </div>

              <div className="space-y-3">
                {selectedSpec.fields.map((field) => {
                  const isSavedSecret = Boolean(
                    field.isSecret && activeConfiguredSet.has(field.key),
                  );
                  const maskedHint = activeExisting?.public_credentials?.[field.key] || "";
                  return (
                    <div key={field.key}>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="flex items-center gap-1 text-xs font-semibold text-foreground">
                          {field.isSecret ? <Lock className="size-3 text-muted-foreground" /> : null}
                          <span>
                            {field.label}
                            {field.required ? " *" : ""}
                          </span>
                        </label>
                        {isSavedSecret ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Saved on server ({maskedHint || "encrypted"})
                          </span>
                        ) : null}
                      </div>

                      {field.inputType === "textarea" ? (
                        <textarea
                          rows={3}
                          disabled={!canWrite}
                          placeholder={
                            isSavedSecret
                              ? "Leave blank to keep existing key"
                              : field.placeholder
                          }
                          value={formValues[field.key] || ""}
                          onChange={(e) =>
                            setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground focus:border-teal-600 focus:outline-none"
                        />
                      ) : (
                        <div className="relative">
                          <input
                            type={field.isSecret && !showSecrets[field.key] ? "password" : "text"}
                            disabled={!canWrite}
                            placeholder={
                              isSavedSecret
                                ? `Saved (${maskedHint || "••••••••"}) — leave blank to keep`
                                : field.placeholder
                            }
                            value={formValues[field.key] || ""}
                            onChange={(e) =>
                              setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 pr-9 font-mono text-xs text-foreground focus:border-teal-600 focus:outline-none"
                          />
                          {field.isSecret ? (
                            <button
                              type="button"
                              aria-label={showSecrets[field.key] ? "Hide secret" : "Reveal secret"}
                              onClick={() =>
                                setShowSecrets((prev) => ({
                                  ...prev,
                                  [field.key]: !prev[field.key],
                                }))
                              }
                              className="pgw-icon-btn absolute top-1.5 right-1.5"
                            >
                              {showSecrets[field.key] ? (
                                <EyeOff className="size-3.5" />
                              ) : (
                                <Eye className="size-3.5" />
                              )}
                            </button>
                          ) : null}
                        </div>
                      )}

                      {field.helpText ? (
                        <p className="mt-1 text-[10px] text-muted-foreground">{field.helpText}</p>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Internal Notes (Optional)
                </label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Merchant settlement account or sandbox test note..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                  <Sparkles className="size-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Callback, Webhook &amp; IPN URLs</span>
                </div>

                {[
                  {
                    id: "webhook",
                    label: "Webhook",
                    url: buildWebhookUrl(selectedSpec.provider, activeExisting),
                  },
                  {
                    id: "ipn",
                    label: "IPN / Callback",
                    url: buildIpnUrl(selectedSpec.provider, activeExisting),
                  },
                ].map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="mr-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
                        {row.label}:
                      </span>
                      <code className="break-all font-mono text-[11px] text-foreground">
                        {row.url}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(row.id, row.url)}
                      className="pgw-icon-btn shrink-0"
                      title="Copy URL"
                    >
                      {copiedKey === row.id ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {testFeedback ? (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                    testFeedback.ok
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200"
                  }`}
                >
                  {testFeedback.ok ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <p className="font-semibold">{testFeedback.message}</p>
                    {testFeedback.missing_fields && testFeedback.missing_fields.length > 0 ? (
                      <p className="mt-0.5 text-[11px]">
                        Missing fields: {testFeedback.missing_fields.join(", ")}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <div className="flex items-center gap-2">
                  {activeExisting ? (
                    <>
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteGateway(activeExisting)}
                          className="pgw-btn pgw-btn-danger"
                        >
                          <Trash2 className="size-3.5" />
                          <span>Remove</span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        disabled={testingId === activeExisting.id}
                        onClick={() => handleTestGateway(activeExisting, true)}
                        className="pgw-btn pgw-btn-secondary"
                      >
                        <Zap className="size-3.5 text-amber-500" />
                        <span>
                          {testingId === activeExisting.id ? "Testing..." : "Test Configuration"}
                        </span>
                      </button>
                    </>
                  ) : null}
                </div>

                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSpec(null)}
                    className="pgw-btn pgw-btn-secondary"
                  >
                    Cancel
                  </button>
                  {canWrite ? (
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="pgw-btn pgw-btn-primary"
                    >
                      {isSaving ? "Saving..." : "Save Credentials"}
                    </button>
                  ) : null}
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
