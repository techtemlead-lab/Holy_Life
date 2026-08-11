import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { adminNavigation, dashboardNavigation } from "@/config/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { getWebsiteNavigation } from "@/lib/cms/queries";
import { flattenNavigation, hiddenNavigationHrefs } from "@/lib/navigation/runtime";

export const dynamic = "force-dynamic";

const DEPARTMENTS = [
  { code: "HEALTHCARE", label: "Healthcare", prefixes: ["/appointment", "/doctors", "/programs", "/dashboard/healthcare", "/admin/healthcare"], href: "/super-admin/departments/healthcare" },
  { code: "COMMERCE", label: "E-commerce", prefixes: ["/shop", "/dashboard/shopping", "/admin/commerce"], href: "/super-admin/departments/commerce" },
  { code: "LEARNING", label: "Course & learning", prefixes: ["/courses", "/dashboard/learning", "/admin/learning"], href: "/super-admin/departments/learning" },
] as const;

export default async function DepartmentControlPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireSuperAdminSession("/super-admin/control/departments");
  const [query, publicNav, publicHidden, dashboardHidden, adminHidden] = await Promise.all([searchParams, getWebsiteNavigation(), hiddenNavigationHrefs("PUBLIC_SITE"), hiddenNavigationHrefs("USER_DASHBOARD"), hiddenNavigationHrefs("ADMIN_PANEL")]);
  const publicHrefs=[...new Set([...publicNav.header,...publicNav.footer].map((item)=>item.href))];
  const dashboardHrefs=flattenNavigation(dashboardNavigation).map((item)=>item.href);
  const adminHrefs=flattenNavigation(adminNavigation).map((item)=>item.href);
  return <>
    <PageHeader breadcrumbs={[{label:"Super Admin",href:"/super-admin"},{label:"Platform control"},{label:"Departments"}]} description="Enable or hide department navigation across public, member and Admin surfaces without deleting business data." eyebrow="Owner control" title="Department control" />
    {query.error?<div className="form-alert error">{query.error}</div>:null}{query.success?<div className="form-alert success">{query.success}</div>:null}
    <div className="three-column-grid platform-control-grid">{DEPARTMENTS.map((department)=>{const matches=(href:string)=>department.prefixes.some((prefix)=>href===prefix||href.startsWith(`${prefix}/`));const candidates=[...publicHrefs.filter(matches).map((href)=>({surface:"PUBLIC_SITE" as const,href,hidden:publicHidden.has(href)})),...dashboardHrefs.filter(matches).map((href)=>({surface:"USER_DASHBOARD" as const,href,hidden:dashboardHidden.has(href)})),...adminHrefs.filter(matches).map((href)=>({surface:"ADMIN_PANEL" as const,href,hidden:adminHidden.has(href)}))];const hiddenCount=candidates.filter((item)=>item.hidden).length;const enabled=hiddenCount!==candidates.length;return <SectionCard key={department.code} title={department.label} description={`${candidates.length-hiddenCount} of ${candidates.length} mapped navigation entries are visible.`}><div className="content-stack"><StatusBadge tone={enabled?"success":"neutral"}>{enabled?"ENABLED":"HIDDEN"}</StatusBadge><div className="user-control-actions"><form action={`/api/super-admin/departments/${department.code}/visibility`} method="post"><input name="visible" type="hidden" value={enabled?"false":"true"}/><button className={`ui-button ${enabled?"ui-button-quiet":"ui-button-primary"}`} type="submit">{enabled?"Hide department navigation":"Show department navigation"}</button></form><ButtonLink href={department.href} variant="secondary">Open department</ButtonLink></div></div></SectionCard>})}</div>
  </>;
}
