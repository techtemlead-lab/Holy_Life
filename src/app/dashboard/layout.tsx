import type { ReactNode } from "react";
import { PanelShell } from "@/components/layout/panel-shell";
import { dashboardNavigation } from "@/config/navigation";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await requireAuthenticatedSession("/dashboard");
  const role = session.user.roles.find((item) => item.code === "MEMBER")?.name ?? "Member";
  return (
    <PanelShell
      navigation={dashboardNavigation}
      subtitle="My Holy Life"
      surface="dashboard"
      title="User dashboard"
      userName={session.user.name}
      userRole={role}
    >
      {children}
    </PanelShell>
  );
}
