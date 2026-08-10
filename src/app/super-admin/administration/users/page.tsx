import type { Prisma, UserStatus } from "@/generated/prisma/client";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

const formatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  if (status === "ACTIVE") return "success";
  if (status === "INVITED") return "warning";
  if (status === "SUSPENDED") return "danger";
  return "neutral";
}

function accountType(user: {
  roles: Array<{ role: { isAdminRole: boolean } }>;
  doctorProfile: { id: string } | null;
  instructorProfile: { id: string } | null;
  patientProfile: { id: string } | null;
}): string {
  if (user.roles.some(({ role }) => role.isAdminRole)) return "Admin";
  if (user.doctorProfile) return "Doctor";
  if (user.instructorProfile) return "Instructor";
  if (user.patientProfile) return "Patient";
  return "Member";
}

export default async function UserManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; type?: string; error?: string; success?: string }>;
}) {
  await requireSuperAdminSession("/super-admin/administration/users");
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const status = params.status ?? "ALL";
  const type = params.type ?? "ALL";

  const where: Prisma.UserWhereInput = { isSuperAdmin: false };
  const and: Prisma.UserWhereInput[] = [];
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (["INVITED", "ACTIVE", "SUSPENDED", "ARCHIVED"].includes(status)) {
    and.push({ status: status as UserStatus });
  }
  if (type === "ADMIN") and.push({ roles: { some: { role: { isAdminRole: true } } } });
  if (type === "DOCTOR") and.push({ doctorProfile: { isNot: null } });
  if (type === "INSTRUCTOR") and.push({ instructorProfile: { isNot: null } });
  if (type === "PATIENT") and.push({ patientProfile: { isNot: null } });
  if (type === "MEMBER") {
    and.push({
      roles: { none: { role: { isAdminRole: true } } },
      doctorProfile: { is: null },
      instructorProfile: { is: null },
      patientProfile: { is: null },
    });
  }
  if (and.length) where.AND = and;

  const now = new Date();
  const [users, total, active, suspended] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        roles: { include: { role: true }, orderBy: { assignedAt: "asc" } },
        sessions: { where: { revokedAt: null, expiresAt: { gt: now } }, select: { id: true } },
        doctorProfile: { select: { id: true } },
        instructorProfile: { select: { id: true } },
        patientProfile: { select: { id: true } },
      },
    }),
    db.user.count({ where: { isSuperAdmin: false } }),
    db.user.count({ where: { isSuperAdmin: false, status: "ACTIVE" } }),
    db.user.count({ where: { isSuperAdmin: false, status: "SUSPENDED" } }),
  ]);

  return (
    <>
      <PageHeader
        actions={<ButtonLink href="/super-admin/administration/admins/create" icon="users">Create admin</ButtonLink>}
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Administration" },
          { label: "Users" },
        ]}
        description="Search and control member, patient, doctor, instructor, and admin accounts from one owner-only workspace."
        eyebrow="Identity control"
        title="Users & access"
      />
      {params.error ? <div className="panel-inline-alert panel-inline-alert-error">{params.error}</div> : null}
      {params.success ? <div className="panel-inline-alert panel-inline-alert-success">{params.success}</div> : null}

      <div className="metric-grid metric-grid-four rbac-summary-grid">
        <article className="rbac-summary-card"><span>Total accounts</span><strong>{total}</strong></article>
        <article className="rbac-summary-card"><span>Active</span><strong>{active}</strong></article>
        <article className="rbac-summary-card"><span>Suspended</span><strong>{suspended}</strong></article>
        <article className="rbac-summary-card"><span>Filtered result</span><strong>{users.length}</strong></article>
      </div>

      <SectionCard title="Find users" description="Filters are server-side so the list stays safe and scalable as the database grows.">
        <form className="user-control-filter" method="get">
          <label><span>Search</span><input defaultValue={q} name="q" placeholder="Name, email or phone" type="search" /></label>
          <label><span>Status</span><select defaultValue={status} name="status"><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="INVITED">Invited</option><option value="ARCHIVED">Archived</option></select></label>
          <label><span>Account type</span><select defaultValue={type} name="type"><option value="ALL">All account types</option><option value="MEMBER">Member</option><option value="PATIENT">Patient</option><option value="DOCTOR">Doctor</option><option value="INSTRUCTOR">Instructor</option><option value="ADMIN">Admin</option></select></label>
          <div className="user-control-filter-actions"><button className="ui-button ui-button-primary" type="submit">Apply filters</button><ButtonLink href="/super-admin/administration/users" variant="quiet">Reset</ButtonLink></div>
        </form>
      </SectionCard>

      <SectionCard title="User accounts" description="Showing up to 100 matching accounts. Owner account is intentionally excluded.">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead><tr><th>User</th><th>Type</th><th>Roles</th><th>Sessions</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td><strong>{user.name}</strong><span>{user.email ?? user.phone ?? "No contact"}<br />Created {formatter.format(user.createdAt)}</span></td>
                  <td><StatusBadge tone="info">{accountType(user)}</StatusBadge></td>
                  <td><span>{user.roles.map(({ role }) => role.name).join(", ") || "Member account"}</span></td>
                  <td><strong>{user.sessions.length}</strong><span>active</span></td>
                  <td><StatusBadge tone={statusTone(user.status)}>{user.status}</StatusBadge></td>
                  <td><ButtonLink href={`/super-admin/administration/users/${user.id}`} variant="secondary">Control</ButtonLink></td>
                </tr>
              ))}
              {users.length === 0 ? <tr><td colSpan={6}><span>No account matches the current filters.</span></td></tr> : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </>
  );
}
