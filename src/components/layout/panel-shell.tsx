"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { PackageSearch } from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { ActivityTracker } from "@/components/layout/activity-tracker";
import { NotificationBell } from "@/components/layout/notification-bell";
import { Icon } from "@/components/ui/icon";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarSurfaceBadge,
} from "@/components/ui/sidebar";
import { WorkspaceSearch } from "@/components/layout/workspace-search";
import type { NavigationItem } from "@/config/navigation";
import { getPersonInitials } from "@/lib/clinical/vitals-classification";
import { localizeNavigationLabel } from "@/lib/i18n/navigation";
import { uiText } from "@/lib/i18n/dictionary";
import type { Locale, ThemePreference } from "@/lib/i18n/config";

type PanelSurface = "dashboard" | "admin" | "super-admin";

type PanelShellProps = {
  children: ReactNode;
  navigation: NavigationItem[];
  surface: PanelSurface;
  title: string;
  subtitle: string;
  userName: string;
  userRole: string;
  profileHref?: string;
  publicSiteHref?: string;
  initialUnreadCount?: number;
  locale: Locale;
  themePreference: ThemePreference;
  brandName?: string;
  brandLogoUrl?: string;
};

function withLiveNotificationBadge(
  items: NavigationItem[],
  unreadCount: number | null,
): NavigationItem[] {
  if (unreadCount === null) return items;
  return items.map((item) => ({
    ...item,
    ...(item.id === "dashboard-notifications"
      ? { badge: unreadCount > 99 ? "99+" : unreadCount > 0 ? String(unreadCount) : undefined }
      : {}),
    ...(item.children
      ? { children: withLiveNotificationBadge(item.children, unreadCount) }
      : {}),
  }));
}

const HUB_EXACT_MATCH_HREFS = new Set([
  "/dashboard",
  "/admin",
  "/super-admin",
  "/admin/learning",
  "/admin/healthcare",
  "/admin/commerce",
  "/admin/blog",
  "/admin/finance",
]);

function pathMatches(pathname: string, href?: string): boolean {
  if (!href) return false;
  if (HUB_EXACT_MATCH_HREFS.has(href)) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function itemContainsPath(item: NavigationItem, pathname: string): boolean {
  return (
    pathMatches(pathname, item.href) ||
    Boolean(item.children?.some((child) => itemContainsPath(child, pathname)))
  );
}

function primaryDestination(item: NavigationItem): string | undefined {
  if (item.children?.length) {
    for (const child of item.children) {
      const childDestination = primaryDestination(child);
      if (childDestination) return childDestination;
    }
  }
  return item.href;
}

function itemMatchSpecificity(item: NavigationItem, pathname: string): number {
  let specificity = pathMatches(pathname, item.href) ? (item.href?.length ?? 0) : -1;

  for (const child of item.children ?? []) {
    specificity = Math.max(specificity, itemMatchSpecificity(child, pathname));
  }

  return specificity;
}

function mostSpecificMatchingItem(
  items: readonly NavigationItem[],
  pathname: string,
): NavigationItem | undefined {
  return items
    .map((item) => ({ item, specificity: itemMatchSpecificity(item, pathname) }))
    .filter(({ specificity }) => specificity >= 0)
    .sort((left, right) => right.specificity - left.specificity)[0]?.item;
}

function activeMainSectionId(navigation: readonly NavigationItem[], pathname: string): string | null {
  return navigation.find((item) => itemContainsPath(item, pathname))?.id ?? null;
}

type ContextualTabGroup = {
  label: string;
  items: NavigationItem[];
};

function contextualTabGroups(
  navigation: readonly NavigationItem[],
  pathname: string,
): ContextualTabGroup[] {
  const mainSection = navigation.find((item) => itemContainsPath(item, pathname));
  if (!mainSection?.children?.length) return [];

  const selectedSubsection = mostSpecificMatchingItem(mainSection.children, pathname);
  if (!selectedSubsection?.children?.length) return [];

  const groups: ContextualTabGroup[] = [
    { label: selectedSubsection.label, items: selectedSubsection.children },
  ];

  const selectedChild = mostSpecificMatchingItem(selectedSubsection.children, pathname);
  if (selectedChild?.children?.length) {
    groups.push({ label: selectedChild.label, items: selectedChild.children });
  }

  return groups;
}

function SidebarSubsection({
  item,
  pathname,
  onNavigate,
  locale,
}: {
  item: NavigationItem;
  pathname: string;
  onNavigate: () => void;
  locale: Locale;
}) {
  const href = primaryDestination(item);
  const isBranchActive = itemContainsPath(item, pathname);
  const label = localizeNavigationLabel(locale, item.label);
  const className = [
    "flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] transition-colors",
    isBranchActive
      ? "bg-emerald-500/15 font-semibold text-emerald-300"
      : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100",
  ].join(" ");

  if (!href) {
    return null;
  }

  return (
    <li>
      <Link
        aria-current={isBranchActive ? "page" : undefined}
        className={className}
        href={href}
        onClick={onNavigate}
      >
        <span
          className={`size-1.5 shrink-0 rounded-full ${isBranchActive ? "bg-emerald-400" : "bg-zinc-600"}`}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {item.badge ? (
          <span className="ml-auto rounded-full bg-emerald-600/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
            {item.badge}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

function SidebarMainSection({
  item,
  pathname,
  isOpen,
  compact,
  onToggle,
  onNavigate,
  locale,
}: {
  item: NavigationItem;
  pathname: string;
  isOpen: boolean;
  compact: boolean;
  onToggle: (id: string) => void;
  onNavigate: () => void;
  locale: Locale;
}) {
  const hasChildren = Boolean(item.children?.length);
  const isBranchActive = itemContainsPath(item, pathname);
  const isExactActive = Boolean(item.href && pathname === item.href && !hasChildren);
  const label = localizeNavigationLabel(locale, item.label);
  const className = [
    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors",
    compact ? "lg:justify-center lg:px-2" : "",
    isExactActive
      ? "bg-emerald-500/15 font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-500/25"
      : isBranchActive
        ? "bg-white/5 text-zinc-100"
        : "text-zinc-300 hover:bg-white/5 hover:text-zinc-100",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {item.icon ? (
        <span className="inline-flex size-5 shrink-0 items-center justify-center opacity-90">
          <Icon name={item.icon} size={17} />
        </span>
      ) : (
        <span className="size-1.5 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true" />
      )}
      <span className={`min-w-0 flex-1 truncate text-left ${compact ? "lg:hidden" : ""}`}>
        {label}
      </span>
      {item.badge ? (
        <span
          className={`ml-auto rounded-full bg-emerald-600/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 ${
            compact ? "lg:hidden" : ""
          }`}
        >
          {item.badge}
        </span>
      ) : null}
      {hasChildren ? (
        <span
          className={`ml-auto inline-flex shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-90" : ""
          } ${compact ? "lg:hidden" : ""}`}
        >
          <Icon name="chevron-right" size={14} />
        </span>
      ) : null}
    </>
  );

  return (
    <li>
      <div>
        {hasChildren ? (
          <button
            aria-expanded={isOpen}
            className={className}
            onClick={() => onToggle(item.id)}
            title={label}
            type="button"
          >
            {content}
          </button>
        ) : item.href ? (
          <Link className={className} href={item.href} onClick={onNavigate} title={label}>
            {content}
          </Link>
        ) : (
          <button className={className} title={label} type="button">
            {content}
          </button>
        )}
      </div>

      {hasChildren && isOpen ? (
        <ul
          className={`mt-1 ml-4 space-y-0.5 border-l border-zinc-800 pl-3 ${
            compact ? "lg:hidden" : ""
          }`}
        >
          {item.children?.map((child) => (
            <SidebarSubsection
              item={child}
              key={child.id}
              locale={locale}
              onNavigate={onNavigate}
              pathname={pathname}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function WorkspaceContextTabs({
  navigation,
  pathname,
  locale,
}: {
  navigation: readonly NavigationItem[];
  pathname: string;
  locale: Locale;
}) {
  if (
    pathname.endsWith("/print") ||
    pathname.startsWith("/dashboard/healthcare/appointments") ||
    pathname.startsWith("/dashboard/shopping/orders") ||
    pathname === "/admin/healthcare/appointments" ||
    pathname === "/admin/healthcare/appointments/all" ||
    pathname === "/admin/healthcare/appointments/pending" ||
    pathname === "/admin/healthcare/appointments/schedule" ||
    pathname === "/admin/healthcare/patients" ||
    pathname === "/admin/learning/courses" ||
    pathname === "/admin/commerce/products" ||
    (pathname.startsWith("/admin/healthcare/patients/") &&
      pathname !== "/admin/healthcare/patients/history" &&
      pathname !== "/admin/healthcare/patients/records")
  ) {
    return null;
  }

  const groups = contextualTabGroups(navigation, pathname)
    .map((group) => {
      const activeHref = group.items
        .flatMap((item) => {
          const href = primaryDestination(item);
          return href && itemContainsPath(item, pathname) ? [href] : [];
        })
        .sort((left, right) => right.length - left.length)[0] ?? null;

      const tabs = group.items.flatMap((item) => {
        const href = primaryDestination(item);
        if (!href) return [];
        return [{
          href,
          label: localizeNavigationLabel(locale, item.label),
          active: href === activeHref,
          icon: item.icon,
        }];
      });

      return {
        label: localizeNavigationLabel(locale, group.label),
        tabs,
      };
    })
    .filter((group) => group.tabs.length > 1);

  if (!groups.length) return null;

  return (
    <div
      className="mb-5 space-y-2.5 border-b border-border/70 pb-3.5"
      aria-label="Workspace section tabs"
    >
      {groups.map((group, groupIndex) => (
        <section className="space-y-1.5" key={`${group.label}-${groupIndex}`}>
          <div className="flex items-center gap-2">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </span>
          </div>

          <nav
            className="flex flex-wrap items-center gap-1.5"
            aria-label={groupIndex === 0 ? "Section pages" : "Page views"}
          >
            {group.tabs.map((tab) => (
              <Link
                aria-current={tab.active ? "page" : undefined}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors ${
                  tab.active
                    ? "border-emerald-800 bg-emerald-800 text-white shadow-xs dark:border-emerald-600 dark:bg-emerald-600"
                    : "border-border bg-card text-foreground hover:bg-secondary"
                }`}
                href={tab.href}
                key={tab.href}
                style={tab.active ? { color: "#ffffff" } : undefined}
              >
                <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                  {tab.icon ? (
                    <Icon name={tab.icon} size={14} />
                  ) : (
                    <span className="size-1.5 rounded-full bg-current opacity-60" />
                  )}
                </span>
                <span>{tab.label}</span>
              </Link>
            ))}
          </nav>
        </section>
      ))}
    </div>
  );
}

export function PanelShell({
  children,
  navigation,
  surface,
  title,
  subtitle,
  userName,
  userRole,
  profileHref = "/dashboard/profile",
  publicSiteHref = "/",
  initialUnreadCount = 0,
  locale,
  themePreference,
  brandName = "Holy Life",
  brandLogoUrl,
}: PanelShellProps) {
  const pathname = usePathname();
  const [liveUnreadCount, setLiveUnreadCount] = useState<number | null>(null);
  const liveNavigation = useMemo(
    () => withLiveNotificationBadge(navigation, liveUnreadCount),
    [navigation, liveUnreadCount],
  );
  const activeMainId = useMemo(
    () => activeMainSectionId(navigation, pathname),
    [navigation, pathname],
  );
  const [openMainOverride, setOpenMainOverride] = useState<{ pathname: string; id: string | null } | null>(null);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const mobileOpenedAtRef = useRef(0);
  const [compact, setCompact] = useState(false);
  const mobileOpen = mobileOpenPath === pathname;
  const openMainId =
    openMainOverride?.pathname === pathname ? openMainOverride.id : activeMainId;
  const closeMobileNavigation = () => setMobileOpenPath(null);
  const toggleMobileNavigation = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!mobileOpen) {
      mobileOpenedAtRef.current = Date.now();
    }
    setMobileOpenPath((current) => (current === pathname ? null : pathname));
  };
  const handleBackdropClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (Date.now() - mobileOpenedAtRef.current < 250) return;
    closeMobileNavigation();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.documentElement.style.overflowY;
    document.documentElement.style.overflowY = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileNavigation();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflowY = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const toggleMainSection = (id: string) => {
    setOpenMainOverride((current) => {
      const currentOpenId =
        current?.pathname === pathname ? current.id : activeMainId;
      return { pathname, id: currentOpenId === id ? null : id };
    });
  };

  const lockHorizontalPan =
    pathname.startsWith("/admin/healthcare") ||
    pathname.startsWith("/admin/commerce") ||
    pathname.startsWith("/admin/learning") ||
    pathname.startsWith("/admin/finance");

  const isDedicatedPrintRoute =
    pathname.includes("/prescriptions/") && pathname.endsWith("/print");

  if (isDedicatedPrintRoute) {
    return (
      <div className="rx-print-host min-h-screen bg-[#eef3f0] print:bg-white">
        {children}
      </div>
    );
  }

  return (
    <div
      className={`dashboard-shell flex min-h-screen w-full bg-[#f6f8fa] text-foreground dark:bg-[#090b0f] ${
        lockHorizontalPan ? "overflow-x-clip" : ""
      }`}
    >
      <ActivityTracker surface={surface} />
      <button
        aria-label={`${uiText(locale, "common.close")} navigation`}
        className={`fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden ${
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={handleBackdropClick}
        tabIndex={mobileOpen ? 0 : -1}
        type="button"
      />

      <Sidebar compact={compact} mobileOpen={mobileOpen} surface={surface}>
        <SidebarHeader>
          {publicSiteHref.startsWith("http") ? (
            <a
              className="flex min-w-0 items-center gap-2.5 text-zinc-100 no-underline"
              href={publicSiteHref}
              onClick={closeMobileNavigation}
            >
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-800/60 bg-teal-950/60"
                aria-hidden="true"
              >
                <HolyLifeMark size={34} className="size-6 object-contain" src={brandLogoUrl} />
              </span>
              <span className={`min-w-0 ${compact ? "lg:hidden" : ""}`}>
                <strong className="block truncate text-sm font-bold tracking-tight text-white">
                  {brandName}
                </strong>
                <SidebarSurfaceBadge label={title} surface={surface} />
              </span>
            </a>
          ) : (
            <Link
              className="flex min-w-0 items-center gap-2.5 text-zinc-100 no-underline"
              href={publicSiteHref}
              onClick={closeMobileNavigation}
            >
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-800/60 bg-teal-950/60"
                aria-hidden="true"
              >
                <HolyLifeMark size={34} className="size-6 object-contain" src={brandLogoUrl} />
              </span>
              <span className={`min-w-0 ${compact ? "lg:hidden" : ""}`}>
                <strong className="block truncate text-sm font-bold tracking-tight text-white">
                  {brandName}
                </strong>
                <SidebarSurfaceBadge label={title} surface={surface} />
              </span>
            </Link>
          )}
          <button
            aria-label={`${uiText(locale, "common.close")} sidebar`}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 lg:hidden"
            onClick={closeMobileNavigation}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </SidebarHeader>

        <span className="sr-only">{subtitle}</span>

        <SidebarContent aria-label={`${title} navigation`}>
          <SidebarGroupLabel className={compact ? "lg:hidden" : undefined}>
            {locale === "bn" ? "মেনু" : "Navigation"}
          </SidebarGroupLabel>
          <ul className="space-y-1">
            {liveNavigation.map((item) => (
              <SidebarMainSection
                compact={compact}
                isOpen={openMainId === item.id}
                item={item}
                key={item.id}
                locale={locale}
                onNavigate={closeMobileNavigation}
                onToggle={toggleMainSection}
                pathname={pathname}
              />
            ))}
          </ul>
        </SidebarContent>

        <SidebarFooter>
          <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800/90 bg-zinc-900/70 p-2.5">
            <div
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white"
              aria-hidden="true"
            >
              {getPersonInitials(userName)}
            </div>
            <div className={`min-w-0 flex-1 ${compact ? "lg:hidden" : ""}`}>
              <strong className="block truncate text-[13px] font-semibold text-zinc-100">
                {userName}
              </strong>
              <span className="block truncate text-[11.5px] text-zinc-400">{userRole}</span>
            </div>
            <form action="/api/auth/logout" className={compact ? "lg:hidden" : undefined} method="post">
              <button
                aria-label={uiText(locale, "common.signOut")}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-rose-300"
                title={uiText(locale, "common.signOut")}
                type="submit"
              >
                <Icon name="logout" size={16} />
              </button>
            </form>
          </div>
        </SidebarFooter>
      </Sidebar>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-card/90 px-5 backdrop-blur-md supports-[backdrop-filter]:bg-card/85 sm:px-7">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              aria-expanded={mobileOpen}
              aria-label={`${uiText(locale, "common.open")} navigation`}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:hidden"
              onClick={toggleMobileNavigation}
              type="button"
            >
              <Icon name="menu" size={21} />
            </button>
            <button
              aria-label={compact ? `${uiText(locale, "common.expand")} sidebar` : `${uiText(locale, "common.collapse")} sidebar`}
              className="hidden size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:inline-flex"
              onClick={() => setCompact((current: boolean) => !current)}
              type="button"
            >
              <Icon name="menu" size={21} />
            </button>
            <WorkspaceSearch locale={locale} navigation={navigation} />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <PreferencesMenu locale={locale} themePreference={themePreference} />
            {surface === "dashboard" ? (
              <Link
                aria-label={locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary md:inline-flex"
                href="/track-order"
                title={locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track order"}
              >
                <PackageSearch className="size-4 shrink-0" />
                <span>{locale === "bn" ? "অর্ডার ট্র্যাক" : "Track order"}</span>
              </Link>
            ) : null}
            {publicSiteHref.startsWith("http") ? (
              <a
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary md:inline-flex"
                href={publicSiteHref}
              >
                <Icon name="globe" size={17} />
                <span>{uiText(locale, "common.publicSite")}</span>
              </a>
            ) : (
              <Link
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary md:inline-flex"
                href={publicSiteHref}
              >
                <Icon name="globe" size={17} />
                <span>{uiText(locale, "common.publicSite")}</span>
              </Link>
            )}
            <NotificationBell
              initialUnreadCount={initialUnreadCount}
              locale={locale}
              onUnreadChange={setLiveUnreadCount}
              surface={surface}
            />
            <Link
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-xs font-bold text-white transition hover:opacity-90"
              href={profileHref}
              aria-label={uiText(locale, "public.myAccount")}
              style={{ color: "#ffffff" }}
            >
              {getPersonInitials(userName)}
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-5 sm:p-6 lg:p-8">
          <WorkspaceContextTabs
            locale={locale}
            navigation={navigation}
            pathname={pathname}
          />
          {children}
        </main>
      </div>
    </div>
  );
}
