import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/finance/invoice-document";
import { requirePermission } from "@/lib/auth/authorization";
import { loadCommerceOrderInvoiceForAdmin } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  await requirePermission("commerce.orders.order.view", `/admin/commerce/orders/${orderId}/invoice`);
  const invoice = await loadCommerceOrderInvoiceForAdmin(orderId);
  if (!invoice) notFound();

  return (
    <InvoiceDocument
      backHref={`/admin/commerce/orders/${orderId}`}
      invoice={invoice}
      receiptBaseHref="/admin/finance/receipts"
    />
  );
}
