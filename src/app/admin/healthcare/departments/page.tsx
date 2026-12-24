import { AppointmentFlash } from "@/components/appointments/appointment-ui";
import { DepartmentEditDialog } from "@/components/healthcare/department-edit-dialog";
import {
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MedicalDepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string; q?: string; view?: string; status?: string; doctors?: string; appointments?: string }>;
}) {
  await requirePermission("healthcare.doctors.department.view", "/admin/healthcare/departments");

  const params = await searchParams;
  const mode = params.view === "add" || Boolean(params.error) ? "add" : "data";
  const q = (params.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "ARCHIVED"].includes(params.status ?? "") ? params.status ?? "" : "";
  const doctors = ["WITH", "WITHOUT"].includes(params.doctors ?? "") ? params.doctors ?? "" : "";
  const appointments = ["WITH", "WITHOUT"].includes(params.appointments ?? "") ? params.appointments ?? "" : "";

  const rawDepartments = await db.medicalDepartment.findMany({
    where:
      mode === "data" && q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { nameBn: { contains: q, mode: "insensitive" } },
              { code: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
    include: { _count: { select: { doctors: true, appointments: true } } },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    take: 200,
  });

  const departments = rawDepartments.filter((item) => {
    if (status && (status === "ACTIVE" ? !item.isActive : item.isActive)) return false;
    if (doctors === "WITH" && item._count.doctors === 0) return false;
    if (doctors === "WITHOUT" && item._count.doctors > 0) return false;
    if (appointments === "WITH" && item._count.appointments === 0) return false;
    if (appointments === "WITHOUT" && item._count.appointments > 0) return false;
    return true;
  });
  const active = departments.filter((item) => item.isActive).length;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Healthcare" },
          { label: "Departments" },
        ]}
        eyebrow="Medical structure"
        title="Medical departments"
      />

      <ManagementModeTabs addLabel="Add department" baseHref="/admin/healthcare/departments" dataLabel="Departments" mode={mode} />
      <AppointmentFlash error={params.error} success={params.success} />

      <div className="medical-department-layout medical-department-layout-v11-24">
        {mode === "data" ? (
          <>
          <section className="metric-grid metric-grid-four">
            <MetricCard helper="Available for new doctors" icon="activity" label="Active" tone="health" value={String(active)} />
            <MetricCard helper="Hidden from public filters" icon="file" label="Archived" value={String(departments.length - active)} />
            <MetricCard helper="Across shown departments" icon="doctor" label="Doctors" tone="success" value={String(departments.reduce((sum, item) => sum + item._count.doctors, 0))} />
            <MetricCard helper="Preserved history" icon="appointment" label="Appointments" value={String(departments.reduce((sum, item) => sum + item._count.appointments, 0))} />
          </section>

          <ManagementSearch action="/admin/healthcare/departments" filterCount={3} hasActiveFilters={Boolean(status || doctors || appointments)} placeholder="Search department, code or slug" query={q} resultLabel={`${departments.length} shown`}>
            <select aria-label="Filter departments by status" className="management-filter-control" defaultValue={status} name="status"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option></select>
            <select aria-label="Filter departments by doctors" className="management-filter-control" defaultValue={doctors} name="doctors"><option value="">Any doctor count</option><option value="WITH">Has doctors</option><option value="WITHOUT">No doctors</option></select>
            <select aria-label="Filter departments by appointments" className="management-filter-control" defaultValue={appointments} name="appointments"><option value="">Any appointment count</option><option value="WITH">Has appointments</option><option value="WITHOUT">No appointments</option></select>
          </ManagementSearch>

          <SectionCard title="Department data">
            <div className="data-table-wrap medical-department-table-wrap">
              <Table className="data-table medical-department-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Department</TableHead><TableHead>Code</TableHead><TableHead>Order</TableHead><TableHead>Doctors</TableHead><TableHead>Appointments</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {departments.map((department) => (
                    <TableRow key={department.id}>
                      <TableCell data-label="Department"><strong>{department.name}</strong><span>{department.nameBn ?? "বাংলা নাম যোগ করা হয়নি"}</span></TableCell>
                      <TableCell data-label="Code"><strong>{department.code}</strong><span>/{department.slug}</span></TableCell>
                      <TableCell data-label="Order">{department.displayOrder}</TableCell>
                      <TableCell data-label="Doctors">{department._count.doctors}</TableCell>
                      <TableCell data-label="Appointments">{department._count.appointments}</TableCell>
                      <TableCell data-label="Status"><StatusBadge tone={department.isActive ? "success" : "neutral"}>{department.isActive ? "Active" : "Archived"}</StatusBadge></TableCell>
                      <TableCell data-label="Action">
                        <div className="department-row-actions">
                          <DepartmentEditDialog department={{ id: department.id, name: department.name, nameBn: department.nameBn, code: department.code, slug: department.slug, description: department.description, descriptionBn: department.descriptionBn, displayOrder: department.displayOrder }} />
                          {department.isActive ? (
                            <form action={`/api/admin/healthcare/departments/${department.id}/archive`} method="post"><button className="table-action-button" type="submit">Archive</button></form>
                          ) : (
                            <form action={`/api/admin/healthcare/departments/${department.id}/restore`} method="post"><button className="table-action-button" type="submit">Restore</button></form>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!departments.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={7}>No department matches this search.</TableCell></TableRow> : null}
                </TableBody>
              </Table>
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard title="Add department">
          <form action="/api/admin/healthcare/departments" className="admin-form-stack" method="post">
            <label className="form-field"><span>Name (English)</span><input maxLength={100} name="name" required /></label>
            <label className="form-field"><span>নাম (বাংলা)</span><input maxLength={100} name="nameBn" /></label>
            <label className="form-field"><span>Code</span><input maxLength={40} name="code" placeholder="CARDIOLOGY" required /></label>
            <label className="form-field"><span>Public slug</span><input maxLength={80} name="slug" placeholder="cardiology" /></label>
            <label className="form-field"><span>Description (English)</span><textarea maxLength={500} name="description" rows={4} /></label>
            <label className="form-field"><span>বিবরণ (বাংলা)</span><textarea maxLength={500} name="descriptionBn" rows={4} /></label>
            <label className="form-field"><span>Display order</span><input defaultValue={100} min={0} name="displayOrder" type="number" /></label>
            <button className="ui-button ui-button-primary" type="submit">Create department</button>
          </form>
        </SectionCard>
        )}
      </div>
    </>
  );
}
