import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { DemoLoginPanel } from "@/components/auth/demo-login-panel";
import { PasswordInput } from "@/components/auth/password-input";
import { authConfig } from "@/lib/auth/config";
import { getDemoLoginCredentials } from "@/lib/auth/demo-credentials";
import { adminAppOrigin } from "@/lib/auth/hosts";
import { getCurrentSession, hasVerifiedContact, isAdminUser } from "@/lib/auth/session";
import { safeMemberReturnTo } from "@/lib/auth/request";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; returnTo?: string }>;
}) {
  const [params, preferences] = await Promise.all([searchParams, getUiPreferences()]);
  const returnTo = safeMemberReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();
  const { locale } = preferences;
  const demoAccounts = getDemoLoginCredentials("member");
  const adminLoginHref = `${adminAppOrigin()}/login`;
  const successMessage =
    params.success === "signed-out"
      ? locale === "bn"
        ? "আপনি সফলভাবে সাইন আউট করেছেন।"
        : "You have been signed out."
      : params.success;

  if (session && (!authConfig.requireVerifiedContact || hasVerifiedContact(session.user))) {
    redirect(session.user.isSuperAdmin ? "/super-admin" : isAdminUser(session.user) ? "/admin" : returnTo);
  }

  return (
    <AuthShell
      eyebrow={uiText(locale, "auth.welcomeBack")}
      title={uiText(locale, "auth.signInTitle")}
      description={uiText(locale, "auth.signInDescription")}
      footer={
        <p>
          {uiText(locale, "auth.newToHolyLife")} <Link href={`/register?returnTo=${encodeURIComponent(returnTo)}`}>{uiText(locale, "public.createAccount")}</Link>
          {" · "}<a href={adminLoginHref}>{uiText(locale, "auth.adminSignIn")}</a>
          {" · "}<Link href="/super-admin">{uiText(locale, "auth.superAdminSignIn")}</Link>
        </p>
      }
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {successMessage ? <AuthAlert type="success">{successMessage}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/login" className="space-y-4">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
          <span>{uiText(locale, "auth.emailOrPhone")}</span>
          <input
            autoComplete="username"
            className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20"
            maxLength={254}
            name="identifier"
            placeholder="name@example.com or 01XXXXXXXXX"
            required
          />
        </label>
        <PasswordInput autoComplete="current-password" label={uiText(locale, "auth.password")} name="password" placeholder={uiText(locale, "auth.enterPassword")} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">{uiText(locale, "auth.secureSession")}</span>
          <Link className="shrink-0 whitespace-nowrap font-semibold text-[#0e5849] hover:underline dark:text-emerald-400" href="/forgot-password">{uiText(locale, "auth.forgotPassword")}</Link>
        </div>
        <AuthSubmitButton
          label={uiText(locale, "public.signIn")}
          pendingLabel={locale === "bn" ? "সাইন ইন হচ্ছে..." : "Signing in..."}
        />
      </AuthRedirectForm>
      {demoAccounts.length > 0 ? <DemoLoginPanel accounts={demoAccounts} locale={locale} surface="member" /> : null}
    </AuthShell>
  );
}
