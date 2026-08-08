import type { ReactNode } from "react";
import { PanelShell } from "@/components/layout/panel-shell";
import { dashboardNavigation } from "@/config/navigation";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { dashboardNavigationWithUnread, dashboardUnreadCount } from "@/lib/dashboard/queries";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await requireAuthenticatedSession("/dashboard");
  const role = session.user.roles.find((item) => item.code === "MEMBER")?.name ?? "Member";
  const unread = await dashboardUnreadCount(session.user.id);
  const navigation = dashboardNavigationWithUnread(dashboardNavigation, unread);

  return (
    <PanelShell
      navigation={navigation}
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
