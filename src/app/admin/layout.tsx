import type { ReactNode } from "react";
import { PanelShell } from "@/components/layout/panel-shell";
import { adminNavigation } from "@/config/navigation";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { filterNavigation } from "@/lib/rbac/navigation";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdminSession("/admin");
  const role = session.user.isSuperAdmin
    ? "Super Admin"
    : session.user.roles.find((item) => item.isAdminRole)?.name ?? "Admin";
  const navigation = session.user.isSuperAdmin
    ? adminNavigation
    : filterNavigation(adminNavigation, (key) => hasPermission(session.user, key));

  return (
    <PanelShell
      navigation={navigation}
      subtitle="Operations workspace"
      surface="admin"
      title="Admin panel"
      userName={session.user.name}
      userRole={role}
    >
      {children}
    </PanelShell>
  );
}
