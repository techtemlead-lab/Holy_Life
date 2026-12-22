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
  const [{ locale, themePreference }, branding] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
  ]);
  const isBn = locale === "bn";
  const siteName = branding.name?.trim() || "Holy Life";

  const highlights = [
    {
      icon: Stethoscope,
      title: isBn ? "ক্লিনিক্যাল কনসালটেশন" : "Clinical Care",
      subtitle: isBn ? "অনলাইন ও চেম্বার অ্যাপয়েন্টমেন্ট" : "Chamber & video consultations",
    },
    {
      icon: FileText,
      title: isBn ? "ডিজিটাল প্রেসক্রিপশন" : "Digital Rx",
      subtitle: isBn ? "তাৎক্ষণিক পিডিএফ ও হেলথ রেকর্ড" : "Signed prescriptions & vitals",
    },
    {
      icon: Sparkles,
      title: isBn ? "ইন্টিগ্রেটেড ওয়েলনেস" : "Unified Wellness",
      subtitle: isBn ? "কোর্স, প্রোগ্রাম ও শপিং" : "Programs, courses & shop",
    },
  ];

  return (
    <main className="auth-page auth-shell-v2 bg-background text-foreground">
      <div className="auth-grid">
        <section className="auth-brand-panel">
          <Link className="public-brand auth-brand" href="/">
            <span className="auth-brand-mark" aria-hidden="true">
              <HolyLifeMark size={42} src={branding.logoUrl} />
            </span>
            <span className="auth-brand-wordmark">
              <strong>{siteName}</strong>
              <small>{isBn ? "ইন্টিগ্রেটেড হেলথ ও ওয়েলনেস" : branding.tagline || "Integrated Health & Wellness"}</small>
            </span>
          </Link>

          <div className="auth-brand-copy">
            <Badge
              className="auth-eyebrow border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              variant="outline"
            >
              {uiText(locale, "auth.oneSecureAccount")}
            </Badge>
            <h1 className="tracking-tight text-white">{uiText(locale, "auth.brandTitle")}</h1>

            <div className="auth-trust-grid">
              {highlights.map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div className="auth-trust-card" key={item.title}>
                    <span className="auth-trust-icon" aria-hidden="true">
                      <ItemIcon className="size-4" />
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="auth-brand-footer">
            <span>{isBn ? "চিকিৎসক-নেতৃত্বাধীন স্বাস্থ্যসেবা" : "Doctor-led integrated care"}</span>
            <span className="auth-brand-security">
              <ShieldCheck className="size-4 text-emerald-300" />
              {isBn ? "এনক্রিপ্টেড সেশন" : "Encrypted session"}
            </span>
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-form-topbar">
            <Link
              className="auth-back-link text-sm text-muted-foreground transition-colors hover:text-foreground"
              href="/"
            >
              <Icon name="arrow-left" size={16} />
              <span>{uiText(locale, "auth.backPublic")}</span>
            </Link>
            <div className="auth-preferences">
              <PreferencesMenu locale={locale} placement="auth" themePreference={themePreference} />
            </div>
          </div>

          <div className="auth-form-center">
            <Card className="auth-card border-border bg-card shadow-sm">
              <div className="auth-card-heading">
                <span className="auth-card-kicker">{eyebrow}</span>
                <h2 className="tracking-tight text-foreground">{title}</h2>
                <p className="sr-only">{description}</p>
              </div>
              {children}
              {footer ? (
                <div className="auth-card-footer border-t border-border">{footer}</div>
              ) : null}
            </Card>
          </div>

          <p className="auth-legal-note">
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
      className={cn(`auth-alert auth-alert-${type}`)}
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
    <p className="auth-field-help text-xs text-muted-foreground">
      {uiText(locale, "auth.passwordRequirements")}
    </p>
  );
}
