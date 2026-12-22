import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PanelShell } from "@/components/layout/panel-shell";
import { dashboardNavigation, type NavigationItem } from "@/config/navigation";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { isAdminUser, isDoctorUser } from "@/lib/auth/session";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { dashboardNavigationWithUnread, dashboardUnreadCount } from "@/lib/dashboard/queries";
import { getUiPreferences } from "@/lib/i18n/server";
import { localizeRoleLabel } from "@/lib/i18n/navigation";
import { configuredNavigation } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

function withAdminWorkspace(
  navigation: NavigationItem[],
  destination: "/admin" | "/super-admin",
  locale: "en" | "bn",
): NavigationItem[] {
  const workspace: NavigationItem = {
    id: "dashboard-admin-workspace",
    label:
      locale === "bn"
        ? destination === "/super-admin"
          ? "সুপার অ্যাডমিন কর্মক্ষেত্র"
          : "অ্যাডমিন কর্মক্ষেত্র"
        : destination === "/super-admin"
          ? "Super Admin workspace"
          : "Admin workspace",
    href: destination,
    icon: "dashboard",
  };

  return navigation.length
    ? [navigation[0], workspace, ...navigation.slice(1)]
    : [workspace];
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [session, preferences, branding] = await Promise.all([
    requireAuthenticatedSession("/dashboard"),
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
  ]);
  if (session.user.isSuperAdmin) {
    redirect("/super-admin");
  }
  if (isDoctorUser(session.user)) {
    redirect("/admin");
  }
  const roleName = session.user.roles.find((item) => item.code === "MEMBER")?.name ?? "Member";
  const role = localizeRoleLabel(preferences.locale, roleName);
  const unread = await dashboardUnreadCount(session.user.id);
  const configured = await configuredNavigation("USER_DASHBOARD", dashboardNavigation);
  const memberNavigation = dashboardNavigationWithUnread(configured, unread);

  const navigation =
    isAdminUser(session.user) && !isDoctorUser(session.user)
      ? withAdminWorkspace(
          memberNavigation,
          session.user.isSuperAdmin ? "/super-admin" : "/admin",
          preferences.locale,
        )
      : memberNavigation;

  return (
    <PanelShell
      brandLogoUrl={branding.logoUrl}
      brandName={branding.name}
      initialUnreadCount={unread}
      locale={preferences.locale}
      navigation={navigation}
      subtitle={preferences.locale === "bn" ? "আমার Holy Life" : "My Holy Life"}
      surface="dashboard"
      themePreference={preferences.themePreference}
      title={preferences.locale === "bn" ? "সদস্য ড্যাশবোর্ড" : "User dashboard"}
      userName={session.user.name}
      userRole={role}
    >
      {children}
    </PanelShell>
  );
}
