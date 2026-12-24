import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck, Sparkles, Stethoscope, FileText } from "lucide-react";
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
import { cn } from "@/lib/utils";

export async function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const [{ locale, themePreference }, branding, siteContent] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
    getWebsiteContent(),
  ]);
  const isBn = locale === "bn";
  const siteName = branding.name?.trim() || "Holy Life";
  const iconForHighlight = (icon: string) => {
    if (icon === "file-text") return FileText;
    if (icon === "sparkles") return Sparkles;
    if (icon === "shield") return ShieldCheck;
    return Stethoscope;
  };
  const highlights = siteContent.authShell.highlights.map((item) => ({
    icon: iconForHighlight(item.icon),
    title: pickLocalized(locale, item.title),
    subtitle: pickLocalized(locale, item.subtitle),
  }));

  return (
    <main className="min-h-screen w-full bg-background text-foreground">
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)]">
        <section className="flex flex-col justify-between gap-8 bg-gradient-to-br from-[#0e5849] via-[#0b4439] to-[#082d26] p-6 text-white sm:p-10 lg:p-12">
          <Link className="inline-flex items-center gap-3 text-white no-underline" href="/">
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10"
              aria-hidden="true"
            >
              <HolyLifeMark size={42} src={branding.logoUrl} />
            </span>
            <span className="min-w-0 leading-tight">
              <strong className="block text-lg font-bold tracking-tight text-white">{siteName}</strong>
              <small className="block text-xs text-emerald-100/80">
                {isBn ? "ইন্টিগ্রেটেড হেলথ ও ওয়েলনেস" : branding.tagline || "Integrated Health & Wellness"}
              </small>
            </span>
          </Link>

          <div className="max-w-xl space-y-6 py-4">
            <Badge
              className="border-emerald-300/35 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-100"
              variant="outline"
            >
              {pickLocalized(locale, siteContent.authShell.badge, uiText(locale, "auth.oneSecureAccount"))}
            </Badge>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.6rem]">
              {pickLocalized(locale, siteContent.authShell.headline, uiText(locale, "auth.brandTitle"))}
            </h1>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
              {highlights.map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div
                    className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                    key={item.title}
                  >
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200"
                      aria-hidden="true"
                    >
                      <ItemIcon className="size-4" />
                    </span>
                    <div className="min-w-0 leading-snug">
                      <strong className="block text-sm font-semibold text-white">{item.title}</strong>
                      <small className="mt-0.5 block text-xs text-emerald-100/80">{item.subtitle}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5 text-xs text-emerald-100/80">
            <span>{pickLocalized(locale, siteContent.authShell.footerTagline)}</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-100">
              <ShieldCheck className="size-4 text-emerald-300" />
              {isBn ? "এনক্রিপ্টেড সেশন" : "Encrypted session"}
            </span>
          </div>
        </section>

        <section className="flex flex-col justify-between gap-6 p-6 sm:p-10 lg:p-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              href="/"
            >
              <Icon name="arrow-left" size={16} />
              <span>{uiText(locale, "auth.backPublic")}</span>
            </Link>
            <div className="shrink-0">
              <PreferencesMenu locale={locale} placement="auth" themePreference={themePreference} />
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center">
            <Card
              className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
              data-auth-card="true"
            >
              <div className="space-y-1.5">
                <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#0d9488]">
                  {eyebrow}
                </span>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">{title}</h2>
                <p className="sr-only">{description}</p>
              </div>
              {children}
              {footer ? (
                <div className="border-t border-border pt-4 text-center text-xs leading-relaxed text-muted-foreground [&_a]:whitespace-nowrap [&_a]:font-semibold [&_a]:text-[#0e5849] hover:[&_a]:underline dark:[&_a]:text-emerald-400">
                  {footer}
                </div>
              ) : null}
            </Card>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {isBn
              ? `${siteName} · সুরক্ষিত HttpOnly সেশন অথেনটিকেশন`
              : `${siteName} · Protected HttpOnly session authentication`}
          </p>
        </section>
      </div>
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
