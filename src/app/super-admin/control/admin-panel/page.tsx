import { NavigationVisibilityTable } from "@/components/navigation/navigation-visibility-table";
import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { adminNavigation } from "@/config/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { flattenNavigation, hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

export default async function AdminPanelControlPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    visibility?: string;
  }>;
}) {
  await requireSuperAdminSession("/super-admin/control/admin-panel");

  const [query, hidden] = await Promise.all([
    searchParams,
    hiddenNavigationHrefs("ADMIN_PANEL"),
  ]);

  const rows = flattenNavigation(adminNavigation).map(({ label, href, depth }) => ({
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
          { label: "Admin panel" },
        ]}
        description="Control which operational menu items are exposed in the Admin panel. RBAC remains enforced independently."
        eyebrow="Owner control"
        title="Admin panel navigation"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        className="platform-navigation-section"
        title="Admin navigation"
        description="Use this for workspace simplification, not as a substitute for roles and permissions."
      >
        <NavigationVisibilityTable
          hidden={hidden}
          rows={rows}
          surface="ADMIN_PANEL"
          query={q}
          visibility={visibility}
        />
      </SectionCard>
    </>
  );
}
