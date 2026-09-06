import { redirect } from "next/navigation";
import type { PaymentDomain } from "@/generated/prisma/client";
import { paymentWorkspacePath } from "@/lib/finance/department-access";

export default async function LegacyFinancePaymentsRedirect({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string; status?: string; search?: string; page?: string }>;
}) {
  const query = await searchParams;
  const domain = ["HEALTHCARE", "COMMERCE", "LEARNING"].includes(query.domain ?? "")
    ? query.domain as PaymentDomain
    : null;
  if (!domain) redirect("/admin/finance");

  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.page) params.set("page", query.page);
  const suffix = params.toString();
  const path = paymentWorkspacePath(domain, "manual");
  redirect(suffix ? `${path}?${suffix}` : path);
}
