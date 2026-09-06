import { redirect } from "next/navigation";
import type { PaymentDomain } from "@/generated/prisma/client";
import { paymentWorkspacePath } from "@/lib/finance/department-access";

export default async function LegacyGatewayPaymentsRedirect({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string }>;
}) {
  const query = await searchParams;
  const domain = ["HEALTHCARE", "COMMERCE", "LEARNING"].includes(query.domain ?? "")
    ? query.domain as PaymentDomain
    : null;
  redirect(domain ? paymentWorkspacePath(domain, "online") : "/admin/finance");
}
