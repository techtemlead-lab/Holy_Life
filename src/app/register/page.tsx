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
      <AuthRedirectForm action="/api/auth/register" className="space-y-4">
        <input name="returnTo" type="hidden" value={returnTo} />
        <div aria-hidden="true" className="sr-only">
          <label htmlFor="reg-website">Website</label>
          <input autoComplete="off" id="reg-website" name="website" tabIndex={-1} type="text" />
        </div>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
          <span>{uiText(locale, "auth.fullName")}</span>
          <input autoComplete="name" className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20" maxLength={100} minLength={2} name="name" placeholder={uiText(locale, "auth.yourFullName")} required />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
            <span>{uiText(locale, "auth.username")}</span>
            <input autoComplete="username" className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20" maxLength={40} minLength={2} name="username" placeholder={locale === "bn" ? "username (যেমন: rahim24)" : "username (e.g. rahim24)"} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
            <span>{uiText(locale, "auth.emailAddress")}</span>
            <input
              autoComplete="email"
              className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20"
              maxLength={254}
              name="email"
              placeholder="name@example.com"
              type="email"
            />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
          <span>{uiText(locale, "auth.mobileNumberOptional")}</span>
          <input autoComplete="tel" className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal text-foreground outline-none transition placeholder:font-normal placeholder:text-muted-foreground/85 focus:border-ring focus:ring-2 focus:ring-ring/20" inputMode="tel" maxLength={14} name="phone" placeholder={locale === "bn" ? "01XXXXXXXXX (ঐচ্ছিক)" : "01XXXXXXXXX (Optional)"} />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">{uiText(locale, "auth.contactHelp")}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PasswordInput autoComplete="new-password" label={uiText(locale, "auth.password")} name="password" />
          <PasswordInput autoComplete="new-password" label={uiText(locale, "auth.confirmPassword")} name="confirmPassword" />
        </div>
        <PasswordRequirements />
        <button className="public-primary-button h-11 w-full rounded-xl text-sm" type="submit">{uiText(locale, "public.createAccount")}</button>
      </AuthRedirectForm>
    </AuthShell>
  );
}
