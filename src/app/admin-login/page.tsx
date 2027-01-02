import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Crown, ShieldCheck } from "lucide-react";
import { AuthPortalSwitcher } from "@/components/auth/auth-portal-switcher";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell, type AuthHighlightItem } from "@/components/auth/auth-shell";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { DemoLoginPanel } from "@/components/auth/demo-login-panel";
import { PasswordInput } from "@/components/auth/password-input";
import { appOrigin, authConfig } from "@/lib/auth/config";
import { getDemoLoginCredentials } from "@/lib/auth/demo-credentials";
import {
  ADMIN_SURFACE_HEADER,
  doctorAppOrigin,
  isAdminSubdomainHost,
  userAppOrigin,
} from "@/lib/auth/hosts";
import { safeAdminReturnTo } from "@/lib/auth/request";
import { getCurrentSession, hasVerifiedContact, isAdminUser } from "@/lib/auth/session";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

function safeSuperAdminReturnTo(value: string | undefined): string {
  if (!value) return "/super-admin";
  const trimmed = value.trim();
  if (!trimmed.startsWith("/super-admin") || trimmed.startsWith("//")) return "/super-admin";
  return trimmed;
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; success?: string; returnTo?: string }>;
}) {
  const [params, preferences, headerStore] = await Promise.all([
    searchParams,
    getUiPreferences(),
    headers(),
  ]);
  const returnTo = safeAdminReturnTo(params.returnTo ?? null);
  const superAdminReturnTo = safeSuperAdminReturnTo(params.returnTo);
  const session = await getCurrentSession();
  const { locale } = preferences;
  const isBn = locale === "bn";
  const isAdminHost =
    headerStore.get(ADMIN_SURFACE_HEADER) === "admin" ||
    isAdminSubdomainHost(headerStore.get("x-forwarded-host") || headerStore.get("host"));
  const primaryOrigin = appOrigin();
  const userOrigin = userAppOrigin();
  const doctorOrigin = doctorAppOrigin();
  const memberLoginHref = isAdminHost
    ? userOrigin !== primaryOrigin
      ? `${userOrigin}/login`
      : `${primaryOrigin}/login`
    : "/login";
  const doctorLoginHref =
    doctorOrigin !== primaryOrigin ? `${doctorOrigin}/login` : "/doctor-login";
  const loginBasePath = isAdminHost ? "/login" : "/admin-login";

  const activeMode: "super-admin" | "staff" =
    params.mode === "staff"
      ? "staff"
      : params.mode === "super-admin"
        ? "super-admin"
        : params.returnTo?.startsWith("/admin")
          ? "staff"
          : "super-admin";

  const adminDemoAccounts = getDemoLoginCredentials("admin");
  const superAdminDemoAccounts = getDemoLoginCredentials("super-admin");

  const successMessage =
    params.success === "signed-out"
      ? isBn
        ? "আপনি সফলভাবে সাইন আউট করেছেন।"
        : "You have been signed out."
      : params.success;

  if (session) {
    if (session.user.isSuperAdmin) redirect("/super-admin");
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

  const highlights: AuthHighlightItem[] = isBn
    ? [
        {
          icon: "calendar",
          title: "অ্যাপয়েন্টমেন্ট ও কিউ",
          subtitle: "ডাক্তার শিডিউল, চেম্বার সিরিয়াল ও অনলাইন বুকিং",
        },
        {
          icon: "wallet",
          title: "ফাইন্যান্স ও লেজার",
          subtitle: "ম্যানুয়াল ভেরিফিকেশন, গেটওয়ে পেমেন্ট ও রিপোর্ট",
        },
        {
          icon: "layers",
          title: "CMS, কোর্স ও কমার্স",
          subtitle: "পাবলিক ওয়েবসাইট, অর্ডার, প্রোডাক্ট ও লার্নিং",
        },
        {
          icon: "lock",
          title: "RBAC ও অডিট ট্রেইল",
          subtitle: "রোল-ভিত্তিক পারমিশন ও সম্পূর্ণ সিকিউরিটি লগ",
        },
      ]
    : [
        {
          icon: "calendar",
          title: "Appointments & Queues",
          subtitle: "Doctor rosters, chamber serials & online triage",
        },
        {
          icon: "wallet",
          title: "Finance & Ledger",
          subtitle: "Manual verification, online gateways & settlements",
        },
        {
          icon: "layers",
          title: "CMS, Courses & Commerce",
          subtitle: "Manage website content, catalog, orders & learning",
        },
        {
          icon: "lock",
          title: "RBAC & Audit Trail",
          subtitle: "Granular permissions with immutable action logs",
        },
      ];

  const isSuperAdminMode = activeMode === "super-admin";

  const roleToggle = (
    <nav
      aria-label={isBn ? "অ্যাডমিন সাইন-ইন ধরন" : "Admin sign-in mode"}
      className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200/90 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <Link
        aria-current={isSuperAdminMode ? "page" : undefined}
        className={
          isSuperAdminMode
            ? "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white shadow-xs transition dark:bg-amber-500 dark:text-zinc-950"
            : "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-zinc-600 transition hover:bg-white/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        }
        href={`${loginBasePath}?mode=super-admin`}
      >
        <Crown className="size-3.5 shrink-0" />
        <span>{isBn ? "সুপার অ্যাডমিন" : "Super Admin"}</span>
      </Link>
      <Link
        aria-current={!isSuperAdminMode ? "page" : undefined}
        className={
          !isSuperAdminMode
            ? "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#1e1b4b] px-3 text-xs font-semibold text-white shadow-xs transition dark:bg-indigo-600"
            : "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-zinc-600 transition hover:bg-white/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        }
        href={`${loginBasePath}?mode=staff`}
      >
        <ShieldCheck className="size-3.5 shrink-0" />
        <span>{isBn ? "স্টাফ অ্যাডমিন" : "Staff Admin"}</span>
      </Link>
    </nav>
  );

  return (
    <AuthShell
      backHref={isAdminHost ? primaryOrigin : "/"}
      description={
        isSuperAdminMode
          ? uiText(locale, "auth.ownerSignInDescription")
          : uiText(locale, "auth.adminSignInDescription")
      }
      eyebrow={
        isSuperAdminMode
          ? uiText(locale, "auth.ownerOnly")
          : uiText(locale, "auth.adminOnly")
      }
      footer={
        <p>
          {uiText(locale, "auth.memberAccount")}{" "}
          {isAdminHost ? (
            <a href={memberLoginHref}>{uiText(locale, "auth.memberSignIn")}</a>
          ) : (
            <Link href="/login">{uiText(locale, "auth.memberSignIn")}</Link>
          )}
          {" · "}
          <a href={doctorLoginHref}>{isBn ? "ডাক্তার সাইন ইন" : "Doctor sign in"}</a>
        </p>
      }
      headerIcon={isSuperAdminMode ? "owner" : "admin"}
      heroBadge={
        isSuperAdminMode
          ? isBn
            ? "মালিকের কন্ট্রোল সেন্টার"
            : "Owner Control Center"
          : isBn
            ? "অপারেশনস কন্ট্রোল সেন্টার"
            : "Operations Control Center"
      }
      heroFooterTagline={
        isBn
          ? "হলি লাইফ অ্যাডমিন ও স্টাফ অপারেশনস"
          : "Holy Life Staff & Operations Governance"
      }
      heroHeadline={
        isBn
          ? "প্ল্যাটফর্মের প্রতিটি মডিউল ও টিম পরিচালনা করুন নিখুঁত নিয়ন্ত্রণে।"
          : "Run healthcare operations, commerce & teams with precision."
      }
      heroHighlights={highlights}
      heroTrustLabel={isBn ? "অডিটেড স্টাফ অথেনটিকেশন" : "Audited staff authentication"}
      portalSwitcher={<AuthPortalSwitcher active="admin" locale={locale} />}
      title={
        isSuperAdminMode
          ? uiText(locale, "auth.superAdminSignIn")
          : uiText(locale, "auth.adminSignInTitle")
      }
      variant={isSuperAdminMode ? "super-admin" : "admin"}
    >
      {roleToggle}
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {successMessage ? <AuthAlert type="success">{successMessage}</AuthAlert> : null}

      {isSuperAdminMode ? (
        <>
          <form action="/api/super-admin/login" className="space-y-4" method="post">
            <input name="returnTo" type="hidden" value={superAdminReturnTo} />
            <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>{uiText(locale, "auth.superAdminEmail")}</span>
              <input
                autoComplete="username"
                className="h-11 w-full rounded-xl border-0 bg-white px-3.5 text-sm font-normal text-zinc-900 shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.06),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.1)] outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:ring-2 focus:ring-amber-500/25 dark:bg-zinc-900/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[0px_0px_1px_1px_rgba(255,255,255,0.1)] dark:focus:ring-amber-400/30"
                maxLength={254}
                name="email"
                placeholder={uiText(locale, "auth.superAdminEmail")}
                required
                type="email"
              />
            </label>
            <PasswordInput
              autoComplete="current-password"
              label={uiText(locale, "auth.superAdminPassword")}
              name="password"
              placeholder={uiText(locale, "auth.ownerPasswordPlaceholder")}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {uiText(locale, "auth.ownerCredentialHelp")}
            </p>
            <AuthSubmitButton
              beamClassName="via-amber-400"
              className="h-11 w-full rounded-xl bg-gradient-to-br from-zinc-900 to-stone-950 text-sm font-semibold text-white hover:from-zinc-800 hover:to-stone-900"
              label={uiText(locale, "auth.openSuperAdmin")}
              pendingLabel={isBn ? "সাইন ইন হচ্ছে..." : "Signing in..."}
            />
          </form>
          {superAdminDemoAccounts.length > 0 ? (
            <DemoLoginPanel
              accounts={superAdminDemoAccounts}
              locale={locale}
              surface="super-admin"
            />
          ) : null}
        </>
      ) : (
        <>
          <AuthRedirectForm action="/api/admin/login" className="space-y-4">
            <input name="returnTo" type="hidden" value={returnTo} />
            <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <span>{uiText(locale, "auth.emailOrPhone")}</span>
              <span className="relative flex items-center">
                <ShieldCheck
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 size-4 text-indigo-600/80 dark:text-indigo-400"
                />
                <input
                  autoComplete="username"
                  className="h-11 w-full rounded-xl border-0 bg-white pl-10 pr-3.5 text-sm font-normal text-zinc-900 shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.06),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.1)] outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:ring-2 focus:ring-indigo-500/25 dark:bg-zinc-900/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:shadow-[0px_0px_1px_1px_rgba(255,255,255,0.1)] dark:focus:ring-indigo-400/30"
                  maxLength={254}
                  name="identifier"
                  placeholder="admin@example.com or 01XXXXXXXXX"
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
              <span className="text-muted-foreground">
                {uiText(locale, "auth.adminCredentialHelp")}
              </span>
              <Link
                className="shrink-0 whitespace-nowrap font-semibold text-[#4338ca] hover:underline dark:text-indigo-400"
                href="/admin-forgot-password"
              >
                {uiText(locale, "auth.forgotPassword")}
              </Link>
            </div>
            <AuthSubmitButton
              beamClassName="via-indigo-400"
              className="h-11 w-full rounded-xl bg-gradient-to-br from-[#1e1b4b] to-[#090d1b] text-sm font-semibold text-white hover:from-[#312e81] hover:to-[#111827]"
              label={uiText(locale, "auth.openAdmin")}
              pendingLabel={isBn ? "সাইন ইন হচ্ছে..." : "Signing in..."}
            />
          </AuthRedirectForm>
          {adminDemoAccounts.length > 0 ? (
            <DemoLoginPanel accounts={adminDemoAccounts} locale={locale} surface="admin" />
          ) : null}
        </>
      )}
    </AuthShell>
  );
}
