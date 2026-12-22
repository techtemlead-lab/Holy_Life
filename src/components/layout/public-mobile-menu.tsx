"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, PackageSearch, X } from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import { Separator } from "@/components/ui/separator";
import { uiText } from "@/lib/i18n/dictionary";
import type { Locale, ThemePreference } from "@/lib/i18n/config";

type PublicNavItem = {
  href: string;
  label: string;
};

const emptySubscribe = () => () => {};

export function PublicMobileMenu({
  navigation,
  accountHref,
  signedIn,
  userName,
  locale,
  themePreference,
  brandName = "Holy Life",
  brandLogoUrl,
}: {
  navigation: PublicNavItem[];
  accountHref: string;
  signedIn: boolean;
  userName?: string;
  locale: Locale;
  themePreference: ThemePreference;
  brandName?: string;
  brandLogoUrl?: string;
}) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const openedAtRef = useRef(0);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const open = openPath === pathname;
  const close = () => setOpenPath(null);

  const toggleMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!open) {
      openedAtRef.current = Date.now();
    }
    setOpenPath((current) => (current === pathname ? null : pathname));
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (Date.now() - openedAtRef.current < 250) return;
    close();
  };

  useEffect(() => {
    if (!open) return;
    const previous = document.documentElement.style.overflowY;
    document.documentElement.style.overflowY = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflowY = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const drawerContent = (
    <>
      <button
        aria-label={`${uiText(locale, "common.close")} navigation`}
        className={`public-mobile-backdrop ${open ? "is-visible" : ""}`}
        onClick={handleBackdropClick}
        tabIndex={open ? 0 : -1}
        type="button"
      />

      <aside
        aria-hidden={!open}
        aria-modal="true"
        className={`public-mobile-drawer ${open ? "is-open" : ""}`}
        id="public-mobile-drawer"
        inert={!open ? true : undefined}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="public-mobile-drawer-head">
          <div className="public-mobile-brand">
            <HolyLifeMark size={34} src={brandLogoUrl} />
            <strong>{brandName}</strong>
          </div>
          <button
            aria-label={`${uiText(locale, "common.close")} navigation`}
            className="icon-button"
            onClick={close}
            type="button"
          >
            <X className="size-5" />
          </button>
        </div>

        <Separator className="bg-slate-200 dark:bg-slate-800" />

        <nav className="public-mobile-links" aria-label="Mobile public navigation">
          {navigation.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={active ? "is-active" : undefined}
                href={item.href}
                key={item.href}
                onClick={close}
              >
                <span>{item.label}</span>
                <ChevronRight className="size-4 opacity-60" />
              </Link>
            );
          })}
          <Link
            aria-current={pathname === "/track-order" ? "page" : undefined}
            className={pathname === "/track-order" ? "is-active" : undefined}
            href="/track-order"
            onClick={close}
          >
            <span className="inline-flex items-center gap-2">
              <PackageSearch className="size-4 shrink-0 text-[#0e5849]" />
              <span>{locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}</span>
            </span>
            <ChevronRight className="size-4 opacity-60" />
          </Link>
        </nav>

        <Separator className="bg-slate-200 dark:bg-slate-800" />

        <div className="public-mobile-preferences">
          <PreferencesMenu locale={locale} placement="mobile" themePreference={themePreference} />
        </div>

        <div className="public-mobile-account">
          {signedIn ? (
            <Link className="public-mobile-account-card" href={accountHref} onClick={close}>
              <span className="public-account-avatar" aria-hidden="true">
                {(userName ?? "H").trim().charAt(0).toUpperCase()}
              </span>
              <span>
                <strong>{userName ?? "Holy Life member"}</strong>
              </span>
              <ChevronRight className="size-4 opacity-60" />
            </Link>
          ) : (
            <div className="public-mobile-auth-actions">
              <Link className="public-secondary-button" href="/login" onClick={close}>
                {uiText(locale, "public.signIn")}
              </Link>
              <Link className="public-primary-button" href="/register" onClick={close}>
                {uiText(locale, "public.createAccount")}
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );

  return (
    <div className="public-mobile-menu-wrap">
      <button
        aria-controls="public-mobile-drawer"
        aria-expanded={open}
        aria-label={
          open
            ? `${uiText(locale, "common.close")} navigation`
            : `${uiText(locale, "common.open")} navigation`
        }
        className="public-mobile-menu-button"
        onClick={toggleMenu}
        type="button"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>

      {mounted ? createPortal(drawerContent, document.body) : null}
    </div>
  );
}
