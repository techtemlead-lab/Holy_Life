"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useState } from "react";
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
  initialUnreadCount?: number;
  locale: Locale;
  themePreference: ThemePreference;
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
  surface: PanelSurface,
): ContextualTabGroup[] {
  const mainSection = navigation.find((item) => itemContainsPath(item, pathname));
  if (!mainSection?.children?.length) return [];

  const selectedSubsection = mostSpecificMatchingItem(mainSection.children, pathname);
  if (!selectedSubsection?.children?.length) return [];

  const groups: ContextualTabGroup[] = [];
  const ownerOperationsSidebar =
    surface === "super-admin" && mainSection.id === "super-admin-master-operations";

  // In the Super Admin owner shell, Master Admin modules are expanded one level
  // deeper in the sidebar. Avoid repeating that same module row as workspace tabs.
  if (!ownerOperationsSidebar) {
    groups.push({ label: selectedSubsection.label, items: selectedSubsection.children });
  }

  const selectedChild = mostSpecificMatchingItem(selectedSubsection.children, pathname);
  if (selectedChild?.children?.length) {
    groups.push({ label: selectedChild.label, items: selectedChild.children });
  }

  return groups;
}

function activeNestedSectionId(
  navigation: readonly NavigationItem[],
  pathname: string,
  surface: PanelSurface,
): string | null {
  if (surface !== "super-admin") return null;

  const masterOperations = navigation.find(
    (item) => item.id === "super-admin-master-operations" && itemContainsPath(item, pathname),
  );

  return (
    masterOperations?.children?.find(
      (item) => Boolean(item.children?.length) && itemContainsPath(item, pathname),
    )?.id ?? null
  );
}

function SidebarNestedItem({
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
  if (!href) return null;

  const isBranchActive = itemContainsPath(item, pathname);
  const label = localizeNavigationLabel(locale, item.label);

  return (
    <li className="sidebar-item sidebar-nested-item">
      <Link
        aria-current={isBranchActive ? "page" : undefined}
        className={`sidebar-link sidebar-link-depth-2 ${isBranchActive ? "is-active" : ""}`}
        href={href}
        onClick={onNavigate}
      >
        <span className="sidebar-link-marker" aria-hidden="true" />
        <span className="sidebar-link-label">{label}</span>
        {item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
      </Link>
    </li>
  );
}

function SidebarSubsection({
  item,
  pathname,
  onNavigate,
  locale,
  expandChildren,
  isOpen,
  onToggleChildren,
}: {
  item: NavigationItem;
  pathname: string;
  onNavigate: () => void;
  locale: Locale;
  expandChildren: boolean;
  isOpen: boolean;
  onToggleChildren: (id: string) => void;
}) {
  const hasExpandableChildren = expandChildren && Boolean(item.children?.length);
  const href = primaryDestination(item);
  const isBranchActive = itemContainsPath(item, pathname);
  const label = localizeNavigationLabel(locale, item.label);
  const className = [
    "sidebar-link",
    "sidebar-link-depth-1",
    hasExpandableChildren ? "sidebar-subsection-trigger" : "",
    isBranchActive ? "is-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (!href) {
    return null;
  }

  const content = (
    <>
      <span className="sidebar-link-marker" aria-hidden="true" />
      <span className="sidebar-link-label">{label}</span>
      {item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
      {hasExpandableChildren ? (
        <span className={`sidebar-chevron ${isOpen ? "is-open" : ""}`}>
          <Icon name="chevron-right" size={13} />
        </span>
      ) : null}
    </>
  );

  return (
    <li
      className={`sidebar-item sidebar-subsection-item ${
        hasExpandableChildren ? "has-nested-children" : ""
      } ${isOpen ? "is-open" : ""}`}
    >
      {hasExpandableChildren ? (
        <button
          aria-expanded={isOpen}
          className={className}
          onClick={() => onToggleChildren(item.id)}
          type="button"
        >
          {content}
        </button>
      ) : (
        <Link
          aria-current={isBranchActive ? "page" : undefined}
          className={className}
          href={href}
          onClick={onNavigate}
        >
          {content}
        </Link>
      )}

      {hasExpandableChildren && isOpen ? (
        <ul className="sidebar-submenu sidebar-submenu-depth-2">
          {item.children?.map((child) => (
            <SidebarNestedItem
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

function SidebarMainSection({
  item,
  pathname,
  isOpen,
  onToggle,
  onNavigate,
  locale,
  nestedChildrenEnabled,
  nestedOpenId,
  onToggleNested,
}: {
  item: NavigationItem;
  pathname: string;
  isOpen: boolean;
  onToggle: (id: string) => void;
  onNavigate: () => void;
  locale: Locale;
  nestedChildrenEnabled: boolean;
  nestedOpenId: string | null;
  onToggleNested: (id: string) => void;
}) {
  const hasChildren = Boolean(item.children?.length);
  const isBranchActive = itemContainsPath(item, pathname);
  const isExactActive = Boolean(item.href && pathname === item.href && !hasChildren);
  const label = localizeNavigationLabel(locale, item.label);
  const className = [
    "sidebar-link",
    "sidebar-link-depth-0",
    hasChildren ? "sidebar-main-trigger" : "",
    isExactActive ? "is-active" : "",
    isBranchActive && !isExactActive ? "is-branch-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {item.icon ? (
        <span className="sidebar-link-icon">
          <Icon name={item.icon} size={17} />
        </span>
      ) : (
        <span className="sidebar-link-marker" aria-hidden="true" />
      )}
      <span className="sidebar-link-label">{label}</span>
      {item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
      {hasChildren ? (
        <span className={`sidebar-chevron ${isOpen ? "is-open" : ""}`}>
          <Icon name="chevron-right" size={14} />
        </span>
      ) : null}
    </>
  );

  return (
    <li
      className={`sidebar-item sidebar-main-item ${
        item.id === "super-admin-master-operations" ? "sidebar-master-operations" : ""
      } ${isOpen ? "is-open" : ""}`}
    >
      <div className="sidebar-link-row">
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
        <ul className="sidebar-submenu sidebar-submenu-depth-1">
          {item.children?.map((child) => (
            <SidebarSubsection
              expandChildren={nestedChildrenEnabled}
              isOpen={nestedOpenId === child.id}
              item={child}
              key={child.id}
              locale={locale}
              onNavigate={onNavigate}
              onToggleChildren={onToggleNested}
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
  surface,
}: {
  navigation: readonly NavigationItem[];
  pathname: string;
  locale: Locale;
  surface: PanelSurface;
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

  const groups = contextualTabGroups(navigation, pathname, surface)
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
    <div className="panel-context-tabs" aria-label="Workspace section tabs">
      {groups.map((group, groupIndex) => (
        <section
          className={`panel-context-tab-group panel-context-tab-group-${groupIndex + 1}`}
          key={`${group.label}-${groupIndex}`}
        >
          <div className="panel-context-tab-heading">
            <span className="panel-context-tab-kicker">{group.label}</span>
          </div>

          <nav
            className="panel-context-tab-list"
            aria-label={groupIndex === 0 ? "Section pages" : "Page views"}
          >
            {group.tabs.map((tab) => (
              <Link
                aria-current={tab.active ? "page" : undefined}
                className={`panel-context-tab-pill ${tab.active ? "is-active" : ""}`}
                href={tab.href}
                key={tab.href}
              >
                <span className="panel-context-tab-leading" aria-hidden="true">
                  {tab.icon ? <Icon name={tab.icon} size={14} /> : <span className="panel-context-tab-dot" />}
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
  initialUnreadCount = 0,
  locale,
  themePreference,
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
  const activeNestedId = useMemo(
    () => activeNestedSectionId(navigation, pathname, surface),
    [navigation, pathname, surface],
  );
  const [openMainOverride, setOpenMainOverride] = useState<{ pathname: string; id: string | null } | null>(null);
  const [openNestedOverride, setOpenNestedOverride] = useState<{ pathname: string; id: string | null } | null>(null);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const mobileOpen = mobileOpenPath === pathname;
  const openMainId =
    openMainOverride?.pathname === pathname ? openMainOverride.id : activeMainId;
  const openNestedId =
    openNestedOverride?.pathname === pathname ? openNestedOverride.id : activeNestedId;
  const closeMobileNavigation = () => setMobileOpenPath(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileNavigation();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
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

  const toggleNestedSection = (id: string) => {
    setOpenNestedOverride((current) => {
      const currentOpenId =
        current?.pathname === pathname ? current.id : activeNestedId;
      return { pathname, id: currentOpenId === id ? null : id };
    });
  };

  const lockHorizontalPan =
    pathname.startsWith("/admin/healthcare") ||
    pathname.startsWith("/admin/commerce") ||
    pathname.startsWith("/admin/learning");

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
      className={`panel-app panel-surface-${surface} ${compact ? "is-compact" : ""} ${
        lockHorizontalPan ? "panel-lock-horizontal-pan" : ""
      }`}
    >
      <ActivityTracker surface={surface} />
      <button
        aria-label={`${uiText(locale, "common.close")} navigation`}
        className={`sidebar-backdrop ${mobileOpen ? "is-visible" : ""}`}
        onClick={closeMobileNavigation}
        tabIndex={mobileOpen ? 0 : -1}
        type="button"
      />

      <Sidebar className={mobileOpen ? "is-mobile-open" : ""} surface={surface}>
        <SidebarHeader>
          <Link className="sidebar-brand" href="/" onClick={closeMobileNavigation}>
            <span
              className="brand-mark brand-mark-holy-life flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-200/80 bg-teal-50/90 dark:border-teal-800/60 dark:bg-teal-950/50"
              aria-hidden="true"
            >
              <HolyLifeMark size={34} className="size-6 object-contain" />
            </span>
            <span className="sidebar-brand-copy">
              <strong>Holy Life</strong>
              <SidebarSurfaceBadge label={title} surface={surface} />
            </span>
          </Link>
          <button
            aria-label={`${uiText(locale, "common.close")} sidebar`}
            className="icon-button sidebar-mobile-close"
            onClick={closeMobileNavigation}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </SidebarHeader>

        <span className="sr-only">{subtitle}</span>

        <SidebarContent aria-label={`${title} navigation`}>
          <SidebarGroupLabel>
            {locale === "bn" ? "মেনু" : "Navigation"}
          </SidebarGroupLabel>
          <ul className="sidebar-menu">
            {liveNavigation.map((item) => (
              <SidebarMainSection
                isOpen={openMainId === item.id}
                item={item}
                key={item.id}
                locale={locale}
                nestedChildrenEnabled={
                  surface === "super-admin" && item.id === "super-admin-master-operations"
                }
                nestedOpenId={openNestedId}
                onNavigate={closeMobileNavigation}
                onToggle={toggleMainSection}
                onToggleNested={toggleNestedSection}
                pathname={pathname}
              />
            ))}
          </ul>
        </SidebarContent>

        <SidebarFooter>
          <div className="sidebar-footer-card">
            <div className="sidebar-user-avatar" aria-hidden="true">
              {getPersonInitials(userName)}
            </div>
            <div className="sidebar-user-copy">
              <strong>{userName}</strong>
              <span>{userRole}</span>
            </div>
            <form action="/api/auth/logout" method="post">
              <button
                aria-label={uiText(locale, "common.signOut")}
                className="icon-button sidebar-logout-button"
                title={uiText(locale, "common.signOut")}
                type="submit"
              >
                <Icon name="logout" size={16} />
              </button>
            </form>
          </div>
        </SidebarFooter>
      </Sidebar>

      <div className="panel-main">
        <header className="panel-topbar">
          <div className="topbar-leading">
            <button
              aria-label={`${uiText(locale, "common.open")} navigation`}
              className="icon-button topbar-mobile-menu"
              onClick={() => setMobileOpenPath(pathname)}
              type="button"
            >
              <Icon name="menu" size={21} />
            </button>
            <button
              aria-label={compact ? `${uiText(locale, "common.expand")} sidebar` : `${uiText(locale, "common.collapse")} sidebar`}
              className="icon-button topbar-desktop-menu"
              onClick={() => setCompact((current: boolean) => !current)}
              type="button"
            >
              <Icon name="menu" size={21} />
            </button>
            <WorkspaceSearch locale={locale} navigation={navigation} />
          </div>

          <div className="topbar-actions">
            <PreferencesMenu locale={locale} themePreference={themePreference} />
            <Link className="topbar-public-link" href="/">
              <Icon name="globe" size={17} />
              <span>{uiText(locale, "common.publicSite")}</span>
            </Link>
            <NotificationBell
              initialUnreadCount={initialUnreadCount}
              locale={locale}
              onUnreadChange={setLiveUnreadCount}
              surface={surface}
            />
            <Link className="topbar-user-avatar" href={profileHref} aria-label={uiText(locale, "public.myAccount")}>
              {getPersonInitials(userName)}
            </Link>
          </div>
        </header>

        <main className="panel-content">
          <WorkspaceContextTabs
            locale={locale}
            navigation={navigation}
            pathname={pathname}
            surface={surface}
          />
          {children}
        </main>
      </div>
    </div>
  );
}
