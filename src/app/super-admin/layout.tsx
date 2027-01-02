import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PanelShell } from "@/components/layout/panel-shell";
import { appOrigin } from "@/lib/auth/config";
import { ADMIN_SURFACE_HEADER, isAdminSubdomainHost } from "@/lib/auth/hosts";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { DEFAULT_WEBSITE_BRANDING } from "@/lib/cms/defaults";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { dashboardUnreadCount } from "@/lib/dashboard/queries";
import { getUiPreferences } from "@/lib/i18n/server";
import { configuredSuperAdminNavigation } from "@/lib/navigation/super-admin-runtime";
import { isAllowedSuperAdminPath } from "@/lib/super-admin/route-policy";

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  const [session, preferences, branding, headerStore] = await Promise.all([
    getCurrentSession(),
    getUiPreferences(),
    getWebsiteBranding().catch(() => DEFAULT_WEBSITE_BRANDING),
    headers(),
  ]);

  if (!session) return <>{children}</>;

  if (!session.user.isSuperAdmin) {
    redirect(
      isAdminUser(session.user)
        ? "/admin?error=owner-access-required"
        : "/dashboard?error=owner-access-required",
    );
  }

  const pathname = headerStore.get("x-pathname") ?? "";
  if (pathname && !isAllowedSuperAdminPath(pathname)) {
    redirect("/super-admin");
  }

  const isAdminHost =
    headerStore.get(ADMIN_SURFACE_HEADER) === "admin" ||
    isAdminSubdomainHost(headerStore.get("x-forwarded-host") || headerStore.get("host"));
  const publicSiteHref = isAdminHost ? appOrigin() : "/";
  const navigation = await configuredSuperAdminNavigation();
  const unread = await dashboardUnreadCount(session.user.id);

  return (
    <PanelShell
      brandLogoUrl={branding.logoUrl}
      brandName={branding.name}
      initialUnreadCount={unread}
      locale={preferences.locale}
      navigation={navigation}
      profileHref="/super-admin"
      publicSiteHref={publicSiteHref}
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
