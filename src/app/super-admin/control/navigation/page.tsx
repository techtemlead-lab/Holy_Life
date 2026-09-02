import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { adminNavigation, dashboardNavigation } from "@/config/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getWebsiteNavigation } from "@/lib/cms/queries";
import { flattenNavigation, hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

function uniqueHrefs(hrefs: string[]) {
  return [...new Set(hrefs)];
}

export default async function NavigationControlPage() {
  await requireSuperAdminSession("/super-admin/control/navigation");

  const [publicNavigation, publicHidden, dashboardHidden, adminHidden] =
    await Promise.all([
      getWebsiteNavigation(),
      hiddenNavigationHrefs("PUBLIC_SITE"),
      hiddenNavigationHrefs("USER_DASHBOARD"),
      hiddenNavigationHrefs("ADMIN_PANEL"),
    ]);

  const publicHrefs = uniqueHrefs(
    [...publicNavigation.header, ...publicNavigation.footer].map((item) => item.href),
  );
  const dashboardHrefs = uniqueHrefs(
    flattenNavigation(dashboardNavigation).map((item) => item.href),
  );
  const adminHrefs = uniqueHrefs(
    flattenNavigation(adminNavigation).map((item) => item.href),
  );

  const surfaces = [
    {
      label: "Public website",
      description: "Header and footer visibility for CMS-managed public pages.",
      href: "/super-admin/control/public-site",
      action: "Configure public navigation",
      total: publicHrefs.length,
      hidden: publicHrefs.filter((href) => publicHidden.has(href)).length,
    },
    {
      label: "User dashboard",
      description: "Member workspace menu visibility; access control remains server-side.",
      href: "/super-admin/control/dashboard",
      action: "Configure dashboard",
      total: dashboardHrefs.length,
      hidden: dashboardHrefs.filter((href) => dashboardHidden.has(href)).length,
    },
    {
      label: "Admin panel",
      description: "Operational menu visibility layered on top of RBAC permissions.",
      href: "/super-admin/control/admin-panel",
      action: "Configure Admin panel",
      total: adminHrefs.length,
      hidden: adminHrefs.filter((href) => adminHidden.has(href)).length,
    },
  ];

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Platform control" },
          { label: "Navigation" },
        ]}
        description="Central navigation control is split by surface so changes stay explicit and reviewable."
        eyebrow="Owner control"
        title="Navigation control"
      />

      <div className="three-column-grid platform-control-grid platform-navigation-grid">
        {surfaces.map((surface) => {
          const visible = surface.total - surface.hidden;
          const active = surface.total === 0 || visible > 0;

          return (
            <SectionCard
              className="platform-navigation-card"
              description={surface.description}
              key={surface.href}
              title={surface.label}
            >
              <div className="platform-navigation-card-body">
                <div className="platform-navigation-card-status">
                  <StatusBadge tone={active ? "success" : "neutral"}>
                    {active ? "ACTIVE" : "HIDDEN"}
                  </StatusBadge>
                  <span>
                    {visible} of {surface.total} visible
                  </span>
                </div>

                <div className="platform-navigation-mini-stats">
                  <div>
                    <span>Visible</span>
                    <strong>{visible}</strong>
                  </div>
                  <div>
                    <span>Hidden</span>
                    <strong>{surface.hidden}</strong>
                  </div>
                </div>

                <ButtonLink href={surface.href} variant="secondary">
                  {surface.action}
                </ButtonLink>
              </div>
            </SectionCard>
          );
        })}
      </div>
    </>
  );
}
