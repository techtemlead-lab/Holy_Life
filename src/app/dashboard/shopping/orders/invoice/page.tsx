import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/finance/invoice-document";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { loadCommerceOrderInvoiceForUser } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const session = await requireAuthenticatedSession("/dashboard/shopping/orders/invoice");
  const query = await searchParams;
  if (!query.code) notFound();
  const invoice = await loadCommerceOrderInvoiceForUser(session.user.id, query.code);
  if (!invoice) notFound();

  return (
    <InvoiceDocument
      backHref={`/dashboard/shopping/orders/detail?code=${encodeURIComponent(query.code)}`}
      invoice={invoice}
      receiptBaseHref={invoice.accountId ? `/dashboard/payments/${invoice.accountId}/receipts` : undefined}
    />
  );
}
