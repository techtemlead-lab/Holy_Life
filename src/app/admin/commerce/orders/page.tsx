import { AdminOrderList } from "@/components/commerce/admin-order-list";
import { requirePermission } from "@/lib/auth/authorization";
import { parsePageNumber } from "@/lib/commerce/pagination";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    status?: string;
    payment?: string;
    method?: string;
    range?: string;
    page?: string;
  }>;
}) {
  await requirePermission("commerce.orders.order.view", "/admin/commerce/orders");
  const q = await searchParams;
  return (
    <AdminOrderList
      error={q.error}
      method={q.method ?? ""}
      mode="all"
      page={parsePageNumber(q.page)}
      payment={q.payment ?? ""}
      query={q.q ?? ""}
      range={q.range ?? ""}
      status={q.status ?? ""}
      success={q.success}
    />
  );
}
