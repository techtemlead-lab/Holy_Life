import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PanelShell } from "@/components/layout/panel-shell";
import { superAdminNavigation } from "@/config/navigation";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();

  if (!session) return <>{children}</>;

  if (!session.user.isSuperAdmin) {
    redirect(
      isAdminUser(session.user)
        ? "/admin?error=owner-access-required"
        : "/dashboard?error=owner-access-required",
    );
  }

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
