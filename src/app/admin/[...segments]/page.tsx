import { notFound } from "next/navigation";
import { requireAdminSession, requirePermission } from "@/lib/auth/authorization";
import { permissionForAdminPath } from "@/lib/rbac/navigation";

export default async function AdminUnknownRoutePage({
  params,
}: {
  params: Promise<{ segments: string[] }>;
}) {
  const { segments } = await params;
  const activePath = `/admin/${segments.join("/")}`;
  const permission = permissionForAdminPath(activePath);

  if (permission) await requirePermission(permission, activePath);
  else await requireAdminSession(activePath);

  notFound();
}
