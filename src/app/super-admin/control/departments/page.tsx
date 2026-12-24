import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { adminNavigation, dashboardNavigation } from "@/config/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getWebsiteNavigation } from "@/lib/cms/queries";
import { flattenNavigation, hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

const DEPARTMENTS = [
  {
    code: "HEALTHCARE",
    label: "Healthcare",
    prefixes: [
      "/appointment",
      "/our-expertise",
      "/programs",
      "/dashboard/healthcare",
      "/admin/healthcare",
    ],
    href: "/super-admin/departments/healthcare",
  },
  {
    code: "COMMERCE",
    label: "E-commerce",
    prefixes: ["/shop", "/dashboard/shopping", "/admin/commerce"],
    href: "/super-admin/departments/commerce",
  },
  {
    code: "LEARNING",
    label: "Course & learning",
    prefixes: ["/courses", "/dashboard/learning", "/admin/learning"],
    href: "/super-admin/departments/learning",
  },
  {
    code: "BLOG",
    label: "Blog",
    prefixes: ["/blog", "/admin/blog"],
    href: "/super-admin/departments/blog",
  },
] as const;

export default async function DepartmentControlPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requireSuperAdminSession("/super-admin/control/departments");

  const [query, publicNav, publicHidden, dashboardHidden, adminHidden] =
    await Promise.all([
      searchParams,
      getWebsiteNavigation(),
      hiddenNavigationHrefs("PUBLIC_SITE"),
      hiddenNavigationHrefs("USER_DASHBOARD"),
      hiddenNavigationHrefs("ADMIN_PANEL"),
    ]);

  const publicHrefs = [
    ...new Set([...publicNav.header, ...publicNav.footer].map((item) => item.href)),
  ];
  const dashboardHrefs = [
    ...new Set(flattenNavigation(dashboardNavigation).map((item) => item.href)),
  ];
  const adminHrefs = [
    ...new Set(flattenNavigation(adminNavigation).map((item) => item.href)),
  ];

  const departmentData = DEPARTMENTS.map((department) => {
    const matches = (href: string) =>
      department.prefixes.some(
        (prefix) => href === prefix || href.startsWith(`${prefix}/`),
      );

    const publicEntries = publicHrefs.filter(matches);
    const dashboardEntries = dashboardHrefs.filter(matches);
    const adminEntries = adminHrefs.filter(matches);

    const candidates = [
      ...publicEntries.map((href) => ({
        surface: "PUBLIC_SITE" as const,
        href,
        hidden: publicHidden.has(href),
      })),
      ...dashboardEntries.map((href) => ({
        surface: "USER_DASHBOARD" as const,
        href,
        hidden: dashboardHidden.has(href),
      })),
      ...adminEntries.map((href) => ({
        surface: "ADMIN_PANEL" as const,
        href,
        hidden: adminHidden.has(href),
      })),
    ];

    const hiddenCount = candidates.filter((item) => item.hidden).length;
    const visibleCount = candidates.length - hiddenCount;
    const enabled = candidates.length === 0 || hiddenCount !== candidates.length;
    const partiallyHidden = hiddenCount > 0 && visibleCount > 0;

    return {
      ...department,
      total: candidates.length,
      hiddenCount,
      visibleCount,
      enabled,
      partiallyHidden,
      surfaces: {
        public: publicEntries.length,
        dashboard: dashboardEntries.length,
        admin: adminEntries.length,
      },
    };
  });

  const totalMapped = departmentData.reduce((sum, item) => sum + item.total, 0);
  const totalVisible = departmentData.reduce((sum, item) => sum + item.visibleCount, 0);
  const totalHidden = departmentData.reduce((sum, item) => sum + item.hiddenCount, 0);

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Platform control" },
          { label: "Departments" },
        ]}
        description="Enable or hide department navigation across public, member and Admin surfaces without deleting business data."
        eyebrow="Owner control"
        title="Department control"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="platform-control-overview" aria-label="Department navigation summary">
        <div>
          <span>Departments</span>
          <strong>{departmentData.length}</strong>
        </div>
        <div>
          <span>Mapped entries</span>
          <strong>{totalMapped}</strong>
        </div>
        <div>
          <span>Visible</span>
          <strong>{totalVisible}</strong>
        </div>
        <div>
          <span>Hidden</span>
          <strong>{totalHidden}</strong>
        </div>
      </div>

      <div className="three-column-grid platform-control-grid platform-department-grid">
        {departmentData.map((department) => (
          <SectionCard
            className="platform-department-card"
            key={department.code}
            title={department.label}
            description={`${department.visibleCount} of ${department.total} mapped navigation entries are visible.`}
          >
            <div className="platform-department-card-body">
              <div className="platform-department-status-row">
                <StatusBadge
                  tone={
                    department.partiallyHidden
                      ? "warning"
                      : department.enabled
                        ? "success"
                        : "neutral"
                  }
                >
                  {department.partiallyHidden
                    ? "PARTIALLY HIDDEN"
                    : department.enabled
                      ? "ENABLED"
                      : "HIDDEN"}
                </StatusBadge>
                <span>
                  {department.hiddenCount === 0
                    ? "All mapped entries visible"
                    : `${department.hiddenCount} hidden`}
                </span>
              </div>

              <div className="platform-surface-stats">
                <div>
                  <span>Public</span>
                  <strong>{department.surfaces.public}</strong>
                </div>
                <div>
                  <span>Dashboard</span>
                  <strong>{department.surfaces.dashboard}</strong>
                </div>
                <div>
                  <span>Admin</span>
                  <strong>{department.surfaces.admin}</strong>
                </div>
              </div>

              <div className="platform-department-actions">
                {department.partiallyHidden ? (
                  <>
                    <form
                      action={`/api/super-admin/departments/${department.code}/visibility`}
                      method="post"
                    >
                      <input name="visible" type="hidden" value="true" />
                      <button className="ui-button ui-button-primary" type="submit">
                        Show department navigation
                      </button>
                    </form>
                    <form
                      action={`/api/super-admin/departments/${department.code}/visibility`}
                      method="post"
                    >
                      <input name="visible" type="hidden" value="false" />
                      <button className="ui-button ui-button-quiet" type="submit">
                        Hide department navigation
                      </button>
                    </form>
                  </>
                ) : (
                  <form
                    action={`/api/super-admin/departments/${department.code}/visibility`}
                    method="post"
                  >
                    <input
                      name="visible"
                      type="hidden"
                      value={department.enabled ? "false" : "true"}
                    />
                    <button
                      className={`ui-button ${
                        department.enabled ? "ui-button-quiet" : "ui-button-primary"
                      }`}
                      type="submit"
                    >
                      {department.enabled
                        ? "Hide department navigation"
                        : "Show department navigation"}
                    </button>
                  </form>
                )}

                <ButtonLink href={department.href} variant="secondary">
                  Open department
                </ButtonLink>
              </div>
            </div>
          </SectionCard>
        ))}
      </div>

      <p className="platform-control-safety-note">
        Visibility controls only change navigation exposure. Department data and RBAC permissions remain unchanged.
      </p>
    </>
  );
}
