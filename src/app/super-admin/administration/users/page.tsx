import type { Prisma, UserStatus } from "@/generated/prisma/client";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserControlFilters } from "@/components/super-admin/user-control-filters";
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
  const requestedStatus = params.status ?? "ALL";
  const requestedType = params.type ?? "ALL";
  const status = ["ALL", "INVITED", "ACTIVE", "SUSPENDED", "ARCHIVED"].includes(requestedStatus) ? requestedStatus : "ALL";
  const type = ["ALL", "MEMBER", "PATIENT", "DOCTOR", "INSTRUCTOR", "ADMIN"].includes(requestedType) ? requestedType : "ALL";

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

      <SectionCard
        title="Find users"
        description="Search by name, email or phone, then narrow the list by status or account type."
      >
        <UserControlFilters
          initialQuery={q}
          initialStatus={status}
          initialType={type}
        />
      </SectionCard>

      <SectionCard title="User accounts" description="Showing up to 100 matching accounts. Owner account is intentionally excluded.">
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>User</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <strong className="block font-semibold text-foreground">{user.name}</strong>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {user.email ?? user.phone ?? "No contact"}
                      <br />
                      Created {formatter.format(user.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell><StatusBadge tone="info">{accountType(user)}</StatusBadge></TableCell>
                  <TableCell><span className="text-xs text-muted-foreground">{user.roles.map(({ role }) => role.name).join(", ") || "Member account"}</span></TableCell>
                  <TableCell className="tabular-nums"><strong>{user.sessions.length}</strong><span>active</span></TableCell>
                  <TableCell><StatusBadge tone={statusTone(user.status)}>{user.status}</StatusBadge></TableCell>
                  <TableCell className="text-right"><ButtonLink href={`/super-admin/administration/users/${user.id}`} variant="secondary">Control</ButtonLink></TableCell>
                </TableRow>
              ))}
              {users.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={6}>
                    No account matches the current filters.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </>
  );
}
