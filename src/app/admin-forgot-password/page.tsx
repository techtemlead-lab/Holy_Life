import Link from "next/link";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export default async function AdminForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, getUiPreferences()]);
  return (
    <AuthShell
      eyebrow={uiText(locale, "auth.adminOnly")}
      title={uiText(locale, "auth.adminResetPasswordTitle")}
      description={uiText(locale, "auth.adminResetPasswordDescription")}
      footer={<p><Link href="/admin-login">{uiText(locale, "auth.returnAdminSignIn")}</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/forgot-password" className="auth-form">
        <input name="surface" type="hidden" value="admin" />
        <label className="auth-field">
          <span>{uiText(locale, "auth.emailOrPhone")}</span>
          <input autoComplete="username" maxLength={254} name="identifier" placeholder="admin@example.com or 01XXXXXXXXX" required />
        </label>
        <button className="public-primary-button auth-submit" type="submit">{uiText(locale, "auth.sendReset")}</button>
      </AuthRedirectForm>
    </AuthShell>
  );
}
