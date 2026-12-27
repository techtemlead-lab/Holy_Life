"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, ExternalLink, Menu, PackageSearch, X } from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import { Separator } from "@/components/ui/separator";
import { uiText } from "@/lib/i18n/dictionary";
import type { Locale, ThemePreference } from "@/lib/i18n/config";

type PublicNavItem = {
  id?: string;
  href: string;
  label: string;
  openInNewTab?: boolean;
  children?: Array<{
    id?: string;
    href: string;
    label: string;
    description?: string;
    openInNewTab?: boolean;
  }>;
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
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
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
        className={`fixed inset-0 z-[100] bg-black/45 backdrop-blur-[2px] transition-opacity duration-200 ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={handleBackdropClick}
        tabIndex={open ? 0 : -1}
        type="button"
      />

      <aside
        aria-hidden={!open}
        aria-modal="true"
        className={`fixed inset-y-0 right-0 z-[110] flex w-[min(320px,88vw)] flex-col overflow-y-auto border-l border-border bg-card text-foreground shadow-2xl transition-transform duration-200 ease-out ${
          open ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
        id="public-mobile-drawer"
        inert={!open ? true : undefined}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5 text-sm font-bold text-foreground">
            <HolyLifeMark size={34} src={brandLogoUrl} />
            <strong>{brandName}</strong>
          </div>
          <button
            aria-label={`${uiText(locale, "common.close")} navigation`}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            onClick={close}
            type="button"
          >
            <X className="size-5" />
          </button>
        </div>

        <Separator className="bg-border" />

        <nav className="flex flex-1 flex-col gap-1 p-3" aria-label="Mobile public navigation">
          {navigation.map((item, index) => {
            const key = item.id ?? `${item.href}-${index}`;
            if (item.children && item.children.length > 0) {
              const groupExpanded = !collapsedGroups[key];
              const groupActive =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === "/about" && pathname === "/meet-our-founder") ||
                item.children.some(
                  (child) =>
                    !child.href.startsWith("https://") &&
                    (pathname === child.href || pathname.startsWith(`${child.href}/`)),
                );
              return (
                <div className="space-y-1" key={key}>
                  <button
                    aria-expanded={groupExpanded}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      groupActive
                        ? "bg-emerald-50/70 font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "text-foreground hover:bg-secondary"
                    }`}
                    onClick={() =>
                      setCollapsedGroups((prev) => ({ ...prev, [key]: groupExpanded }))
                    }
                    type="button"
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-4 opacity-70 transition-transform duration-150 ${
                        groupExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {groupExpanded ? (
                    <div className="ml-3 space-y-1 border-l border-emerald-200/80 pl-2.5 dark:border-emerald-900">
                      {item.children.map((child, childIndex) => {
                        const childExternal = Boolean(
                          child.openInNewTab || child.href.startsWith("https://"),
                        );
                        const childActive =
                          !childExternal &&
                          (pathname === child.href ||
                            pathname.startsWith(`${child.href}/`) ||
                            (child.href === "/about-dr-kawsar-ahmed" &&
                              pathname === "/meet-our-founder"));
                        const childClassName = `flex items-center justify-between rounded-xl px-3 py-2 text-[13px] transition-colors ${
                          childActive
                            ? "bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`;
                        const childKey = child.id ?? `${child.href}-${childIndex}`;
                        const content = (
                          <>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 font-medium text-foreground">
                                <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                  {String(childIndex + 1).padStart(2, "0")}
                                </span>
                                <span className="truncate">{child.label}</span>
                                {childExternal ? (
                                  <ExternalLink aria-hidden="true" className="size-3 opacity-60" />
                                ) : null}
                              </span>
                              {child.description ? (
                                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                                  {child.description}
                                </span>
                              ) : null}
                            </span>
                            <ChevronRight className="size-3.5 shrink-0 opacity-60" />
                          </>
                        );
                        if (childExternal) {
                          return (
                            <a
                              className={childClassName}
                              href={child.href}
                              key={childKey}
                              onClick={close}
                              rel="noopener noreferrer"
                              target="_blank"
                            >
                              {content}
                            </a>
                          );
                        }
                        return (
                          <Link
                            aria-current={childActive ? "page" : undefined}
                            className={childClassName}
                            href={child.href}
                            key={childKey}
                            onClick={close}
                          >
                            {content}
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            }

            const isExternal = Boolean(item.openInNewTab || item.href.startsWith("https://"));
            const active =
              !isExternal &&
              (item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`));
            const className = `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                : "text-foreground hover:bg-secondary"
            }`;
            if (isExternal) {
              return (
                <a
                  className={className}
                  href={item.href}
                  key={key}
                  onClick={close}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{item.label}</span>
                    <ExternalLink aria-hidden="true" className="size-3.5 opacity-60" />
                  </span>
                  <ChevronRight className="size-4 opacity-60" />
                </a>
              );
            }
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={className}
                href={item.href}
                key={key}
                onClick={close}
              >
                <span>{item.label}</span>
                <ChevronRight className="size-4 opacity-60" />
              </Link>
            );
          })}
          <Link
            aria-current={pathname === "/track-order" ? "page" : undefined}
            className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              pathname === "/track-order"
                ? "bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                : "text-foreground hover:bg-secondary"
            }`}
            href="/track-order"
            onClick={close}
          >
            <span className="inline-flex items-center gap-2">
              <PackageSearch className="size-4 shrink-0 text-[#0e5849] dark:text-emerald-400" />
              <span>{locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}</span>
            </span>
            <ChevronRight className="size-4 opacity-60" />
          </Link>
        </nav>

        <Separator className="bg-border" />

        <div className="px-4 py-3">
          <PreferencesMenu locale={locale} placement="mobile" themePreference={themePreference} />
        </div>

        <div className="border-t border-border p-4">
          {signedIn ? (
            <Link
              className="flex items-center gap-3 rounded-xl border border-border bg-secondary/40 p-3 text-sm font-semibold text-foreground transition hover:bg-secondary"
              href={accountHref}
              onClick={close}
            >
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-xs font-bold text-white"
                aria-hidden="true"
              >
                {(userName ?? "H").trim().charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <strong>{userName ?? "Holy Life member"}</strong>
              </span>
              <ChevronRight className="size-4 opacity-60" />
            </Link>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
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
    <div className="flex items-center xl:hidden">
      <button
        aria-controls="public-mobile-drawer"
        aria-expanded={open}
        aria-label={
          open
            ? `${uiText(locale, "common.close")} navigation`
            : `${uiText(locale, "common.open")} navigation`
        }
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary"
        onClick={toggleMenu}
        type="button"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>

      {mounted ? createPortal(drawerContent, document.body) : null}
    </div>
  );
}
