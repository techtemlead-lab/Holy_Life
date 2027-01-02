import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, PackageSearch, ShoppingBag } from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { LiveChatWidget } from "@/components/chat/live-chat-widget";
import { ActivityTracker } from "@/components/layout/activity-tracker";
import { PublicDesktopNav } from "@/components/layout/public-desktop-nav";
import { PublicMobileMenu } from "@/components/layout/public-mobile-menu";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { getWebsiteBranding, getWebsiteNavigation } from "@/lib/cms/queries";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { getCartQuantity } from "@/lib/commerce/queries";
import { localizeDefaultCmsText } from "@/lib/i18n/default-cms";
import { localizePublicNavigationLabel } from "@/lib/i18n/navigation";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import type { Locale, ThemePreference } from "@/lib/i18n/config";
import { hiddenNavigationHrefs } from "@/lib/navigation/runtime";
import {
  applicationRuntimeSettings,
  DEFAULT_APPLICATION_SETTINGS,
  type AnnouncementBannerTone,
} from "@/lib/settings/runtime";

function bannerToneClasses(tone: AnnouncementBannerTone): string {
  if (tone === "warning") {
    return "bg-amber-500 text-slate-950 border-amber-600/20";
  }
  if (tone === "success") {
    return "bg-teal-700 text-white border-teal-800/30";
  }
  return "bg-emerald-800 text-white border-emerald-900/30";
}

function accountDestination(session: Awaited<ReturnType<typeof getCurrentSession>>): string {
  if (!session) return "/login";
  if (session.user.isSuperAdmin) return "/super-admin";
  if (isAdminUser(session.user)) return "/admin";
  return "/dashboard";
}

async function PublicHeader({ locale, themePreference }: { locale: Locale; themePreference: ThemePreference }) {
  const [navigation, branding, session, hidden, runtimeSettings, siteContent] = await Promise.all([
    getWebsiteNavigation(),
    getWebsiteBranding(),
    getCurrentSession(),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    applicationRuntimeSettings().catch(() => DEFAULT_APPLICATION_SETTINGS),
    getWebsiteContent(),
  ]);
  const accountHref = accountDestination(session);
  const cartQuantity = session ? await getCartQuantity(session.user.id) : 0;
  const aboutDropdownChildren = [
    {
      id: "about-holy-life",
      href: "/about",
      label: pickLocalized(
        locale,
        siteContent.aboutHolyLife.menuLabel,
        locale === "bn" ? "হলি লাইফ সম্পর্কে" : "About Holy Life",
      ),
      description: pickLocalized(locale, siteContent.aboutHolyLife.menuSubtitle),
    },
    {
      id: "meet-our-founder",
      href: "/about-dr-kawsar-ahmed",
      label: pickLocalized(
        locale,
        siteContent.meetOurFounder.menuLabel,
        locale === "bn" ? "প্রতিষ্ঠাতার সাথে পরিচিত হোন" : "Meet Our Founder",
      ),
      description: pickLocalized(locale, siteContent.meetOurFounder.menuSubtitle),
    },
  ].filter((child) => !hidden.has(child.href));

  const localizedNavigation = navigation.header
    .filter((item) => !hidden.has(item.href))
    .map((item) => {
      const resolvedLabel =
        item.href === "/services"
          ? pickLocalized(
              locale,
              siteContent.ourServices.menuLabel,
              locale === "bn" ? "আমাদের সেবাসমূহ" : item.label,
            )
          : locale === "bn" && item.labelBn?.trim()
            ? item.labelBn.trim()
            : localizePublicNavigationLabel(locale, item.label);
      return {
        ...item,
        label: resolvedLabel,
        openInNewTab: item.openInNewTab,
        ...(item.href === "/about" && aboutDropdownChildren.length > 0
          ? { children: aboutDropdownChildren }
          : {}),
      };
    });

  if (
    !hidden.has("/programs") &&
    !localizedNavigation.some((item) => item.href === "/programs")
  ) {
    const programsItem = {
      id: "auto-programs-nav",
      href: "/programs",
      label: locale === "bn" ? "প্রোগ্রাম" : "Programs",
      openInNewTab: false,
    };
    const coursesIndex = localizedNavigation.findIndex((item) => item.href === "/courses");
    if (coursesIndex >= 0) {
      localizedNavigation.splice(coursesIndex + 1, 0, programsItem);
    } else {
      localizedNavigation.push(programsItem);
    }
  }
  const showBanner =
    runtimeSettings.announcementBannerEnabled &&
    runtimeSettings.announcementBannerText.trim().length > 0;
  const bannerCtaClasses =
    runtimeSettings.announcementBannerTone === "warning"
      ? "inline-flex items-center rounded-full bg-slate-950/90 px-3 py-0.5 text-xs font-semibold !text-white transition hover:bg-slate-950"
      : "inline-flex items-center rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold !text-white transition hover:bg-white/30";

  return (
    <>
      {showBanner ? (
        <div
          className={`w-full border-b px-4 py-2 text-center text-xs font-medium sm:text-sm ${bannerToneClasses(runtimeSettings.announcementBannerTone)}`}
          data-public-announcement-banner="true"
          role="region"
          aria-label="Platform announcement"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 sm:px-6 lg:px-8">
            <span>{runtimeSettings.announcementBannerText}</span>
            {runtimeSettings.announcementBannerCtaLabel && runtimeSettings.announcementBannerCtaHref ? (
              <Link className={bannerCtaClasses} href={runtimeSettings.announcementBannerCtaHref}>
                {runtimeSettings.announcementBannerCtaLabel}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        {session ? <ActivityTracker surface="public" /> : null}
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            className="inline-flex shrink-0 items-center gap-2.5 text-foreground no-underline"
            href="/"
          >
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-700/15 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-950/50"
              aria-hidden="true"
            >
              <HolyLifeMark size={34} src={branding.logoUrl} />
            </span>
            <span className="whitespace-nowrap">
              <strong className="text-[15.5px] font-bold tracking-tight text-foreground sm:text-base">
                {branding.name}
              </strong>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 items-center justify-center xl:flex">
            <div className="inline-flex max-w-full items-center overflow-x-auto rounded-full border border-border/80 bg-card/90 p-1 shadow-2xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <PublicDesktopNav navigation={localizedNavigation} />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              aria-label={locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
              className="inline-flex size-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground transition-colors hover:bg-secondary 2xl:h-9 2xl:w-auto 2xl:px-3"
              href="/track-order"
              title={locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
            >
              <PackageSearch className="size-4 shrink-0" />
              <span className="hidden 2xl:inline">
                {locale === "bn" ? "ট্র্যাক" : "Track"}
              </span>
            </Link>

            <Link
              aria-label={`${uiText(locale, "commerce.cart")}${cartQuantity ? ` (${cartQuantity})` : ""}`}
              className="relative inline-flex size-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground transition-colors hover:bg-secondary 2xl:h-9 2xl:w-auto 2xl:px-3"
              href="/cart"
            >
              <ShoppingBag className="size-4 shrink-0" />
              <span className="hidden 2xl:inline">{uiText(locale, "commerce.cart")}</span>
              {cartQuantity > 0 ? (
                <Badge
                  className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-background bg-[#0d9488] px-1 text-[10px] font-bold leading-none text-white"
                >
                  {cartQuantity > 99 ? "99+" : cartQuantity}
                </Badge>
              ) : null}
            </Link>

            <div className="hidden xl:inline-flex">
              <PreferencesMenu locale={locale} themePreference={themePreference} />
            </div>

            <Separator
              className="hidden h-5 bg-slate-200 2xl:block dark:bg-slate-800"
              orientation="vertical"
            />

            {session ? (
              <Link
                aria-label={uiText(locale, "public.myAccount")}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-border bg-card p-0.5 text-foreground transition-colors hover:bg-secondary 2xl:pr-2.5"
                href={accountHref}
              >
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0e5849] text-xs font-bold text-white"
                  aria-hidden="true"
                >
                  {session.user.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="hidden min-w-0 leading-tight 2xl:flex 2xl:flex-col">
                  <small className="text-[10px] text-muted-foreground">{uiText(locale, "public.signedIn")}</small>
                  <strong className="text-xs font-semibold text-foreground">{uiText(locale, "public.myAccount")}</strong>
                </span>
                <ChevronRight className="hidden size-3.5 shrink-0 text-slate-400 2xl:block" />
              </Link>
            ) : (
              <div className="hidden items-center gap-2 xl:flex">
                <Link
                  className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3 text-[13.5px] font-semibold text-foreground transition-colors hover:bg-secondary"
                  href="/login"
                >
                  {uiText(locale, "public.signIn")}
                </Link>
                <Link
                  className="public-primary-button whitespace-nowrap rounded-full px-4 text-[13.5px]"
                  href="/register"
                >
                  {uiText(locale, "public.createAccount")}
                </Link>
              </div>
            )}

            <PublicMobileMenu
              accountHref={accountHref}
              brandLogoUrl={branding.logoUrl}
              brandName={branding.name}
              locale={locale}
              navigation={localizedNavigation}
              signedIn={Boolean(session)}
              themePreference={themePreference}
              userName={session?.user.name}
            />
          </div>
        </div>
      </header>
    </>
  );
}

async function PublicFooter({ locale }: { locale: Locale }) {
  const [navigation, branding, hidden, siteContent] = await Promise.all([
    getWebsiteNavigation(),
    getWebsiteBranding(),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    getWebsiteContent(),
  ]);
  const localizedFooter = navigation.footer.filter((item) => !hidden.has(item.href)).map((item) => ({
    ...item,
    label: localizePublicNavigationLabel(locale, item.label),
  }));
  const columns = [localizedFooter.slice(0, 5), localizedFooter.slice(5)];
  const socialLinks = [
    { label: "Facebook", href: siteContent.footer.facebookUrl },
    { label: "YouTube", href: siteContent.footer.youtubeUrl },
    { label: "Instagram", href: siteContent.footer.instagramUrl },
    { label: "LinkedIn", href: siteContent.footer.linkedinUrl },
  ].filter((link) => Boolean(link.href));

  return (
    <footer className="border-t border-emerald-700/20 bg-card text-foreground">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.35fr_repeat(3,minmax(0,1fr))] lg:px-8 lg:py-14">
        <div className="min-w-0">
          <Link className="inline-flex items-center gap-2.5 text-foreground no-underline" href="/">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-700/15 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-950/50"
              aria-hidden="true"
            >
              <HolyLifeMark size={34} src={branding.logoUrl} />
            </span>
            <strong className="text-base font-bold tracking-tight">{branding.name}</strong>
          </Link>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">
            {pickLocalized(locale, siteContent.footer.brandDescription)}
          </p>
          {socialLinks.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
              {socialLinks.map((social) => (
                <a
                  className="transition-colors hover:text-[#0D9488] hover:underline"
                  href={social.href}
                  key={social.label}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {social.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
        {columns.map((column, index) => (
          <div className="flex flex-col gap-2.5" key={`footer-column-${index}`}>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-foreground">
              {index === 0 ? uiText(locale, "public.explore") : uiText(locale, "public.resourcesLegal")}
            </h3>
            {column.map((item) => (
              <Link
                className="text-sm text-muted-foreground transition-colors hover:text-[#0e5849] dark:hover:text-emerald-300"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ))}
        <div className="flex flex-col gap-2.5 text-sm text-muted-foreground">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-foreground">
            {uiText(locale, "public.support")}
          </h3>
          <span>{localizeDefaultCmsText(locale, branding.address)}</span>
          <Link className="transition-colors hover:text-[#0e5849] dark:hover:text-emerald-300" href={`mailto:${branding.supportEmail}`}>
            {branding.supportEmail}
          </Link>
          <Link className="transition-colors hover:text-[#0e5849] dark:hover:text-emerald-300" href={`tel:${branding.supportPhone.replace(/\s/g, "")}`}>
            {branding.supportPhone}
          </Link>
          <span>{localizeDefaultCmsText(locale, branding.hours)}</span>
        </div>
      </div>
      <div className="border-t border-border/70">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>
            {siteContent.footer.copyrightOverride.trim()
              ? siteContent.footer.copyrightOverride
              : `© ${new Date().getFullYear()} ${branding.name}. ${uiText(locale, "public.rights")}`}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link className="transition-colors hover:text-foreground" href="/track-order">
              {locale === "bn" ? "অর্ডার ট্র্যাক" : "Track order"}
            </Link>
            <Link className="transition-colors hover:text-foreground" href="/verify-certificate">
              {locale === "bn" ? "সার্টিফিকেট যাচাই" : "Verify certificate"}
            </Link>
            <Link className="transition-colors hover:text-foreground" href="/privacy">
              {uiText(locale, "public.privacy")}
            </Link>
            <Link className="transition-colors hover:text-foreground" href="/terms">
              {uiText(locale, "public.terms")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export async function PublicShell({ children }: { children: ReactNode }) {
  const [{ locale, themePreference }, branding, session] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding(),
    getCurrentSession().catch(() => null),
  ]);
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader locale={locale} themePreference={themePreference} />
      <main className="flex-1">{children}</main>
      <PublicFooter locale={locale} />
      <LiveChatWidget
        brandName={branding.name}
        locale={locale}
        user={
          session && !session.user.isSuperAdmin && !isAdminUser(session.user)
            ? {
                name: session.user.name,
                email: session.user.email,
                phone: session.user.phone,
              }
            : null
        }
      />
    </div>
  );
}
