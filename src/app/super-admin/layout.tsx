import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PanelShell } from "@/components/layout/panel-shell";
import type { NavigationItem } from "@/config/navigation";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { getUiPreferences } from "@/lib/i18n/server";
import { configuredSuperAdminNavigation } from "@/lib/navigation/super-admin-runtime";

function withMemberWorkspace(
  navigation: NavigationItem[],
  locale: "en" | "bn",
): NavigationItem[] {
  const memberWorkspace: NavigationItem = {
    id: "super-admin-member-workspace",
    label: locale === "bn" ? "সদস্য অ্যাকাউন্ট" : "Member account",
    href: "/dashboard",
    icon: "profile",
  };

  return navigation.length
    ? [navigation[0], memberWorkspace, ...navigation.slice(1)]
    : [memberWorkspace];
}

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  const [session, preferences] = await Promise.all([
    getCurrentSession(),
    getUiPreferences(),
  ]);

  if (!session) return <>{children}</>;

  if (!session.user.isSuperAdmin) {
    redirect(
      isAdminUser(session.user)
        ? "/admin?error=owner-access-required"
        : "/dashboard?error=owner-access-required",
    );
  }

  const navigation = withMemberWorkspace(
    await configuredSuperAdminNavigation(),
    preferences.locale,
  );

  return (
    <PanelShell
      locale={preferences.locale}
      navigation={navigation}
      subtitle={preferences.locale === "bn" ? "মালিকের নিয়ন্ত্রণ কেন্দ্র" : "Owner control center"}
      surface="super-admin"
      themePreference={preferences.themePreference}
      title={preferences.locale === "bn" ? "সুপার অ্যাডমিন" : "Super Admin"}
      userName={session.user.name}
      userRole={preferences.locale === "bn" ? "সুপার অ্যাডমিন" : "Super Admin"}
    >
      {children}
    </PanelShell>
  );
}
