import { NavigationVisibilityTable } from "@/components/navigation/navigation-visibility-table";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { dashboardNavigation } from "@/config/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { flattenNavigation, hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

export default async function DashboardControlPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    visibility?: string;
  }>;
}) {
  await requireSuperAdminSession("/super-admin/control/dashboard");

  const [query, hidden] = await Promise.all([
    searchParams,
    hiddenNavigationHrefs("USER_DASHBOARD"),
  ]);

  const rows = flattenNavigation(dashboardNavigation).map(({ label, href, depth }) => ({
    label,
    href,
    depth,
  }));

  const q = query.q?.trim().slice(0, 120) ?? "";
  const visibility = query.visibility ?? "ALL";

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Platform control" },
          { label: "User dashboard" },
        ]}
        description="Show or hide member-dashboard navigation without changing code or permissions."
        eyebrow="Owner control"
        title="User dashboard navigation"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        className="platform-navigation-section"
        title="Dashboard navigation"
        description="Hiding a menu item does not weaken server authorization; direct URLs still enforce account ownership and permissions."
      >
        <NavigationVisibilityTable
          hidden={hidden}
          rows={rows}
          surface="USER_DASHBOARD"
          query={q}
          visibility={visibility}
        />
      </SectionCard>
    </>
  );
}
