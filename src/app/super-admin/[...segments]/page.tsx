import { notFound } from "next/navigation";
import { requireSuperAdminSession } from "@/lib/auth/authorization";

export default async function SuperAdminUnknownRoutePage({
  params,
}: {
  params: Promise<{ segments: string[] }>;
}) {
  const { segments } = await params;
  const activePath = `/super-admin/${segments.join("/")}`;
  await requireSuperAdminSession(activePath);
  notFound();
}
