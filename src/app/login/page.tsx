import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { AuthPortalSwitcher } from "@/components/auth/auth-portal-switcher";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { DemoLoginPanel } from "@/components/auth/demo-login-panel";
import { PasswordInput } from "@/components/auth/password-input";
import { appOrigin, authConfig } from "@/lib/auth/config";
import { getDemoLoginCredentials } from "@/lib/auth/demo-credentials";
import {
  adminAppOrigin,
  doctorAppOrigin,
  isUserSubdomainHeaders,
} from "@/lib/auth/hosts";
import { getCurrentSession, hasVerifiedContact, isAdminUser } from "@/lib/auth/session";
import { safeMemberReturnTo } from "@/lib/auth/request";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; returnTo?: string }>;
}) {
  const [params, preferences, headerStore] = await Promise.all([
    searchParams,
    getUiPreferences(),
    headers(),
  ]);
  const returnTo = safeMemberReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();
  const { locale } = preferences;
  const isBn = locale === "bn";
  const isUserHost = isUserSubdomainHeaders(headerStore);
  const primaryOrigin = appOrigin();
  const demoAccounts = getDemoLoginCredentials("member");
  const adminOrigin = adminAppOrigin();
  const adminLoginHref = `${adminOrigin}/login`;
  const superAdminLoginHref =
    adminOrigin !== primaryOrigin
      ? `${adminOrigin}/login?mode=super-admin`
      : "/admin-login?mode=super-admin";
  const doctorOrigin = doctorAppOrigin();
  const doctorLoginHref =
    doctorOrigin !== primaryOrigin ? `${doctorOrigin}/login` : "/doctor-login";
  const successMessage =
    params.success === "signed-out"
      ? isBn
        ? "আপনি সফলভাবে সাইন আউট করেছেন।"
        : "You have been signed out."
      : params.success;

  if (session && (!authConfig.requireVerifiedContact || hasVerifiedContact(session.user))) {
    redirect(
      session.user.isSuperAdmin
        ? isUserHost
          ? `${primaryOrigin}/super-admin`
          : "/super-admin"
        : isAdminUser(session.user)
          ? isUserHost
            ? `${adminAppOrigin()}/admin`
            : "/admin"
          : returnTo,
    );
  }

  return (
    <AuthShell
      backHref={isUserHost ? primaryOrigin : "/"}
      description={uiText(locale, "auth.signInDescription")}
      eyebrow={isBn ? "রোগী ও সদস্য পোর্টাল" : uiText(locale, "auth.welcomeBack")}
      footer={
        <p>
          {uiText(locale, "auth.newToHolyLife")}{" "}
          <Link href={`/register?returnTo=${encodeURIComponent(returnTo)}`}>
            {uiText(locale, "public.createAccount")}
          </Link>
          {" · "}
          <a href={adminLoginHref}>{uiText(locale, "auth.adminSignIn")}</a>
          <span className="sr-only">
            <a href={doctorLoginHref}>{isBn ? "ডাক্তার সাইন ইন" : "Doctor sign in"}</a>
          </span>
          {" · "}
          <a href={superAdminLoginHref}>{uiText(locale, "auth.superAdminSignIn")}</a>
        </p>
      }
      headerIcon="user"
      portalSwitcher={<AuthPortalSwitcher active="user" locale={locale} />}
      title={uiText(locale, "auth.signInTitle")}
      variant="user"
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {successMessage ? <AuthAlert type="success">{successMessage}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/login" className="space-y-4">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
          <span>{uiText(locale, "auth.emailOrPhone")}</span>
          <span className="relative flex items-center">
            <Mail
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 size-4 text-zinc-400 dark:text-zinc-500"
            />
            <input
              autoComplete="username"
              className="h-11 w-full rounded-xl border-0 bg-white pl-10 pr-3.5 text-sm font-normal text-zinc-900 shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.06),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.1)] outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:ring-2 focus:ring-emerald-600/20 dark:bg-zinc-900/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[0px_0px_1px_1px_rgba(255,255,255,0.1)] dark:focus:ring-emerald-400/30"
              maxLength={254}
              name="identifier"
              placeholder="name@example.com or 01XXXXXXXXX"
              required
            />
          </span>
        </label>
        <PasswordInput
          autoComplete="current-password"
          label={uiText(locale, "auth.password")}
          name="password"
          placeholder={uiText(locale, "auth.enterPassword")}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">{uiText(locale, "auth.secureSession")}</span>
          <Link
            className="shrink-0 whitespace-nowrap font-semibold text-[#0e5849] hover:underline dark:text-emerald-400"
            href="/forgot-password"
          >
            {uiText(locale, "auth.forgotPassword")}
          </Link>
        </div>
        <AuthSubmitButton
          beamClassName="via-emerald-300"
          className="h-11 w-full rounded-xl bg-gradient-to-br from-[#0e5849] to-[#08352c] text-sm font-semibold text-white hover:from-[#0b4a3d] hover:to-[#062922]"
          label={uiText(locale, "public.signIn")}
          pendingLabel={isBn ? "সাইন ইন হচ্ছে..." : "Signing in..."}
        />
      </AuthRedirectForm>
      {demoAccounts.length > 0 ? (
        <DemoLoginPanel accounts={demoAccounts} locale={locale} surface="member" />
      ) : null}
    </AuthShell>
  );
}
