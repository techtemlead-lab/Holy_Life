import Link from "next/link";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, getUiPreferences()]);
  return (
    <AuthShell
      eyebrow={uiText(locale, "auth.accountRecovery")}
      title={uiText(locale, "auth.resetPasswordTitle")}
      description={uiText(locale, "auth.resetPasswordDescription")}
      footer={<p>{uiText(locale, "auth.rememberedPassword")} <Link href="/login">{uiText(locale, "auth.returnSignIn")}</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/forgot-password" className="space-y-4">
        <input name="surface" type="hidden" value="member" />
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
          <span>{uiText(locale, "auth.emailOrPhone")}</span>
          <input autoComplete="username" className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20" maxLength={254} name="identifier" placeholder="name@example.com or 01XXXXXXXXX" required />
        </label>
        <button className="public-primary-button h-11 w-full rounded-xl text-sm" type="submit">{uiText(locale, "auth.sendReset")}</button>
      </AuthRedirectForm>
    </AuthShell>
  );
}
