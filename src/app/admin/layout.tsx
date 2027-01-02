import type { ReactNode } from "react";
import { headers } from "next/headers";
import "./doctor-workspace.css";
import { redirect } from "next/navigation";
import { PanelShell } from "@/components/layout/panel-shell";
import { isAllowedSuperAdminPath } from "@/lib/super-admin/route-policy";
import { adminNavigation, type NavigationItem } from "@/config/navigation";
import { requireAdminSession } from "@/lib/auth/authorization";
import { appOrigin } from "@/lib/auth/config";
import {
  isAdminSubdomainHeaders,
  isDoctorSubdomainHeaders,
} from "@/lib/auth/hosts";
import { hasPermission, hidesMemberWorkspace, isDoctorUser } from "@/lib/auth/session";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { dashboardUnreadCount } from "@/lib/dashboard/queries";
import { getUiPreferences } from "@/lib/i18n/server";
import { localizeRoleLabel } from "@/lib/i18n/navigation";
import { filterNavigation } from "@/lib/rbac/navigation";
import { configuredNavigation } from "@/lib/navigation/runtime";
import { configuredSuperAdminNavigation } from "@/lib/navigation/super-admin-runtime";

function withMemberWorkspace(
  navigation: NavigationItem[],
  locale: "en" | "bn",
): NavigationItem[] {
  const memberWorkspace: NavigationItem = {
    id: "admin-member-workspace",
    label: locale === "bn" ? "সদস্য অ্যাকাউন্ট" : "Member account",
    href: "/dashboard",
    icon: "profile",
  };

  return navigation.length
    ? [navigation[0], memberWorkspace, ...navigation.slice(1)]
    : [memberWorkspace];
}

function withDoctorFinanceLink(
  navigation: NavigationItem[],
  locale: "en" | "bn",
): NavigationItem[] {
  if (navigation.some((item) => item.href === "/admin/healthcare/finance")) {
    return navigation;
  }
  const financeItem: NavigationItem = {
    id: "doctor-finance-wallet",
    label: locale === "bn" ? "ফাইন্যান্স ও ওয়ালেট" : "Finance & wallet",
    href: "/admin/healthcare/finance",
    icon: "reports",
  };
  return navigation.length
    ? [navigation[0], financeItem, ...navigation.slice(1)]
    : [financeItem];
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const [session, preferences, branding, headerStore] = await Promise.all([
    requireAdminSession("/admin"),
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
    headers(),
  ]);
  const isDedicatedHost =
    isAdminSubdomainHeaders(headerStore) || isDoctorSubdomainHeaders(headerStore);
  const publicSiteHref = isDedicatedHost ? appOrigin() : "/";
  const unread = await dashboardUnreadCount(session.user.id);
  const isOwner = session.user.isSuperAdmin;
  if (isOwner) {
    const pathname = headerStore.get("x-pathname") ?? "";
    const normalizedPath = pathname.split("?")[0]?.replace(/\/+$/, "") || "";
    if (normalizedPath === "/admin") {
      redirect("/super-admin");
    }
    if (normalizedPath === "/admin/learning") {
      redirect("/admin/learning/courses");
    }
    if (normalizedPath && !isAllowedSuperAdminPath(normalizedPath)) {
      redirect("/super-admin");
    }
  }
  const isDoctor = isDoctorUser(session.user);
  const hideMember = hidesMemberWorkspace(session.user);
  const roleName = isOwner
    ? "Super Admin"
    : isDoctor
      ? "Doctor"
      : session.user.roles.find((item) => item.isAdminRole)?.name ?? "Admin";
  const role = localizeRoleLabel(preferences.locale, roleName);

  const baseNavigation = isOwner
    ? await configuredSuperAdminNavigation()
    : filterNavigation(
        await configuredNavigation("ADMIN_PANEL", adminNavigation),
        (key) => hasPermission(session.user, key),
      );

  const navigation = hideMember
    ? baseNavigation
    : withMemberWorkspace(baseNavigation, preferences.locale);

  const finalNavigation = isDoctor && !isOwner
    ? withDoctorFinanceLink(navigation, preferences.locale)
    : navigation;

  return (
    <PanelShell
      brandLogoUrl={branding.logoUrl}
      brandName={branding.name}
      initialUnreadCount={unread}
      locale={preferences.locale}
      navigation={finalNavigation}
      profileHref={isOwner ? "/super-admin" : isDoctor ? "/admin" : "/dashboard/profile"}
      publicSiteHref={publicSiteHref}
      subtitle={
        isOwner
          ? preferences.locale === "bn"
            ? "মালিকের নিয়ন্ত্রণ কেন্দ্র"
            : "Owner control center"
          : isDoctor
            ? preferences.locale === "bn"
              ? "ক্লিনিক্যাল কনসালটেশন ও কেয়ার"
              : "Clinical consultations & care"
            : preferences.locale === "bn"
              ? "পরিচালনা কর্মক্ষেত্র"
              : "Operations workspace"
      }
      surface={isOwner ? "super-admin" : "admin"}
      themePreference={preferences.themePreference}
      title={
        isOwner
          ? preferences.locale === "bn"
            ? "সুপার অ্যাডমিন"
            : "Super Admin"
          : isDoctor
            ? preferences.locale === "bn"
              ? "ডাক্তার প্যানেল"
              : "Doctor panel"
            : preferences.locale === "bn"
              ? "অ্যাডমিন প্যানেল"
              : "Admin panel"
      }
      userName={session.user.name}
      userRole={role}
    >
      {children}
    </PanelShell>
  );
}
