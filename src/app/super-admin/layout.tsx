import type { ReactNode } from "react";
import { PanelShell } from "@/components/layout/panel-shell";
import { superAdminNavigation } from "@/config/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  const session = await requireSuperAdminSession();
  return (
    <PanelShell
      navigation={superAdminNavigation}
      subtitle="Owner control center"
      surface="super-admin"
      title="Super Admin"
      userName={session.user.name}
      userRole="Super Admin"
    >
      {children}
    </PanelShell>
  );
}
