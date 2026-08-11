import { notFound } from "next/navigation";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";

export default async function DashboardUnknownRoutePage({
  params,
}: {
  params: Promise<{ segments: string[] }>;
}) {
  const { segments } = await params;
  const activePath = `/dashboard/${segments.join("/")}`;
  await requireAuthenticatedSession(activePath);
  notFound();
}
