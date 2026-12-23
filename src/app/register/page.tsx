import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell, PasswordRequirements } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { getCurrentSession } from "@/lib/auth/session";
import { safeReturnTo } from "@/lib/auth/request";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const [params, preferences, runtimeSettings] = await Promise.all([searchParams, getUiPreferences(), applicationRuntimeSettings()]);
  const returnTo = safeReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();
  const { locale } = preferences;
  if (session) redirect("/dashboard");

  if (!runtimeSettings.memberRegistrationEnabled) {
    return (
      <AuthShell
        eyebrow={uiText(locale, "auth.createAccountEyebrow")}
        title={uiText(locale, "auth.joinHolyLife")}
        description={locale === "bn" ? "নতুন সদস্য নিবন্ধন বর্তমানে বন্ধ আছে। বিদ্যমান অ্যাকাউন্ট দিয়ে সাইন ইন করুন।" : "New member registration is currently disabled. Sign in with an existing account."}
        footer={<p><Link href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>{uiText(locale, "public.signIn")}</Link></p>}
      >
        <AuthAlert type="error">{locale === "bn" ? "নতুন অ্যাকাউন্ট তৈরি সাময়িকভাবে বন্ধ।" : "New account creation is temporarily unavailable."}</AuthAlert>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow={uiText(locale, "auth.createAccountEyebrow")}
      title={uiText(locale, "auth.joinHolyLife")}
      description={uiText(locale, "auth.registerDescription")}
      footer={<p>{uiText(locale, "auth.alreadyRegistered")} <Link href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>{uiText(locale, "public.signIn")}</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/register" className="auth-form">
        <input name="returnTo" type="hidden" value={returnTo} />
        <div aria-hidden="true" className="sr-only">
          <label htmlFor="reg-website">Website</label>
          <input autoComplete="off" id="reg-website" name="website" tabIndex={-1} type="text" />
        </div>
        <label className="auth-field">
          <span>{uiText(locale, "auth.fullName")}</span>
          <input autoComplete="name" maxLength={100} minLength={2} name="name" placeholder={uiText(locale, "auth.yourFullName")} required />
        </label>
        <div className="auth-field-grid">
          <label className="auth-field">
            <span>{uiText(locale, "auth.mobileNumber")}</span>
            <input autoComplete="tel" inputMode="tel" maxLength={14} name="phone" placeholder="01XXXXXXXXX" required />
          </label>
          <label className="auth-field">
            <span>{uiText(locale, "auth.emailAddressOptional")}</span>
            <input
              autoComplete="email"
              maxLength={254}
              name="email"
              placeholder={locale === "bn" ? "name@example.com (ঐচ্ছিক)" : "name@example.com (Optional)"}
              type="email"
            />
          </label>
        </div>
        <p className="auth-field-help">{uiText(locale, "auth.contactHelp")}</p>
        <div className="auth-field-grid">
          <PasswordInput autoComplete="new-password" label={uiText(locale, "auth.password")} name="password" />
          <PasswordInput autoComplete="new-password" label={uiText(locale, "auth.confirmPassword")} name="confirmPassword" />
        </div>
        <PasswordRequirements />
        <button className="public-primary-button auth-submit" type="submit">{uiText(locale, "public.createAccount")}</button>
      </AuthRedirectForm>
    </AuthShell>
  );
}
