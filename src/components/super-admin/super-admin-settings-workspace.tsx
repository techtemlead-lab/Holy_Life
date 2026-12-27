"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CreditCard,
  Globe,
  HardDrive,
  Lock,
  Mail,
  Megaphone,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from "lucide-react";
import { MessagingProviderPanel } from "@/components/super-admin/messaging-provider-panel";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { RuntimeCacheStats } from "@/lib/cache/runtime-cache";
import type { WebsiteBranding } from "@/lib/cms/types";
import type { AutoSmsSettings } from "@/lib/messaging/auto-sms-catalog";
import type { PublicMessagingProviderSettings } from "@/lib/messaging/provider-vault";
import type { SuperAdminSmsTemplateItem } from "@/lib/messaging/sms-templates";
import type {
  AnnouncementBannerTone,
  ApplicationRuntimeSettings,
} from "@/lib/settings/runtime";

export type SettingsTabId = "features" | "messaging" | "banner" | "branding" | "system";

export type SettingsAuditEntry = {
  id: string;
  action: string;
  targetType: string;
  actorName: string;
  createdAtLabel: string;
  summary: string;
};

export type SettingsSystemSnapshot = {
  activeUsers: number;
  activeAdmins: number;
  rbacRoles: number;
  activeGateways: number;
  totalGateways: number;
  hiddenPublicNav: number;
  hiddenAdminNav: number;
  hiddenDashboardNav: number;
};

const TABS: Array<{ id: SettingsTabId; label: string; icon: typeof SlidersHorizontal }> = [
  { id: "features", label: "Feature switches", icon: SlidersHorizontal },
  { id: "messaging", label: "Email & SMS / OTP", icon: Mail },
  { id: "banner", label: "Announcement banner", icon: Megaphone },
  { id: "branding", label: "Brand & clinic", icon: Building2 },
  { id: "system", label: "Control plane & audit", icon: ShieldCheck },
];

const BANNER_TONES: Array<{
  id: AnnouncementBannerTone;
  label: string;
  desc: string;
  previewClass: string;
  ringClass: string;
}> = [
  {
    id: "info",
    label: "Info · Emerald",
    desc: "Clinic hours, holidays, general notices",
    previewClass: "bg-emerald-800 text-white",
    ringClass: "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40",
  },
  {
    id: "warning",
    label: "Alert · Amber",
    desc: "Maintenance windows, paused services",
    previewClass: "bg-amber-500 text-slate-950",
    ringClass: "border-amber-500 bg-amber-50/70 dark:bg-amber-950/35",
  },
  {
    id: "success",
    label: "Promo · Teal",
    desc: "New programs, camps, health drives",
    previewClass: "bg-teal-700 text-white",
    ringClass: "border-teal-500 bg-teal-50/70 dark:bg-teal-950/40",
  },
];

function SwitchRow({
  name,
  title,
  description,
  enforcedOn,
  checked,
  onChange,
}: {
  name: string;
  title: string;
  description: string;
  enforcedOn: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-xl border p-4 transition-colors",
        checked
          ? "border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-800/60 dark:bg-emerald-950/20"
          : "border-border bg-muted/20",
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{title}</span>
          <Badge
            className={cn(
              "text-[11px] font-semibold",
              checked
                ? "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                : "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
            )}
            variant="outline"
          >
            {checked ? "Enabled" : "Paused"}
          </Badge>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        <p className="font-mono text-[11px] text-muted-foreground/80">
          Server guard: {enforcedOn}
        </p>
      </div>

      <input name={name} type="hidden" value={checked ? "true" : "false"} />
      <button
        aria-checked={checked}
        aria-label={title}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2",
          checked ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700",
        )}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span
          className={cn(
            "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition-transform",
            checked ? "translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    </div>
  );
}

export function SuperAdminSettingsWorkspace({
  initialTab,
  initialSettings,
  branding,
  system,
  auditLogs,
  messagingProviders,
  autoSmsSettings,
  smsTemplates,
  cacheStats,
}: {
  initialTab: SettingsTabId;
  initialSettings: ApplicationRuntimeSettings;
  branding: WebsiteBranding;
  system: SettingsSystemSnapshot;
  auditLogs: SettingsAuditEntry[];
  messagingProviders: PublicMessagingProviderSettings;
  autoSmsSettings: AutoSmsSettings;
  smsTemplates: SuperAdminSmsTemplateItem[];
  cacheStats: RuntimeCacheStats;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [liveCacheStats, setLiveCacheStats] = useState<RuntimeCacheStats>(cacheStats);
  const [purgingCache, setPurgingCache] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  async function handlePurgeCache() {
    setPurgingCache(true);
    setCacheMessage(null);
    try {
      const res = await fetch("/api/super-admin/settings/cache", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        stats?: RuntimeCacheStats;
      };
      if (data.stats) setLiveCacheStats(data.stats);
      setCacheMessage(data.ok ? data.message || "Cache cleared." : data.error || "Failed to clear cache.");
    } catch {
      setCacheMessage("Network error while purging cache.");
    } finally {
      setPurgingCache(false);
    }
  }

  // Feature switches state
  const [memberRegistration, setMemberRegistration] = useState(
    initialSettings.memberRegistrationEnabled,
  );
  const [supportTickets, setSupportTickets] = useState(
    initialSettings.supportTicketsEnabled,
  );
  const [wellnessSelfEnroll, setWellnessSelfEnroll] = useState(
    initialSettings.wellnessSelfEnrollmentEnabled,
  );
  const [publicAppointments, setPublicAppointments] = useState(
    initialSettings.publicAppointmentsEnabled,
  );
  const [storeCheckout, setStoreCheckout] = useState(
    initialSettings.storeCheckoutEnabled,
  );
  const [courseEnrollment, setCourseEnrollment] = useState(
    initialSettings.courseEnrollmentEnabled,
  );
  const [maxTickets, setMaxTickets] = useState(
    String(initialSettings.maxOpenSupportTicketsPerMember),
  );

  // Announcement banner state (powers live preview)
  const [bannerEnabled, setBannerEnabled] = useState(
    initialSettings.announcementBannerEnabled,
  );
  const [bannerText, setBannerText] = useState(initialSettings.announcementBannerText);
  const [bannerTone, setBannerTone] = useState<AnnouncementBannerTone>(
    initialSettings.announcementBannerTone,
  );
  const [bannerCtaLabel, setBannerCtaLabel] = useState(
    initialSettings.announcementBannerCtaLabel,
  );
  const [bannerCtaHref, setBannerCtaHref] = useState(
    initialSettings.announcementBannerCtaHref,
  );

  // Brand identity, logo & favicon preview
  const [brandName, setBrandName] = useState(branding.name);
  const [brandTagline, setBrandTagline] = useState(branding.tagline);
  const [logoUrl, setLogoUrl] = useState(
    branding.logoUrl?.trim() || "/holy-life-logo-hd.png",
  );
  const [faviconUrl, setFaviconUrl] = useState(
    branding.faviconUrl?.trim() || "/brand-mark.png",
  );
  const [logoFilePreview, setLogoFilePreview] = useState<string | null>(null);
  const [faviconFilePreview, setFaviconFilePreview] = useState<string | null>(null);
  const [resetLogo, setResetLogo] = useState(false);
  const [resetFavicon, setResetFavicon] = useState(false);

  const effectiveLogoPreview = resetLogo
    ? "/holy-life-logo-hd.png"
    : logoFilePreview || logoUrl || "/holy-life-logo-hd.png";
  const effectiveFaviconPreview = resetFavicon
    ? "/brand-mark.png"
    : faviconFilePreview || faviconUrl || "/brand-mark.png";

  const activeToneMeta =
    BANNER_TONES.find((t) => t.id === bannerTone) ?? BANNER_TONES[0]!;
  const enabledSwitchCount = [
    memberRegistration,
    supportTickets,
    wellnessSelfEnroll,
    publicAppointments,
    storeCheckout,
    courseEnrollment,
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Tab Navigation Bar */}
      <div
        aria-label="Global settings sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-emerald-900/10 bg-emerald-50/70 p-1.5 shadow-2xs dark:border-emerald-400/15 dark:bg-emerald-950/35 w-full sm:w-fit"
        role="tablist"
      >
        {TABS.map((tab) => {
          const TabIcon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              aria-selected={isActive}
              className={cn(
                "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-all sm:text-sm",
                isActive
                  ? "border border-emerald-200/90 bg-card font-semibold text-emerald-900 shadow-xs dark:border-emerald-500/35 dark:bg-emerald-900/40 dark:text-emerald-100"
                  : "border border-transparent text-muted-foreground hover:bg-card/70 hover:text-foreground",
              )}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              <TabIcon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.id === "features" ? (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                    isActive
                      ? "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950"
                      : "border border-border bg-card text-muted-foreground",
                  )}
                >
                  {enabledSwitchCount}/6
                </span>
              ) : null}
              {tab.id === "banner" && bannerEnabled ? (
                <span className="h-2 w-2 rounded-full bg-emerald-500" title="Banner is active" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Feature Switches & Limits */}
      {activeTab === "features" ? (
        <div className="space-y-5">
          <form action="/api/super-admin/settings" className="space-y-5" method="post">
            <input name="section" type="hidden" value="features" />
            <input name="returnTo" type="hidden" value="/super-admin/settings?tab=features" />

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      Member accounts & support
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Control new sign-ups, patient support tickets, and wellness self-service.
                    </p>
                  </div>
                  <Users className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                </div>

                <div className="space-y-3">
                  <SwitchRow
                    checked={memberRegistration}
                    description="Allow visitors to create new member/patient accounts on /register."
                    enforcedOn="/api/auth/register"
                    name="memberRegistrationEnabled"
                    onChange={setMemberRegistration}
                    title="Member registration"
                  />
                  <SwitchRow
                    checked={supportTickets}
                    description="Allow signed-in members to submit new in-app support tickets."
                    enforcedOn="/api/dashboard/support"
                    name="supportTicketsEnabled"
                    onChange={setSupportTickets}
                    title="In-app support tickets"
                  />
                  <SwitchRow
                    checked={wellnessSelfEnroll}
                    description="Allow members to self-enroll into published wellness programs."
                    enforcedOn="/api/dashboard/healthcare/programs/[id]/enroll"
                    name="wellnessSelfEnrollmentEnabled"
                    onChange={setWellnessSelfEnroll}
                    title="Wellness self-enrollment"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      Public clinical, shop & learning
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Safely pause bookings, checkout, or enrollments during maintenance.
                    </p>
                  </div>
                  <Globe className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                </div>

                <div className="space-y-3">
                  <SwitchRow
                    checked={publicAppointments}
                    description="Allow patients to submit online or chamber appointments on /appointment."
                    enforcedOn="/api/appointments/book"
                    name="publicAppointmentsEnabled"
                    onChange={setPublicAppointments}
                    title="Public appointment booking"
                  />
                  <SwitchRow
                    checked={storeCheckout}
                    description="Allow customers to place medicine and wellness product orders on /checkout."
                    enforcedOn="/api/commerce/checkout"
                    name="storeCheckoutEnabled"
                    onChange={setStoreCheckout}
                    title="E-commerce checkout"
                  />
                  <SwitchRow
                    checked={courseEnrollment}
                    description="Allow learners to enroll into free or paid courses from /courses."
                    enforcedOn="/api/learning/enroll"
                    name="courseEnrollmentEnabled"
                    onChange={setCourseEnrollment}
                    title="Course enrollment"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:flex-row sm:items-end sm:justify-between sm:p-6">
              <div className="max-w-md space-y-1.5">
                <label
                  className="block text-sm font-semibold text-foreground"
                  htmlFor="maxOpenSupportTicketsPerMember"
                >
                  Maximum open support tickets per member
                </label>
                <p className="text-xs text-muted-foreground">
                  Rate-limits simultaneous unresolved tickets per account (allowed range: 1–50).
                </p>
                <input
                  className="mt-1 h-10 w-36 rounded-xl border border-input bg-background px-3 text-sm font-semibold text-foreground tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  id="maxOpenSupportTicketsPerMember"
                  max={50}
                  min={1}
                  name="maxOpenSupportTicketsPerMember"
                  onChange={(e) => setMaxTickets(e.currentTarget.value)}
                  required
                  type="number"
                  value={maxTickets}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
                  type="submit"
                >
                  <Save className="h-4 w-4" />
                  Save feature settings
                </button>
              </div>
            </div>
          </form>

          {/* Safe Reset Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/25">
            <div className="space-y-0.5">
              <strong className="block text-sm font-semibold text-amber-950 dark:text-amber-100">
                Restore default runtime switches
              </strong>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Enables all 6 platform modules, resets ticket limit to 5, and hides the announcement banner.
              </p>
            </div>
            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  className="cursor-pointer rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                  onClick={() => setConfirmReset(false)}
                  type="button"
                >
                  Cancel
                </button>
                <form action="/api/super-admin/settings" method="post">
                  <input name="section" type="hidden" value="reset" />
                  <input name="returnTo" type="hidden" value="/super-admin/settings?tab=features" />
                  <button
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold !text-white hover:bg-amber-700"
                    type="submit"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Confirm reset
                  </button>
                </form>
              </div>
            ) : (
              <button
                className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-card px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/40"
                onClick={() => setConfirmReset(true)}
                type="button"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to safe defaults
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: Public Announcement Banner */}
      {activeTab === "banner" ? (
        <form action="/api/super-admin/settings" className="space-y-5" method="post">
          <input name="section" type="hidden" value="banner" />
          <input name="returnTo" type="hidden" value="/super-admin/settings?tab=banner" />

          {/* Live Preview Card */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Live public header preview
              </span>
              <Badge variant={bannerEnabled ? "default" : "outline"}>
                {bannerEnabled ? "Visible when saved" : "Hidden"}
              </Badge>
            </div>
            <div className="p-4">
              {bannerEnabled ? (
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl px-4 py-2.5 text-center text-xs font-medium sm:text-sm",
                    activeToneMeta.previewClass,
                  )}
                >
                  <span>
                    {bannerText.trim() || "Your announcement message will appear here."}
                  </span>
                  {bannerCtaLabel.trim() && bannerCtaHref.trim() ? (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold",
                        bannerTone === "warning"
                          ? "bg-slate-950/90 text-white"
                          : "bg-white/20 text-white",
                      )}
                    >
                      {bannerCtaLabel.trim()}
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-5 text-center text-xs text-muted-foreground">
                  Announcement banner is currently turned off. Toggle it on below to publish a top bar on every public page.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 space-y-5">
            <SwitchRow
              checked={bannerEnabled}
              description="Displays a crisp full-width notice bar directly above the public website header."
              enforcedOn="PublicHeader (src/components/layout/public-shell.tsx)"
              name="announcementBannerEnabled"
              onChange={setBannerEnabled}
              title="Enable public announcement banner"
            />

            <div className="space-y-2">
              <span className="block text-sm font-semibold text-foreground">Banner tone</span>
              <input name="announcementBannerTone" type="hidden" value={bannerTone} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {BANNER_TONES.map((tone) => {
                  const selected = bannerTone === tone.id;
                  return (
                    <button
                      className={cn(
                        "cursor-pointer rounded-xl border p-3.5 text-left transition",
                        selected
                          ? tone.ringClass
                          : "border-border bg-background hover:border-emerald-300",
                      )}
                      key={tone.id}
                      onClick={() => setBannerTone(tone.id)}
                      type="button"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground">{tone.label}</span>
                        <span className={cn("h-3 w-3 rounded-full", tone.previewClass)} />
                      </div>
                      <p className="text-[11px] text-muted-foreground">{tone.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  className="text-sm font-semibold text-foreground"
                  htmlFor="announcementBannerText"
                >
                  Announcement message
                </label>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {bannerText.length} / 240
                </span>
              </div>
              <textarea
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                id="announcementBannerText"
                maxLength={240}
                name="announcementBannerText"
                onChange={(e) => setBannerText(e.currentTarget.value)}
                placeholder="e.g. Free Preventive Health Screening Camp this Friday at Holy Life Rangpur."
                rows={2}
                value={bannerText}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  className="block text-sm font-semibold text-foreground"
                  htmlFor="announcementBannerCtaLabel"
                >
                  Button label (optional)
                </label>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  id="announcementBannerCtaLabel"
                  maxLength={40}
                  name="announcementBannerCtaLabel"
                  onChange={(e) => setBannerCtaLabel(e.currentTarget.value)}
                  placeholder="Book now"
                  type="text"
                  value={bannerCtaLabel}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  className="block text-sm font-semibold text-foreground"
                  htmlFor="announcementBannerCtaHref"
                >
                  Internal link path (optional)
                </label>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  id="announcementBannerCtaHref"
                  maxLength={200}
                  name="announcementBannerCtaHref"
                  onChange={(e) => setBannerCtaHref(e.currentTarget.value)}
                  placeholder="/appointment"
                  type="text"
                  value={bannerCtaHref}
                />
                <p className="text-[11px] text-muted-foreground">
                  Must start with <code>/</code> (for example <code>/programs</code>, <code>/shop</code>, <code>/appointment</code>).
                </p>
              </div>
            </div>

            <div className="flex justify-end border-t border-border pt-4">
              <button
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
                type="submit"
              >
                <Save className="h-4 w-4" />
                Save announcement banner
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* TAB 3: Brand, Logo, Favicon, WhatsApp & Clinic Location */}
      {activeTab === "branding" ? (
        <form action="/api/admin/website/settings" className="space-y-5" encType="multipart/form-data" method="post">
          <input name="returnTo" type="hidden" value="/super-admin/settings?tab=branding" />
          <input name="resetLogo" type="hidden" value={resetLogo ? "true" : "false"} />
          <input name="resetFavicon" type="hidden" value={resetFavicon ? "true" : "false"} />

          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6 space-y-5">
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1.5 shadow-2xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt={`${brandName || branding.name} logo preview`}
                      className="h-full w-full object-contain"
                      src={effectiveLogoPreview}
                    />
                  </div>
                  <div>
                    <strong className="block text-sm font-semibold text-foreground">
                      {brandName || branding.name}
                    </strong>
                    <span className="block text-xs text-muted-foreground">
                      {brandTagline || branding.tagline}
                    </span>
                  </div>
                </div>

                {/* Browser tab favicon preview */}
                <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt={`${brandName || branding.name} favicon preview`}
                    className="size-4 shrink-0 object-contain"
                    src={effectiveFaviconPreview}
                  />
                  <span className="max-w-[160px] truncate">
                    {brandName || branding.name}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0C2E28] px-3 text-xs font-semibold text-white transition hover:bg-[#13423A]"
                  href="/admin/website/customize"
                >
                  Customize all website texts &amp; images
                </Link>
                <Badge
                  className="w-fit border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                  variant="outline"
                >
                  Synced with /admin/website/settings
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">Website / Brand name *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  maxLength={80}
                  name="name"
                  onChange={(e) => setBrandName(e.currentTarget.value)}
                  required
                  value={brandName}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">Tagline *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  maxLength={120}
                  name="tagline"
                  onChange={(e) => setBrandTagline(e.currentTarget.value)}
                  required
                  value={brandTagline}
                />
              </label>

              {/* Logo upload + URL */}
              <div className="space-y-2 rounded-xl border border-border bg-muted/15 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">Website logo</span>
                  <button
                    className="text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                    onClick={() => {
                      setResetLogo(true);
                      setLogoFilePreview(null);
                      setLogoUrl("/holy-life-logo-hd.png");
                    }}
                    type="button"
                  >
                    Reset default
                  </button>
                </div>
                <input
                  accept="image/png,image/jpeg,image/webp"
                  className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800"
                  name="logoFile"
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0];
                    if (file) {
                      setResetLogo(false);
                      setLogoFilePreview(URL.createObjectURL(file));
                    } else {
                      setLogoFilePreview(null);
                    }
                  }}
                  type="file"
                />
                <input
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  maxLength={300}
                  name="logoUrl"
                  onChange={(e) => {
                    setResetLogo(false);
                    setLogoUrl(e.currentTarget.value);
                  }}
                  placeholder="/holy-life-logo-hd.png or https://..."
                  value={logoUrl}
                />
                <p className="text-[11px] text-muted-foreground">
                  Upload PNG/JPG/WEBP (max 2 MB) or enter a URL/path.
                </p>
              </div>

              {/* Favicon upload + URL */}
              <div className="space-y-2 rounded-xl border border-border bg-muted/15 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">Browser favicon</span>
                  <button
                    className="text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                    onClick={() => {
                      setResetFavicon(true);
                      setFaviconFilePreview(null);
                      setFaviconUrl("/brand-mark.png");
                    }}
                    type="button"
                  >
                    Reset default
                  </button>
                </div>
                <input
                  accept="image/png,image/x-icon,image/vnd.microsoft.icon,image/jpeg,image/webp,.ico"
                  className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800"
                  name="faviconFile"
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0];
                    if (file) {
                      setResetFavicon(false);
                      setFaviconFilePreview(URL.createObjectURL(file));
                    } else {
                      setFaviconFilePreview(null);
                    }
                  }}
                  type="file"
                />
                <input
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  maxLength={300}
                  name="faviconUrl"
                  onChange={(e) => {
                    setResetFavicon(false);
                    setFaviconUrl(e.currentTarget.value);
                  }}
                  placeholder="/brand-mark.png or https://..."
                  value={faviconUrl}
                />
                <p className="text-[11px] text-muted-foreground">
                  Upload PNG/ICO/JPG/WEBP (max 1 MB) or enter a URL/path.
                </p>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">Support email *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  defaultValue={branding.supportEmail}
                  maxLength={160}
                  name="supportEmail"
                  required
                  type="email"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">Support phone *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  defaultValue={branding.supportPhone}
                  maxLength={80}
                  name="supportPhone"
                  required
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">WhatsApp number</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  defaultValue={branding.whatsappNumber ?? ""}
                  maxLength={40}
                  name="whatsappNumber"
                  placeholder="+8801712345678"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">Support hours *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  defaultValue={branding.hours}
                  maxLength={120}
                  name="hours"
                  required
                />
              </label>
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-foreground">Clinic address *</span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  defaultValue={branding.address}
                  maxLength={240}
                  name="address"
                  required
                />
              </label>
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-foreground">
                  Google Maps / OpenStreetMap embed URL
                </span>
                <input
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-xs text-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  defaultValue={branding.mapEmbedUrl ?? ""}
                  maxLength={600}
                  name="mapEmbedUrl"
                  placeholder="https://www.google.com/maps/embed?pb=..."
                />
              </label>
            </div>

            <div className="flex justify-end border-t border-border pt-4">
              <button
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold !text-white shadow-xs transition hover:bg-emerald-800"
                type="submit"
              >
                <Save className="h-4 w-4" />
                Save brand & clinic settings
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* TAB 4: Control Plane & Settings Audit Log */}
      {activeTab === "system" ? (
        <div className="space-y-5">
          {/* Control Plane Quick Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "Navigation control",
                desc: `Hidden links: ${system.hiddenPublicNav} public · ${system.hiddenAdminNav} admin · ${system.hiddenDashboardNav} dashboard`,
                href: "/super-admin/control/navigation",
                icon: Globe,
              },
              {
                title: "Department visibility",
                desc: "Control healthcare, commerce, learning, and blog modules.",
                href: "/super-admin/control/departments",
                icon: SlidersHorizontal,
              },
              {
                title: "Payment gateways",
                desc: `${system.activeGateways} active of ${system.totalGateways} configured providers.`,
                href: "/super-admin/payment-gateways",
                icon: CreditCard,
              },
              {
                title: "Security & sessions",
                desc: "Owner protection, active sessions, and login hardening.",
                href: "/super-admin/security",
                icon: Lock,
              },
              {
                title: "Backups & continuity",
                desc: "Database dumps, file backup policy, and restore readiness.",
                href: "/super-admin/backup",
                icon: HardDrive,
              },
              {
                title: "Full audit trail",
                desc: "Review all admin, doctor, and member activity events.",
                href: "/super-admin/audit",
                icon: Activity,
              },
            ].map((card) => {
              const CardIcon = card.icon;
              return (
                <Link
                  className="group flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-2xs transition hover:border-emerald-300 hover:shadow-sm"
                  href={card.href}
                  key={card.href}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CardIcon className="h-5 w-5" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-700" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{card.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {card.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Runtime Cache Control */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Runtime query cache</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Bounded in-memory cache with automatic write invalidation for CMS, navigation, doctors, shop catalog, and courses.
                </p>
              </div>
              <button
                className="ui-button ui-button-secondary inline-flex items-center gap-1.5"
                disabled={purgingCache}
                onClick={() => void handlePurgeCache()}
                type="button"
              >
                <RotateCcw className="size-3.5" />
                {purgingCache ? "Purging..." : "Purge cache"}
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-muted/25 px-3.5 py-3">
                <span className="block text-[11px] font-medium text-muted-foreground">Cached entries</span>
                <strong className="mt-0.5 block text-sm font-bold text-foreground tabular-nums">
                  {liveCacheStats.entries} / {liveCacheStats.maxEntries}
                </strong>
              </div>
              <div className="rounded-xl border border-border bg-muted/25 px-3.5 py-3">
                <span className="block text-[11px] font-medium text-muted-foreground">Hit rate</span>
                <strong className="mt-0.5 block text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
                  {liveCacheStats.hitRatePercent}%
                </strong>
              </div>
              <div className="rounded-xl border border-border bg-muted/25 px-3.5 py-3">
                <span className="block text-[11px] font-medium text-muted-foreground">Hits / misses</span>
                <strong className="mt-0.5 block text-sm font-bold text-foreground tabular-nums">
                  {liveCacheStats.hits} / {liveCacheStats.misses}
                </strong>
              </div>
              <div className="rounded-xl border border-border bg-muted/25 px-3.5 py-3">
                <span className="block text-[11px] font-medium text-muted-foreground">Invalidations</span>
                <strong className="mt-0.5 block text-sm font-bold text-foreground tabular-nums">
                  {liveCacheStats.invalidations}
                </strong>
              </div>
            </div>
            {cacheMessage ? (
              <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">{cacheMessage}</p>
            ) : null}
          </div>

          {/* Runtime Posture Snapshot */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
            <h2 className="text-base font-bold text-foreground">Platform runtime posture</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Core environment defaults and live identity counts.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Timezone", value: "Asia/Dhaka" },
                { label: "Currency", value: "BDT" },
                { label: "Active users", value: String(system.activeUsers) },
                { label: "Active admins", value: String(system.activeAdmins) },
                { label: "RBAC roles", value: String(system.rbacRoles) },
                { label: "Owner guard", value: "Protected" },
              ].map((item) => (
                <div
                  className="rounded-xl border border-border bg-muted/25 px-3.5 py-3"
                  key={item.label}
                >
                  <span className="block text-[11px] font-medium text-muted-foreground">
                    {item.label}
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold text-foreground tabular-nums">
                    {item.value}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Settings Audit History */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-foreground">Recent settings changes</h2>
                <p className="text-xs text-muted-foreground">
                  Last {auditLogs.length} audited updates to runtime switches and brand settings.
                </p>
              </div>
              <Link
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                href="/super-admin/audit"
              >
                Open full audit
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="data-table-wrap border-0 rounded-none shadow-none">
              <Table className="data-table min-w-[600px] text-xs">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-5 py-3">Timestamp (Dhaka)</TableHead>
                    <TableHead className="px-5 py-3">Actor</TableHead>
                    <TableHead className="px-5 py-3">Target</TableHead>
                    <TableHead className="px-5 py-3">Summary</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-muted-foreground">
                        {log.createdAtLabel}
                      </TableCell>
                      <TableCell className="px-5 py-3 font-semibold text-foreground">{log.actorName}</TableCell>
                      <TableCell className="px-5 py-3">
                        <Badge className="font-mono text-[10px]" variant="outline">
                          {log.targetType}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 py-3 text-muted-foreground">{log.summary}</TableCell>
                    </TableRow>
                  ))}
                  {auditLogs.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        className="px-5 py-8 text-center text-muted-foreground"
                        colSpan={4}
                      >
                        No settings changes recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === "messaging" ? (
        <MessagingProviderPanel
          initial={messagingProviders}
          initialAutoSms={autoSmsSettings}
          initialTemplates={smsTemplates}
        />
      ) : null}
    </div>
  );
}
