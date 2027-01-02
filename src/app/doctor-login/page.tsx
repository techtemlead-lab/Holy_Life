import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Stethoscope } from "lucide-react";
import { AuthPortalSwitcher } from "@/components/auth/auth-portal-switcher";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell, type AuthHighlightItem } from "@/components/auth/auth-shell";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { DemoLoginPanel } from "@/components/auth/demo-login-panel";
import { PasswordInput } from "@/components/auth/password-input";
import { appOrigin, authConfig } from "@/lib/auth/config";
import { getDemoLoginCredentials } from "@/lib/auth/demo-credentials";
import {
  adminAppOrigin,
  isDoctorSubdomainHeaders,
  userAppOrigin,
} from "@/lib/auth/hosts";
import { safeAdminReturnTo } from "@/lib/auth/request";
import {
  getCurrentSession,
  hasVerifiedContact,
  isAdminUser,
  isDoctorUser,
} from "@/lib/auth/session";
import { getUiPreferences } from "@/lib/i18n/server";

export default async function DoctorLoginPage({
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
  const isBn = locale === "bn";
  const isDoctorHost = isDoctorSubdomainHeaders(headerStore);
  const primaryOrigin = appOrigin();
  const userOrigin = userAppOrigin();
  const adminOrigin = adminAppOrigin();
  const demoAccounts = getDemoLoginCredentials("doctor");

  const memberLoginHref = userOrigin !== primaryOrigin ? `${userOrigin}/login` : "/login";
  const adminLoginHref = adminOrigin !== primaryOrigin ? `${adminOrigin}/login` : "/admin-login";
  const superAdminLoginHref =
    adminOrigin !== primaryOrigin
      ? `${adminOrigin}/login?mode=super-admin`
      : "/admin-login?mode=super-admin";
  const superAdminHref = isDoctorHost ? `${primaryOrigin}/super-admin` : "/super-admin";
  const forgotHref = isDoctorHost ? "/forgot-password" : "/admin-forgot-password";

  const successMessage =
    params.success === "signed-out"
      ? isBn
        ? "আপনি সফলভাবে সাইন আউট করেছেন।"
        : "You have been signed out."
      : params.success;

  if (session) {
    if (session.user.isSuperAdmin) redirect(superAdminHref);
    if (!isDoctorUser(session.user) && !isAdminUser(session.user)) {
      const target =
        userOrigin !== primaryOrigin
          ? `${userOrigin}/dashboard?error=doctor-access-required`
          : "/dashboard?error=doctor-access-required";
      redirect(target);
    }
    if (authConfig.requireVerifiedContact && !hasVerifiedContact(session.user)) {
      redirect(`/verify?returnTo=${encodeURIComponent(returnTo)}`);
    }
    redirect(returnTo);
  }

  const highlights: AuthHighlightItem[] = isBn
    ? [
        {
          icon: "video",
          title: "লাইভ কনসালটেশন কিউ",
          subtitle: "অনলাইন ভিডিও, Zoom, Meet, WhatsApp ও চেম্বার সিরিয়াল",
        },
        {
          icon: "file-text",
          title: "ই-প্রেসক্রিপশন",
          subtitle: "ড্রাফট, রিভিশন ও ডিজিটাল স্বাক্ষরিত প্রেসক্রিপশন",
        },
        {
          icon: "activity",
          title: "ক্লিনিক্যাল চার্ট",
          subtitle: "রোগীর ইতিহাস, ভাইটালস ও ফলো-আপ ট্র্যাকিং",
        },
        {
          icon: "wallet",
          title: "শিডিউল ও ওয়ালেট",
          subtitle: "সময়সূচি নিয়ন্ত্রণ, ফি রিকনসিলিয়েশন ও আর্নিংস",
        },
      ]
    : [
        {
          icon: "video",
          title: "Live Consultation Queue",
          subtitle: "In-app video, Zoom, Meet, WhatsApp & chamber serials",
        },
        {
          icon: "file-text",
          title: "E-Prescriptions",
          subtitle: "Fast medicine library, templates & signed PDF Rx",
        },
        {
          icon: "activity",
          title: "Clinical Charts",
          subtitle: "Patient history, vitals, allergies & follow-up notes",
        },
        {
          icon: "wallet",
          title: "Schedule & Wallet",
          subtitle: "Manage availability slots, fees & earnings ledger",
        },
      ];

  return (
    <AuthShell
      backHref={isDoctorHost ? primaryOrigin : "/"}
      description={
        isBn
          ? "ডাক্তারদের নির্ধারিত কনসালটেশন, রোগীর চার্ট ও প্রেসক্রিপশন পোর্টালে সাইন ইন করুন।"
          : "Sign in to your clinical workspace for consultations, charts, and e-prescriptions."
      }
      eyebrow={isBn ? "ক্লিনিক্যাল স্পেশালিস্ট পোর্টাল" : "Clinical Specialist Portal"}
      footer={
        <p>
          {isBn ? "সদস্য অ্যাকাউন্ট?" : "Patient account?"}{" "}
          <a href={memberLoginHref}>{isBn ? "ইউজার সাইন ইন" : "User sign in"}</a>
          {" · "}
          <a href={adminLoginHref}>{isBn ? "অ্যাডমিন সাইন ইন" : "Admin sign in"}</a>
          {" · "}
          <a href={superAdminLoginHref}>{isBn ? "সুপার অ্যাডমিন" : "Super Admin"}</a>
        </p>
      }
      headerIcon="doctor"
      heroBadge={isBn ? "অনুমোদিত চিকিৎসক প্যানেল" : "Verified Physician Workspace"}
      heroFooterTagline={
        isBn
          ? "হলি লাইফ ক্লিনিক্যাল কনসালটেশন নেটওয়ার্ক"
          : "Holy Life Clinical Consultation Network"
      }
      heroHeadline={
        isBn
          ? "রোগীর সেবা, ভিডিও কনসালটেশন ও প্রেসক্রিপশন—একই সুরক্ষিত ডেস্কে।"
          : "Patient care, online consultations & prescriptions—unified."
      }
      heroHighlights={highlights}
      heroTrustLabel={isBn ? "রোল-স্কোপড ক্লিনিক্যাল অ্যাক্সেস" : "Scoped clinical access"}
      portalSwitcher={<AuthPortalSwitcher active="doctor" locale={locale} />}
      title={isBn ? "ডাক্তার সাইন ইন" : "Doctor sign in"}
      variant="doctor"
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {successMessage ? <AuthAlert type="success">{successMessage}</AuthAlert> : null}
      <AuthRedirectForm action="/api/doctor/login" className="space-y-4">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
          <span>{isBn ? "ডাক্তার ইমেইল বা মোবাইল" : "Doctor email or phone"}</span>
          <span className="relative flex items-center">
            <Stethoscope
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 size-4 text-sky-600/80 dark:text-sky-400"
            />
            <input
              autoComplete="username"
              className="h-11 w-full rounded-xl border-0 bg-white pl-10 pr-3.5 text-sm font-normal text-zinc-900 shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.06),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.1)] outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:ring-2 focus:ring-sky-500/25 dark:bg-zinc-900/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[0px_0px_1px_1px_rgba(255,255,255,0.1)] dark:focus:ring-sky-400/30"
              maxLength={254}
              name="identifier"
              placeholder="doctor@holylife.com or 01XXXXXXXXX"
              required
            />
          </span>
        </label>
        <PasswordInput
          autoComplete="current-password"
          label={isBn ? "পাসওয়ার্ড" : "Password"}
          name="password"
          placeholder={isBn ? "আপনার পাসওয়ার্ড লিখুন" : "Enter your password"}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            {isBn
              ? "অ্যাক্সেস সমস্যায় হাসপাতাল অ্যাডমিনের সাথে যোগাযোগ করুন।"
              : "Issued by hospital administration."}
          </span>
          <Link
            className="shrink-0 whitespace-nowrap font-semibold text-[#0369a1] hover:underline dark:text-sky-400"
            href={forgotHref}
          >
            {isBn ? "পাসওয়ার্ড ভুলে গেছেন?" : "Forgot password?"}
          </Link>
        </div>
        <AuthSubmitButton
          beamClassName="via-cyan-300"
          className="h-11 w-full rounded-xl bg-gradient-to-br from-[#0369a1] to-[#082f49] text-sm font-semibold text-white hover:from-[#0284c7] hover:to-[#0c4a6e]"
          label={isBn ? "ডাক্তার প্যানেল খুলুন" : "Open Doctor Workspace"}
          pendingLabel={isBn ? "সাইন ইন হচ্ছে..." : "Signing in..."}
        />
      </AuthRedirectForm>
      {demoAccounts.length > 0 ? (
        <DemoLoginPanel accounts={demoAccounts} locale={locale} surface="doctor" />
      ) : null}
    </AuthShell>
  );
}
