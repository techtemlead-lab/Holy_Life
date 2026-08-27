"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { Icon } from "@/components/ui/icon";
import { PreferencesMenu } from "@/components/ui/preferences-menu";
import { WorkspaceSearch } from "@/components/layout/workspace-search";
import type { NavigationItem } from "@/config/navigation";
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
  locale: Locale;
  themePreference: ThemePreference;
};

function hrefParts(href?: string): { pathname?: string; view?: string } {
  if (!href) return {};
  const [pathname, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  return { pathname, view: params.get("view") ?? undefined };
}

function pathMatches(pathname: string, href?: string, currentView = "data"): boolean {
  const target = hrefParts(href);
  if (!target.pathname) return false;

  const routeMatches =
    target.pathname === "/dashboard" ||
    target.pathname === "/admin" ||
    target.pathname === "/super-admin"
      ? pathname === target.pathname
      : pathname === target.pathname || pathname.startsWith(`${target.pathname}/`);

  if (!routeMatches) return false;
  if (target.view && target.view !== currentView) return false;

  return true;
}

function itemContainsPath(
  item: NavigationItem,
  pathname: string,
  currentView = "data",
): boolean {
  return (
    pathMatches(pathname, item.href, currentView) ||
    Boolean(
      item.children?.some((child) =>
        itemContainsPath(child, pathname, currentView),
      ),
    )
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

function itemMatchSpecificity(
  item: NavigationItem,
  pathname: string,
  currentView = "data",
): number {
  const target = hrefParts(item.href);
  let specificity = pathMatches(pathname, item.href, currentView)
    ? (target.pathname?.length ?? 0) + (target.view ? 10_000 : 0)
    : -1;

  for (const child of item.children ?? []) {
    specificity = Math.max(
      specificity,
      itemMatchSpecificity(child, pathname, currentView),
    );
  }

  return specificity;
}

function mostSpecificMatchingItem(
  items: readonly NavigationItem[],
  pathname: string,
  currentView = "data",
): NavigationItem | undefined {
  return items
    .map((item) => ({
      item,
      specificity: itemMatchSpecificity(item, pathname, currentView),
    }))
    .filter(({ specificity }) => specificity >= 0)
    .sort((left, right) => right.specificity - left.specificity)[0]?.item;
}

function activeNavigationPathIds(
  items: readonly NavigationItem[],
  pathname: string,
  currentView = "data",
): string[] {
  const selected = mostSpecificMatchingItem(items, pathname, currentView);
  if (!selected) return [];

  return [
    selected.id,
    ...activeNavigationPathIds(
      selected.children ?? [],
      pathname,
      currentView,
    ),
  ];
}

function isDataAddContainer(item?: NavigationItem): boolean {
  if (!item?.children?.length) return false;
  const labels = new Set(item.children.map((child) => child.label));
  return labels.has("Data") && labels.has("Add");
}

type ContextualTabGroup = {
  label: string;
  items: NavigationItem[];
};

function contextualTabGroups(
  navigation: readonly NavigationItem[],
  pathname: string,
  surface: PanelSurface,
  currentView = "data",
): ContextualTabGroup[] {
  const mainSection = mostSpecificMatchingItem(
    navigation,
    pathname,
    currentView,
  );
  if (!mainSection?.children?.length) return [];

  const selectedSubsection = mostSpecificMatchingItem(
    mainSection.children,
    pathname,
    currentView,
  );
  if (!selectedSubsection?.children?.length) return [];

  const selectedChild = mostSpecificMatchingItem(
    selectedSubsection.children,
    pathname,
    currentView,
  );

  // Data/Add is now a real recursive sidebar hierarchy. Do not repeat the
  // same management structure as workspace tabs above the page.
  if (
    isDataAddContainer(mainSection) ||
    isDataAddContainer(selectedSubsection) ||
    isDataAddContainer(selectedChild)
  ) {
    return [];
  }

  const groups: ContextualTabGroup[] = [];
  const ownerOperationsSidebar =
    surface === "super-admin" &&
    mainSection.id === "super-admin-master-operations";

  if (!ownerOperationsSidebar) {
    groups.push({
      label: selectedSubsection.label,
      items: selectedSubsection.children,
    });
  }

  if (selectedChild?.children?.length) {
    groups.push({
      label: selectedChild.label,
      items: selectedChild.children,
    });
  }

  return groups;
}

function sidebarDepthClass(prefix: string, depth: number): string {
  return `${prefix}-${Math.min(depth, 5)}`;
}

function SidebarTreeItem({
  item,
  depth,
  pathname,
  currentView,
  activePathIds,
  openPathIds,
  onToggle,
  onNavigate,
  locale,
}: {
  item: NavigationItem;
  depth: number;
  pathname: string;
  currentView: string;
  activePathIds: readonly string[];
  openPathIds: readonly string[];
  onToggle: (depth: number, id: string) => void;
  onNavigate: () => void;
  locale: Locale;
}) {
  const hasChildren = Boolean(item.children?.length);
  const isOpen = hasChildren && openPathIds[depth] === item.id;
  const isActive = activePathIds[depth] === item.id;
  const label = localizeNavigationLabel(locale, item.label);
  const linkDepth = sidebarDepthClass("sidebar-link-depth", depth);
  const submenuDepth = sidebarDepthClass("sidebar-submenu-depth", depth + 1);

  const className = [
    "sidebar-link",
    linkDepth,
    hasChildren ? "sidebar-tree-trigger" : "",
    isActive ? "is-active" : "",
    isActive && hasChildren ? "is-branch-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {depth === 0 && item.icon ? (
        <span className="sidebar-link-icon">
          <Icon name={item.icon} size={19} />
        </span>
      ) : (
        <span className="sidebar-link-marker" aria-hidden="true" />
      )}
      <span className="sidebar-link-label">{label}</span>
      {item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
      {hasChildren ? (
        <span className={`sidebar-chevron ${isOpen ? "is-open" : ""}`}>
          <Icon name="chevron-right" size={depth === 0 ? 16 : 14} />
        </span>
      ) : null}
    </>
  );

  return (
    <li
      className={[
        "sidebar-item",
        "sidebar-tree-item",
        `sidebar-tree-depth-${Math.min(depth, 5)}`,
        depth === 0 ? "sidebar-main-item" : "sidebar-subsection-item",
        item.id === "super-admin-master-operations"
          ? "sidebar-master-operations"
          : "",
        isOpen ? "is-open" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {hasChildren ? (
        <button
          aria-expanded={isOpen}
          className={className}
          onClick={() => onToggle(depth, item.id)}
          type="button"
        >
          {content}
        </button>
      ) : item.href ? (
        <Link
          aria-current={isActive ? "page" : undefined}
          className={className}
          href={item.href}
          onClick={onNavigate}
        >
          {content}
        </Link>
      ) : null}

      {hasChildren && isOpen ? (
        <ul className={`sidebar-submenu ${submenuDepth}`}>
          {item.children?.map((child) => (
            <SidebarTreeItem
              activePathIds={activePathIds}
              currentView={currentView}
              depth={depth + 1}
              item={child}
              key={child.id}
              locale={locale}
              onNavigate={onNavigate}
              onToggle={onToggle}
              openPathIds={openPathIds}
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
  currentView,
}: {
  navigation: readonly NavigationItem[];
  pathname: string;
  locale: Locale;
  surface: PanelSurface;
  currentView: string;
}) {
  const groups = contextualTabGroups(
    navigation,
    pathname,
    surface,
    currentView,
  )
    .map((group) => {
      const activeHref = group.items
        .flatMap((item) => {
          const href = primaryDestination(item);
          return href && itemContainsPath(item, pathname, currentView) ? [href] : [];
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
            <span className="panel-context-tab-count">
              {locale === "bn"
                ? `${group.tabs.length}টি সেকশন`
                : `${group.tabs.length} ${group.tabs.length === 1 ? "section" : "sections"}`}
            </span>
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
  locale,
  themePreference,
}: PanelShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentView = searchParams.get("view") === "add" ? "add" : "data";
  const locationKey = `${pathname}?view=${currentView}`;

  const activePathIds = useMemo(
    () => activeNavigationPathIds(navigation, pathname, currentView),
    [navigation, pathname, currentView],
  );

  const [openPathOverride, setOpenPathOverride] = useState<{
    locationKey: string;
    ids: string[];
  } | null>(null);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const mobileOpen = mobileOpenPath === pathname;
  const openPathIds =
    openPathOverride?.locationKey === locationKey
      ? openPathOverride.ids
      : activePathIds;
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

  const toggleSidebarBranch = (depth: number, id: string) => {
    setOpenPathOverride((current) => {
      const currentIds =
        current?.locationKey === locationKey
          ? current.ids
          : activePathIds;

      if (currentIds[depth] === id) {
        return {
          locationKey,
          ids: currentIds.slice(0, depth),
        };
      }

      return {
        locationKey,
        ids: [...currentIds.slice(0, depth), id],
      };
    });
  };

  const lockHorizontalPan =
    pathname.startsWith("/admin/healthcare/doctors") ||
    pathname.startsWith("/admin/healthcare/schedules") ||
    pathname.startsWith("/admin/healthcare/appointments");

  return (
    <div
      className={`panel-app panel-surface-${surface} ${compact ? "is-compact" : ""} ${
        lockHorizontalPan ? "panel-lock-horizontal-pan" : ""
      }`}
    >
      <button
        aria-label={`${uiText(locale, "common.close")} navigation`}
        className={`sidebar-backdrop ${mobileOpen ? "is-visible" : ""}`}
        onClick={closeMobileNavigation}
        tabIndex={mobileOpen ? 0 : -1}
        type="button"
      />

      <aside className={`panel-sidebar ${mobileOpen ? "is-mobile-open" : ""}`}>
        <div className="sidebar-brand-row">
          <Link className="sidebar-brand" href="/" onClick={closeMobileNavigation}>
            <span className="brand-mark brand-mark-holy-life" aria-hidden="true">
              <HolyLifeMark size={34} />
            </span>
            <span className="sidebar-brand-copy">
              <strong>Holy Life</strong>
              <small>{title}</small>
            </span>
          </Link>
          <button
            aria-label={`${uiText(locale, "common.close")} sidebar`}
            className="icon-button sidebar-mobile-close"
            onClick={closeMobileNavigation}
            type="button"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <span className="sr-only">{subtitle}</span>

        <nav className="sidebar-navigation" aria-label={`${title} navigation`}>
          <ul className="sidebar-menu">
            {navigation.map((item) => (
              <SidebarTreeItem
                activePathIds={activePathIds}
                currentView={currentView}
                depth={0}
                item={item}
                key={item.id}
                locale={locale}
                onNavigate={closeMobileNavigation}
                onToggle={toggleSidebarBranch}
                openPathIds={openPathIds}
                pathname={pathname}
              />
            ))}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-avatar" aria-hidden="true">
            {userName
              .split(" ")
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </div>
          <div className="sidebar-user-copy">
            <strong>{userName}</strong>
            <span>{userRole}</span>
          </div>
          <form action="/api/auth/logout" method="post">
            <button className="icon-button sidebar-logout-button" type="submit" aria-label={uiText(locale, "common.signOut")}>
              <Icon name="logout" size={17} />
            </button>
          </form>
        </div>
      </aside>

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
            <button className="icon-button notification-button" type="button" aria-label={uiText(locale, "common.notifications")}>
              <Icon name="bell" size={20} />
              <span className="notification-dot" />
            </button>
            <Link className="topbar-user-avatar" href="/dashboard/profile" aria-label={uiText(locale, "public.myAccount")}>
              {userName.charAt(0)}
            </Link>
          </div>
        </header>

        <main className="panel-content">
          <WorkspaceContextTabs
            currentView={currentView}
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
