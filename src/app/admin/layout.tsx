import type { ReactNode } from "react";
import { PanelShell } from "@/components/layout/panel-shell";
import { adminNavigation, type NavigationItem } from "@/config/navigation";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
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

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const [session, preferences] = await Promise.all([
    requireAdminSession("/admin"),
    getUiPreferences(),
  ]);
  const isOwner = session.user.isSuperAdmin;
  const roleName = isOwner
    ? "Super Admin"
    : session.user.roles.find((item) => item.isAdminRole)?.name ?? "Admin";
  const role = localizeRoleLabel(preferences.locale, roleName);

  const baseNavigation = isOwner
    ? await configuredSuperAdminNavigation()
    : filterNavigation(
        await configuredNavigation("ADMIN_PANEL", adminNavigation),
        (key) => hasPermission(session.user, key),
      );

  const navigation = withMemberWorkspace(baseNavigation, preferences.locale);

  return (
    <PanelShell
      locale={preferences.locale}
      navigation={navigation}
      subtitle={
        isOwner
          ? preferences.locale === "bn"
            ? "মালিকের নিয়ন্ত্রণ কেন্দ্র"
            : "Owner control center"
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
