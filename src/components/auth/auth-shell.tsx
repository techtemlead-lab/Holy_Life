import Link from "next/link";
import type { ReactNode } from "react";
import {
  Activity,
  Calendar,
  Crown,
  FileText,
  HeartPulse,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import type { Locale, ThemePreference } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export type AuthShellVariant = "user" | "doctor" | "admin" | "super-admin";
export type AuthHeaderIcon = "user" | "doctor" | "admin" | "owner";
export type AuthHighlightIcon =
  | "stethoscope"
  | "file-text"
  | "sparkles"
  | "shield"
  | "calendar"
  | "video"
  | "activity"
  | "lock"
  | "users"
  | "wallet"
  | "layers";

export type AuthHighlightItem = {
  icon: AuthHighlightIcon;
  title: string;
  subtitle: string;
};

function iconForHighlight(icon: string) {
  switch (icon) {
    case "file-text":
      return FileText;
    case "sparkles":
      return Sparkles;
    case "shield":
      return ShieldCheck;
    case "calendar":
      return Calendar;
    case "video":
      return Video;
    case "activity":
      return Activity;
    case "lock":
      return Lock;
    case "users":
      return Users;
    case "wallet":
      return Wallet;
    case "layers":
      return Layers;
    default:
      return Stethoscope;
  }
}

function HeaderIconGlyph({ icon }: { icon: AuthHeaderIcon }) {
  switch (icon) {
    case "doctor":
      return <Stethoscope className="size-5" />;
    case "admin":
      return <ShieldCheck className="size-5" />;
    case "owner":
      return <Crown className="size-5" />;
    default:
      return <HeartPulse className="size-5" />;
  }
}

function CrosshairTicks({ className }: { className?: string }) {
  const tickClass = cn(
    "pointer-events-none absolute size-3.5 text-zinc-300 dark:text-zinc-700",
    className,
  );
  const svg = (
    <svg fill="none" height="14" viewBox="0 0 14 14" width="14" aria-hidden="true">
      <path d="M7 0V14M0 7H14" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
  return (
    <>
      <span aria-hidden="true" className={cn(tickClass, "-top-[7px] -left-[7px]")}>{svg}</span>
      <span aria-hidden="true" className={cn(tickClass, "-top-[7px] -right-[7px]")}>{svg}</span>
      <span aria-hidden="true" className={cn(tickClass, "-bottom-[7px] -left-[7px]")}>{svg}</span>
      <span aria-hidden="true" className={cn(tickClass, "-bottom-[7px] -right-[7px]")}>{svg}</span>
    </>
  );
}

function BrandLockup({
  backHref,
  logoUrl,
  siteName,
  tagline,
  dark = false,
}: {
  backHref: string;
  logoUrl?: string;
  siteName: string;
  tagline: string;
  dark?: boolean;
}) {
  const isExternal = /^https?:\/\//i.test(backHref);
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-xs",
          dark
            ? "border-white/15 bg-white/10"
            : "border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900",
        )}
      >
        <HolyLifeMark size={42} src={logoUrl} />
      </span>
      <span className="min-w-0 leading-tight">
        <strong
          className={cn(
            "block text-[15px] font-bold tracking-tight",
            dark ? "text-white" : "text-zinc-950 dark:text-zinc-50",
          )}
        >
          {siteName}
        </strong>
        <small
          className={cn(
            "block max-w-[200px] truncate text-[11px]",
            dark ? "text-slate-300/80" : "text-zinc-500 dark:text-zinc-400",
          )}
        >
          {tagline}
        </small>
      </span>
    </>
  );

  return isExternal ? (
    <a className="inline-flex items-center gap-2.5 no-underline" href={backHref}>
      {content}
    </a>
  ) : (
    <Link className="inline-flex items-center gap-2.5 no-underline" href={backHref}>
      {content}
    </Link>
  );
}

function BackHomeLink({ backHref, label }: { backHref: string; label: string }) {
  const isExternal = /^https?:\/\//i.test(backHref);
  const cls =
    "inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-medium text-zinc-600 backdrop-blur-sm transition hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:text-white";
  return isExternal ? (
    <a className={cls} href={backHref}>
      <Icon name="arrow-left" size={14} />
      <span>{label}</span>
    </a>
  ) : (
    <Link className={cls} href={backHref}>
      <Icon name="arrow-left" size={14} />
      <span>{label}</span>
    </Link>
  );
}

function TopBar({
  backHref,
  brandingLogoUrl,
  siteName,
  tagline,
  locale,
  themePreference,
  showBrand = true,
}: {
  backHref: string;
  brandingLogoUrl?: string;
  siteName: string;
  tagline: string;
  locale: Locale;
  themePreference: ThemePreference;
  showBrand?: boolean;
}) {
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
      {showBrand ? (
        <BrandLockup
          backHref={backHref}
          logoUrl={brandingLogoUrl}
          siteName={siteName}
          tagline={tagline}
        />
      ) : (
        <BackHomeLink backHref={backHref} label={uiText(locale, "auth.backPublic")} />
      )}
      <div className="flex items-center gap-2.5">
        {showBrand ? (
          <BackHomeLink backHref={backHref} label={uiText(locale, "auth.backPublic")} />
        ) : null}
        <PreferencesMenu locale={locale} placement="auth" themePreference={themePreference} />
      </div>
    </header>
  );
}

export async function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  variant = "user",
  backHref = "/",
  portalSwitcher,
  heroBadge,
  heroHeadline,
  heroHighlights,
  heroFooterTagline,
  heroTrustLabel,
  headerIcon,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: AuthShellVariant;
  backHref?: string;
  portalSwitcher?: ReactNode;
  heroBadge?: string;
  heroHeadline?: string;
  heroHighlights?: AuthHighlightItem[];
  heroFooterTagline?: string;
  heroTrustLabel?: string;
  headerIcon?: AuthHeaderIcon;
}) {
  const [{ locale, themePreference }, branding, siteContent] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
    getWebsiteContent(),
  ]);
  const isBn = locale === "bn";
  const siteName = branding.name?.trim() || "Holy Life";
  const tagline = isBn
    ? "ইন্টিগ্রেটেড হেলথ ও ওয়েলনেস"
    : branding.tagline || "Integrated Health & Wellness";

  const resolvedBadge =
    heroBadge ??
    pickLocalized(locale, siteContent.authShell.badge, uiText(locale, "auth.oneSecureAccount"));
  const resolvedHeadline =
    heroHeadline ??
    pickLocalized(locale, siteContent.authShell.headline, uiText(locale, "auth.brandTitle"));
  const resolvedFooterTagline =
    heroFooterTagline ?? pickLocalized(locale, siteContent.authShell.footerTagline);
  const resolvedTrustLabel =
    heroTrustLabel ?? (isBn ? "এনক্রিপ্টেড সেশন" : "Encrypted session");

  const highlights = (
    heroHighlights ??
    siteContent.authShell.highlights.map((item) => ({
      icon: item.icon as AuthHighlightIcon,
      title: pickLocalized(locale, item.title),
      subtitle: pickLocalized(locale, item.subtitle),
    }))
  ).map((item) => ({
    icon: iconForHighlight(item.icon),
    title: item.title,
    subtitle: item.subtitle,
  }));

  const resolvedHeaderIcon: AuthHeaderIcon =
    headerIcon ??
    (variant === "doctor"
      ? "doctor"
      : variant === "admin"
        ? "admin"
        : variant === "super-admin"
          ? "owner"
          : "user");

  const footerNote = isBn
    ? `${siteName} · সুরক্ষিত HttpOnly সেশন অথেনটিকেশন`
    : `${siteName} · Protected HttpOnly session authentication`;

  /* -------------------------------------------------------------------------- */
  /* LAYOUT B: DOCTOR — Aceternity "Premium Auth Split"                         */
  /* -------------------------------------------------------------------------- */
  if (variant === "doctor") {
    return (
      <main
        className="min-h-screen w-full bg-[#f8fbfe] text-foreground dark:bg-[#060d15]"
        data-auth-variant="doctor"
      >
        <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]">
          {/* Left: Clean architectural clinical sign-in column */}
          <section className="relative flex flex-col justify-between overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(14,116,144,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(14,116,144,0.06)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_40%,transparent_100%)]"
            />
            <TopBar
              backHref={backHref}
              brandingLogoUrl={branding.logoUrl}
              locale={locale}
              siteName={siteName}
              tagline={tagline}
              themePreference={themePreference}
            />

            <div className="relative z-10 mx-auto flex w-full max-w-[448px] flex-1 flex-col justify-center gap-5 px-5 py-6 sm:px-0">
              {portalSwitcher}
              <div className="relative border border-sky-200/80 bg-white/60 p-2 backdrop-blur-xs dark:border-sky-900/40 dark:bg-slate-900/40">
                <CrosshairTicks className="text-sky-400/70 dark:text-sky-700" />
                <Card
                  className="rounded-2xl border border-sky-200/80 bg-card p-6 shadow-[0_18px_50px_-20px_rgba(3,105,161,0.22)] sm:p-7 dark:border-sky-900/50 dark:bg-zinc-950"
                  data-auth-card="true"
                >
                  <div className="space-y-2 text-center">
                    <div className="mx-auto flex size-11 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 text-[#0369a1] shadow-2xs dark:border-sky-900/60 dark:bg-sky-950/60 dark:text-sky-300">
                      <HeaderIconGlyph icon={resolvedHeaderIcon} />
                    </div>
                    <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#0369a1] dark:text-sky-400">
                      {eyebrow}
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-foreground">
                      {title}
                    </h2>
                    <p className="sr-only">{description}</p>
                  </div>

                  <div className="mt-6 space-y-4">{children}</div>

                  {footer ? (
                    <div className="mt-5 border-t border-zinc-200/80 pt-4 text-center text-xs leading-relaxed text-muted-foreground dark:border-zinc-800 [&_a]:whitespace-nowrap [&_a]:font-semibold [&_a]:text-[#0369a1] hover:[&_a]:underline dark:[&_a]:text-sky-400">
                      {footer}
                    </div>
                  ) : null}
                </Card>
              </div>
            </div>

            <p className="relative z-10 px-6 pb-6 text-center text-xs text-muted-foreground">
              {footerNote}
            </p>
          </section>

          {/* Right: Dark Sapphire Clinical Bento Showcase */}
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#04111f] p-12 text-white lg:flex">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(56,189,248,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(56,189,248,0.08)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_85%_80%_at_50%_30%,#000_35%,transparent_100%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-32 left-1/4 size-[520px] rounded-full bg-sky-500/20 blur-[110px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 bottom-0 size-[380px] rounded-full bg-cyan-400/15 blur-[100px]"
            />

            <div className="relative z-10 flex items-center justify-between">
              <Badge
                className="gap-1.5 border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-200"
                variant="outline"
              >
                <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                {resolvedBadge}
              </Badge>
              <span className="font-mono text-[11px] text-sky-200/70">doctor.workspace</span>
            </div>

            <div className="relative z-10 my-auto max-w-xl space-y-7 py-6">
              <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-white">
                {resolvedHeadline}
              </h1>

              {/* Floating glass clinical desk preview */}
              <div className="rounded-2xl border border-sky-300/20 bg-white/[0.05] p-4 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
                      <Video className="size-4" />
                    </span>
                    <div>
                      <strong className="block text-xs font-semibold text-white">
                        {isBn ? "লাইভ টেলিমেডিসিন ডেস্ক" : "Live Telemedicine Desk"}
                      </strong>
                      <small className="text-[11px] text-sky-200/75">
                        {isBn
                          ? "In-App Video · Zoom · Meet · WhatsApp"
                          : "In-App Video · Zoom · Meet · WhatsApp"}
                      </small>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-300">
                    {isBn ? "সক্রিয়" : "Ready"}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-sky-100/85">
                  <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1">
                    {isBn ? "৩টি প্রেসক্রিপশন টেমপ্লেট" : "3 Rx Pad Templates"}
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1">
                    {isBn ? "রোগীর অ্যালার্জি ও ভাইটালস" : "Allergy & Vitals Alerts"}
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1">
                    {isBn ? "ডিজিটাল স্বাক্ষরিত PDF" : "Signed Bangla PDF"}
                  </span>
                </div>
              </div>

              {/* Balanced 2x2 bento grid */}
              <div className="grid grid-cols-2 gap-3">
                {highlights.slice(0, 4).map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <div
                      className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm transition hover:border-sky-300/30 hover:bg-white/[0.07]"
                      key={item.title}
                    >
                      <span className="inline-flex size-8 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300 ring-1 ring-sky-300/20">
                        <ItemIcon className="size-4" />
                      </span>
                      <strong className="mt-3 block text-sm font-semibold text-white">
                        {item.title}
                      </strong>
                      <small className="mt-0.5 block text-xs leading-snug text-sky-100/70">
                        {item.subtitle}
                      </small>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-sky-100/75">
              <span>{resolvedFooterTagline}</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-100">
                <ShieldCheck className="size-4 text-sky-300" />
                {resolvedTrustLabel}
              </span>
            </div>
          </aside>
        </div>
      </main>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* LAYOUT C: ADMIN — Aceternity "Floating Split-Glass Command Spotlight"      */
  /* -------------------------------------------------------------------------- */
  if (variant === "admin") {
    return (
      <main
        className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-zinc-50 text-foreground dark:bg-[#070912]"
        data-auth-variant="admin"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(99,102,241,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(99,102,241,0.07)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_75%_60%_at_50%_40%,#000_35%,transparent_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[-180px] left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-indigo-500/15 blur-[110px] dark:bg-indigo-500/20"
        />

        <TopBar
          backHref={backHref}
          brandingLogoUrl={branding.logoUrl}
          locale={locale}
          siteName={siteName}
          tagline={tagline}
          themePreference={themePreference}
        />

        <section className="relative z-10 mx-auto flex w-full max-w-[980px] flex-1 flex-col items-center justify-center gap-5 px-5 py-6 sm:px-8">
          {portalSwitcher}

          <div className="relative w-full border border-zinc-200/90 bg-white/60 p-2.5 shadow-[0_24px_80px_-30px_rgba(30,27,75,0.28)] backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/50">
            <CrosshairTicks className="text-indigo-400/70 dark:text-indigo-700" />
            <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-zinc-200/90 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] dark:border-zinc-800">
              {/* Left: Clean executive form */}
              <Card
                className="flex flex-col justify-center rounded-none border-0 bg-card p-6 shadow-none sm:p-9"
                data-auth-card="true"
              >
                <div className="space-y-1.5">
                  <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-[#3730a3] dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
                    <HeaderIconGlyph icon={resolvedHeaderIcon} />
                  </div>
                  <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#4338ca] dark:text-indigo-400">
                    {eyebrow}
                  </span>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">
                    {title}
                  </h2>
                  <p className="sr-only">{description}</p>
                </div>

                <div className="mt-6 space-y-4">{children}</div>

                {footer ? (
                  <div className="mt-6 border-t border-zinc-200/80 pt-4 text-center text-xs leading-relaxed text-muted-foreground dark:border-zinc-800 [&_a]:whitespace-nowrap [&_a]:font-semibold [&_a]:text-[#4338ca] hover:[&_a]:underline dark:[&_a]:text-indigo-400">
                    {footer}
                  </div>
                ) : null}
              </Card>

              {/* Right: Dark Obsidian Operations Command Panel */}
              <aside className="relative flex flex-col justify-between overflow-hidden bg-[#090d1b] p-7 text-white sm:p-9">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(129,140,248,0.18)_1px,transparent_1px)] [background-size:22px_22px] opacity-60"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -bottom-20 size-72 rounded-full bg-indigo-500/25 blur-[90px]"
                />

                <div className="relative z-10 space-y-5">
                  <Badge
                    className="gap-1.5 border-indigo-400/35 bg-indigo-400/10 px-3 py-1 text-[11px] font-semibold text-indigo-200"
                    variant="outline"
                  >
                    <Lock className="size-3" />
                    {resolvedBadge}
                  </Badge>
                  <h1 className="text-2xl font-bold leading-snug tracking-tight text-white sm:text-[26px]">
                    {resolvedHeadline}
                  </h1>

                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-sm">
                    {highlights.slice(0, 4).map((item) => {
                      const ItemIcon = item.icon;
                      return (
                        <div className="flex items-start gap-3 p-3.5" key={item.title}>
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/25">
                            <ItemIcon className="size-4" />
                          </span>
                          <div className="min-w-0 leading-snug">
                            <strong className="block text-[13px] font-semibold text-white">
                              {item.title}
                            </strong>
                            <small className="block text-[11.5px] text-slate-300/75">
                              {item.subtitle}
                            </small>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-300/80">
                  <span>{resolvedFooterTagline}</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-200">
                    <ShieldCheck className="size-3.5 text-indigo-300" />
                    {resolvedTrustLabel}
                  </span>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <footer className="relative z-10 px-6 pb-5 text-center text-xs text-muted-foreground">
          {footerNote}
        </footer>
      </main>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* LAYOUT A: USER & SUPER-ADMIN — Aceternity "Grid Lines & Guide Lines"       */
  /* -------------------------------------------------------------------------- */
  const isOwner = variant === "super-admin";
  return (
    <main
      className={cn(
        "relative flex min-h-screen w-full flex-col justify-between overflow-hidden text-foreground",
        isOwner ? "bg-stone-50 dark:bg-[#0c0a09]" : "bg-[#f8fbfa] dark:bg-[#07100e]",
      )}
      data-auth-variant={variant}
    >
      {/* Full-viewport Aceternity architectural grid with radial fade */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 [background-size:48px_48px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_42%,#000_32%,transparent_100%)]",
          isOwner
            ? "bg-[linear-gradient(to_right,rgba(180,83,9,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(180,83,9,0.07)_1px,transparent_1px)]"
            : "bg-[linear-gradient(to_right,rgba(14,88,73,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(14,88,73,0.07)_1px,transparent_1px)]",
        )}
      />
      {/* Top radial spotlight glow */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -top-40 left-1/2 h-[380px] w-[720px] -translate-x-1/2 rounded-full blur-[110px]",
          isOwner ? "bg-amber-500/18" : "bg-emerald-500/15 dark:bg-emerald-500/20",
        )}
      />

      <TopBar
        backHref={backHref}
        brandingLogoUrl={branding.logoUrl}
        locale={locale}
        siteName={siteName}
        tagline={tagline}
        themePreference={themePreference}
      />

      {/* Centered guide-lined section */}
      <section className="relative z-10 mx-auto flex w-full max-w-[468px] flex-1 flex-col items-center justify-center gap-5 px-5 py-6 sm:px-0">
        {portalSwitcher}

        {/* Full-bleed horizontal guide hairlines framing the crosshair card */}
        <div
          className={cn(
            "relative w-full border bg-white/55 p-2 backdrop-blur-xs dark:bg-zinc-900/45",
            isOwner
              ? "border-amber-200/80 dark:border-amber-900/40"
              : "border-emerald-200/75 dark:border-emerald-900/40",
          )}
        >
          <CrosshairTicks
            className={
              isOwner
                ? "text-amber-500/70 dark:text-amber-700"
                : "text-emerald-500/70 dark:text-emerald-700"
            }
          />
          <Card
            className={cn(
              "rounded-2xl border bg-card p-6 sm:p-8",
              isOwner
                ? "border-amber-200/80 shadow-[0_20px_60px_-24px_rgba(180,83,9,0.22)] dark:border-amber-900/50"
                : "border-zinc-200/90 shadow-[0_20px_60px_-24px_rgba(14,88,73,0.18)] dark:border-zinc-800",
            )}
            data-auth-card="true"
          >
            <div className="space-y-2 text-center">
              <div
                className={cn(
                  "mx-auto flex size-11 items-center justify-center rounded-2xl border shadow-2xs",
                  isOwner
                    ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300"
                    : "border-emerald-200 bg-emerald-50 text-[#0e5849] dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300",
                )}
              >
                <HeaderIconGlyph icon={resolvedHeaderIcon} />
              </div>
              <span
                className={cn(
                  "block text-[11px] font-bold uppercase tracking-[0.16em]",
                  isOwner
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-[#0e5849] dark:text-emerald-400",
                )}
              >
                {eyebrow}
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {title}
              </h2>
              <p className="sr-only">{description}</p>
            </div>

            <div className="mt-6 space-y-4">{children}</div>

            {footer ? (
              <div className="mt-5 pt-4 text-center text-xs leading-relaxed text-muted-foreground [&_a]:whitespace-nowrap [&_a]:font-semibold [&_a]:text-[#0e5849] hover:[&_a]:underline dark:[&_a]:text-emerald-400">
                <div
                  aria-hidden="true"
                  className="mb-4 h-px w-full bg-[repeating-linear-gradient(to_right,var(--border)_0_5px,transparent_5px_10px)]"
                />
                {footer}
              </div>
            ) : null}
          </Card>
        </div>

        {/* Clean single-row capability pills — no orphan grid slot */}
        {!isOwner && highlights.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {highlights.slice(0, 3).map((item) => {
              const ItemIcon = item.icon;
              return (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/80 px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-2xs backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/75 dark:text-zinc-300"
                  key={item.title}
                >
                  <ItemIcon className="size-3.5 text-[#0e5849] dark:text-emerald-400" />
                  <span>{item.title}</span>
                </span>
              );
            })}
          </div>
        ) : (
          <Badge
            className="gap-1.5 border-amber-300/60 bg-amber-50/80 px-3 py-1 text-[11px] font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
            variant="outline"
          >
            <ShieldCheck className="size-3.5" />
            {resolvedTrustLabel}
          </Badge>
        )}
      </section>

      <footer className="relative z-10 px-6 pb-5 text-center text-xs text-muted-foreground">
        {footerNote}
      </footer>
    </main>
  );
}

export function AuthAlert({
  type,
  children,
}: {
  type: "error" | "success" | "info";
  children: ReactNode;
}) {
  const variant = type === "error" ? "destructive" : type === "success" ? "success" : "info";
  return (
    <Alert
      className={cn("rounded-xl px-4 py-3")}
      role={type === "error" ? "alert" : "status"}
      variant={variant}
    >
      <div className="col-span-full text-sm font-medium">{children}</div>
    </Alert>
  );
}

export async function PasswordRequirements() {
  const { locale } = await getUiPreferences();
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      {uiText(locale, "auth.passwordRequirements")}
    </p>
  );
}
