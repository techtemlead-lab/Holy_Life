import type { ReactNode } from "react";
import { PanelShell } from "@/components/layout/panel-shell";
import { adminNavigation } from "@/config/navigation";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { getUiPreferences } from "@/lib/i18n/server";
import { filterNavigation } from "@/lib/rbac/navigation";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const [session, preferences] = await Promise.all([
    requireAdminSession("/admin"),
    getUiPreferences(),
  ]);
  const role = session.user.isSuperAdmin
    ? "Super Admin"
    : session.user.roles.find((item) => item.isAdminRole)?.name ?? "Admin";
  const navigation = session.user.isSuperAdmin
    ? adminNavigation
    : filterNavigation(adminNavigation, (key) => hasPermission(session.user, key));

  return (
    <PanelShell
      locale={preferences.locale}
      navigation={navigation}
      subtitle={preferences.locale === "bn" ? "Operations workspace" : "Operations workspace"}
      surface="admin"
      themePreference={preferences.themePreference}
      title="Admin panel"
      userName={session.user.name}
      userRole={role}
    >
      {children}
    </PanelShell>
  );
}
