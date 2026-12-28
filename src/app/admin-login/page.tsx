import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { DemoLoginPanel } from "@/components/auth/demo-login-panel";
import { PasswordInput } from "@/components/auth/password-input";
import { appOrigin, authConfig } from "@/lib/auth/config";
import { getDemoLoginCredentials } from "@/lib/auth/demo-credentials";
import { ADMIN_SURFACE_HEADER, isAdminSubdomainHost } from "@/lib/auth/hosts";
import { safeAdminReturnTo } from "@/lib/auth/request";
import { getCurrentSession, hasVerifiedContact, isAdminUser } from "@/lib/auth/session";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; returnTo?: string }>;
}) {
  const [params, preferences, headerStore] = await Promise.all([
    searchParams,
    getUiPreferences(),
    headers(),
  ]);
  const returnTo = safeAdminReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();
  const { locale } = preferences;
  const demoAccounts = getDemoLoginCredentials("admin");
  const isAdminHost =
    headerStore.get(ADMIN_SURFACE_HEADER) === "admin" ||
    isAdminSubdomainHost(headerStore.get("x-forwarded-host") || headerStore.get("host"));
  const primaryOrigin = appOrigin();
  const memberLoginHref = isAdminHost ? `${primaryOrigin}/login` : "/login";
  const superAdminHref = isAdminHost ? `${primaryOrigin}/super-admin` : "/super-admin";
  const successMessage =
    params.success === "signed-out"
      ? locale === "bn"
        ? "আপনি সফলভাবে সাইন আউট করেছেন।"
        : "You have been signed out."
      : params.success;

  if (session) {
    if (session.user.isSuperAdmin) redirect(superAdminHref);
    if (!isAdminUser(session.user)) {
      redirect(
        isAdminHost
          ? `${primaryOrigin}/dashboard?error=admin-access-required`
          : "/dashboard?error=admin-access-required",
      );
    }
    if (authConfig.requireVerifiedContact && !hasVerifiedContact(session.user)) {
      redirect(`/verify?returnTo=${encodeURIComponent(returnTo)}`);
    }
    redirect(returnTo);
  }

  return (
    <AuthShell
      eyebrow={uiText(locale, "auth.adminOnly")}
      title={uiText(locale, "auth.adminSignInTitle")}
      description={uiText(locale, "auth.adminSignInDescription")}
      footer={
        <p>
          {uiText(locale, "auth.memberAccount")}{" "}
          {isAdminHost ? (
            <a href={memberLoginHref}>{uiText(locale, "auth.memberSignIn")}</a>
          ) : (
            <Link href="/login">{uiText(locale, "auth.memberSignIn")}</Link>
          )}
          {" · "}
          {isAdminHost ? (
            <a href={superAdminHref}>{uiText(locale, "auth.superAdminSignIn")}</a>
          ) : (
            <Link href="/super-admin">{uiText(locale, "auth.superAdminSignIn")}</Link>
          )}
        </p>
      }
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {successMessage ? <AuthAlert type="success">{successMessage}</AuthAlert> : null}
      <AuthRedirectForm action="/api/admin/login" className="space-y-4">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
          <span>{uiText(locale, "auth.emailOrPhone")}</span>
          <input autoComplete="username" className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20" maxLength={254} name="identifier" placeholder="admin@example.com or 01XXXXXXXXX" required />
        </label>
        <PasswordInput autoComplete="current-password" label={uiText(locale, "auth.password")} name="password" placeholder={uiText(locale, "auth.enterPassword")} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">{uiText(locale, "auth.adminCredentialHelp")}</span>
          <Link className="shrink-0 whitespace-nowrap font-semibold text-[#0e5849] hover:underline dark:text-emerald-400" href="/admin-forgot-password">{uiText(locale, "auth.forgotPassword")}</Link>
        </div>
        <AuthSubmitButton
          label={uiText(locale, "auth.openAdmin")}
          pendingLabel={locale === "bn" ? "সাইন ইন হচ্ছে..." : "Signing in..."}
        />
      </AuthRedirectForm>
      {demoAccounts.length > 0 ? <DemoLoginPanel accounts={demoAccounts} locale={locale} surface="admin" /> : null}
    </AuthShell>
  );
}
