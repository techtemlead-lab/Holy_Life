import Link from "next/link";
import type { ReactNode } from "react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { Icon } from "@/components/ui/icon";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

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
  const { locale, themePreference } = await getUiPreferences();

  return (
    <main className="auth-page">
      <div className="auth-preferences">
        <PreferencesMenu locale={locale} placement="auth" themePreference={themePreference} />
      </div>
      <div className="auth-grid">
        <section className="auth-brand-panel">
          <Link className="public-brand auth-brand" href="/">
            <span className="auth-brand-mark" aria-hidden="true"><HolyLifeMark size={42} /></span>
            <span><strong>Holy Life</strong></span>
          </Link>
          <div className="auth-brand-copy">
            <span className="auth-eyebrow">{uiText(locale, "auth.oneSecureAccount")}</span>
            <h1>{uiText(locale, "auth.brandTitle")}</h1>
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-card-heading">
              <span>{eyebrow}</span>
              <h2>{title}</h2>
              <p className="sr-only">{description}</p>
            </div>
            {children}
            {footer ? <div className="auth-card-footer">{footer}</div> : null}
          </div>
          <Link className="auth-back-link" href="/"><Icon name="arrow-left" size={16} /> {uiText(locale, "auth.backPublic")}</Link>
        </section>
      </div>
    </main>
  );
}

export function AuthAlert({ type, children }: { type: "error" | "success" | "info"; children: ReactNode }) {
  return <div className={`auth-alert auth-alert-${type}`} role={type === "error" ? "alert" : "status"}>{children}</div>;
}

export async function PasswordRequirements() {
  const { locale } = await getUiPreferences();
  return <p className="auth-field-help">{uiText(locale, "auth.passwordRequirements")}</p>;
}
