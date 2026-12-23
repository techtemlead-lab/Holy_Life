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
  const [navigation, branding, session, hidden, runtimeSettings] = await Promise.all([
    getWebsiteNavigation(),
    getWebsiteBranding(),
    getCurrentSession(),
    hiddenNavigationHrefs("PUBLIC_SITE"),
    applicationRuntimeSettings().catch(() => DEFAULT_APPLICATION_SETTINGS),
  ]);
  const accountHref = accountDestination(session);
  const cartQuantity = session ? await getCartQuantity(session.user.id) : 0;
  const localizedNavigation = navigation.header.filter((item) => !hidden.has(item.href)).map((item) => ({
    ...item,
    label: localizePublicNavigationLabel(locale, item.label),
  }));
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
          <div className="public-container flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>{runtimeSettings.announcementBannerText}</span>
            {runtimeSettings.announcementBannerCtaLabel && runtimeSettings.announcementBannerCtaHref ? (
              <Link className={bannerCtaClasses} href={runtimeSettings.announcementBannerCtaHref}>
                {runtimeSettings.announcementBannerCtaLabel}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
      <header className="public-header public-header-v20">
      {session ? <ActivityTracker surface="public" /> : null}
      <div className="public-container public-header-row-v20">
        <Link className="public-brand public-brand-v20" href="/">
          <span className="public-brand-mark-v20" aria-hidden="true">
            <HolyLifeMark size={34} src={branding.logoUrl} />
          </span>
          <span className="public-brand-wordmark"><strong>{branding.name}</strong></span>
        </Link>

        <div className="public-header-center-v20">
          <div className="public-nav-surface-v20">
            <PublicDesktopNav navigation={localizedNavigation} />
          </div>
        </div>

        <div className="public-header-actions-v20">
          <Link
            aria-label={locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
            className="public-track-shortcut"
            href="/track-order"
            title={locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
          >
            <PackageSearch className="size-4 shrink-0" />
            <span className="public-track-label">
              {locale === "bn" ? "ট্র্যাক" : "Track"}
            </span>
          </Link>

          <Link
            aria-label={`${uiText(locale, "commerce.cart")}${cartQuantity ? ` (${cartQuantity})` : ""}`}
            className="public-cart-shortcut"
            href="/cart"
          >
            <ShoppingBag className="size-4 shrink-0" />
            <span className="public-cart-label">{uiText(locale, "commerce.cart")}</span>
            {cartQuantity > 0 ? (
              <Badge
                className="public-cart-count h-5 min-w-5 justify-center rounded-full border-0 bg-[#0d9488] px-1.5 text-[10px] font-bold text-white"
              >
                {cartQuantity > 99 ? "99+" : cartQuantity}
              </Badge>
            ) : null}
          </Link>

          <div className="public-desktop-preferences">
            <PreferencesMenu locale={locale} themePreference={themePreference} />
          </div>

          <Separator
            className="hidden h-5 bg-slate-200 xl:block dark:bg-slate-800"
            orientation="vertical"
          />

          {session ? (
            <Link className="public-account-button" href={accountHref}>
              <span className="public-account-avatar" aria-hidden="true">{session.user.name.trim().charAt(0).toUpperCase()}</span>
              <span className="public-account-copy">
                <small>{uiText(locale, "public.signedIn")}</small>
                <strong>{uiText(locale, "public.myAccount")}</strong>
              </span>
              <ChevronRight className="hidden size-3.5 shrink-0 text-slate-400 xl:block" />
            </Link>
          ) : (
            <div className="public-auth-actions">
              <Link className="public-login-link" href="/login">{uiText(locale, "public.signIn")}</Link>
              <Link className="public-primary-button" href="/register">{uiText(locale, "public.createAccount")}</Link>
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
    <footer className="public-footer">
      <div className="public-container public-footer-grid">
        <div className="public-footer-brand">
          <Link className="public-brand" href="/">
            <span className="public-footer-brand-mark" aria-hidden="true"><HolyLifeMark size={34} src={branding.logoUrl} /></span>
            <span><strong>{branding.name}</strong></span>
          </Link>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {pickLocalized(locale, siteContent.footer.brandDescription)}
          </p>
          {socialLinks.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
              {socialLinks.map((social) => (
                <a
                  className="hover:text-[#0D9488] hover:underline"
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
          <div key={`footer-column-${index}`}>
            <h3>{index === 0 ? uiText(locale, "public.explore") : uiText(locale, "public.resourcesLegal")}</h3>
            {column.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}
          </div>
        ))}
        <div>
          <h3>{uiText(locale, "public.support")}</h3>
          <span>{localizeDefaultCmsText(locale, branding.address)}</span>
          <Link href={`mailto:${branding.supportEmail}`}>{branding.supportEmail}</Link>
          <Link href={`tel:${branding.supportPhone.replace(/\s/g, "")}`}>{branding.supportPhone}</Link>
          <span>{localizeDefaultCmsText(locale, branding.hours)}</span>
        </div>
      </div>
      <div className="public-container public-footer-bottom">
        <span>
          {siteContent.footer.copyrightOverride.trim()
            ? siteContent.footer.copyrightOverride
            : `© ${new Date().getFullYear()} ${branding.name}. ${uiText(locale, "public.rights")}`}
        </span>
        <div>
          <Link href="/track-order">
            {locale === "bn" ? "অর্ডার ট্র্যাক" : "Track order"}
          </Link>
          <Link href="/verify-certificate">
            {locale === "bn" ? "সার্টিফিকেট যাচাই" : "Verify certificate"}
          </Link>
          <Link href="/privacy">{uiText(locale, "public.privacy")}</Link>
          <Link href="/terms">{uiText(locale, "public.terms")}</Link>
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
    <div className="public-site">
      <PublicHeader locale={locale} themePreference={themePreference} />
      <main>{children}</main>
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
