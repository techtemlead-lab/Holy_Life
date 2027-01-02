import { RbacWorkspace, type RbacRoleItem, type RbacStaffItem } from "@/components/rbac/rbac-workspace";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import type { DataScopeValue } from "@/lib/rbac/catalog";
import { buildRbacMatrixGroups } from "@/lib/rbac/rbac-matrix";

export const dynamic = "force-dynamic";

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  await requireSuperAdminSession();

  const [rawRoles, rawStaff] = await Promise.all([
    db.role.findMany({
      where: { isAdminRole: true, status: "ACTIVE" },
      orderBy: [
        { isMasterAdmin: "desc" },
        { isSystem: "desc" },
        { displayOrder: "asc" },
        { name: "asc" },
      ],
      include: {
        permissions: {
          where: { allowed: true },
          include: { permission: { select: { key: true } } },
        },
        _count: { select: { users: true } },
      },
    }),
    db.user.findMany({
      where: {
        status: { not: "ARCHIVED" },
        OR: [
          { isSuperAdmin: true },
          { roles: { some: { role: { isAdminRole: true } } } },
        ],
      },
      orderBy: [{ isSuperAdmin: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        isSuperAdmin: true,
        sessions: {
          orderBy: { lastSeenAt: "desc" },
          take: 1,
          select: { lastSeenAt: true },
        },
        roles: {
          where: { role: { isAdminRole: true } },
          select: {
            dataScope: true,
            role: {
              select: {
                id: true,
                name: true,
                code: true,
                isMasterAdmin: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const initialRoles: RbacRoleItem[] = rawRoles.map((role) => ({
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    defaultDataScope: role.defaultDataScope as DataScopeValue,
    isSystem: role.isSystem,
    isMasterAdmin: role.isMasterAdmin,
    status: role.status,
    permissionKeys: role.permissions.map((item) => item.permission.key),
    memberCount: role._count.users,
  }));

  const initialStaff: RbacStaffItem[] = rawStaff.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    isSuperAdmin: user.isSuperAdmin,
    lastActiveAt: user.sessions[0]?.lastSeenAt.toISOString() ?? null,
    roles: user.roles.map((item) => ({
      roleId: item.role.id,
      roleName: item.role.name,
      roleCode: item.role.code,
      isMasterAdmin: item.role.isMasterAdmin,
      dataScope: item.dataScope as DataScopeValue,
    })),
  }));

  const permissionGroups = buildRbacMatrixGroups();

  return (
    <RbacWorkspace
      initialRoles={initialRoles}
      initialStaff={initialStaff}
      initialTab={params.tab === "staff" ? "staff" : "roles"}
      permissionGroups={permissionGroups}
    />
  );
}
