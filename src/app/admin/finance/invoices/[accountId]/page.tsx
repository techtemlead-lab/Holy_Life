import { notFound, redirect } from "next/navigation";
import { InvoiceDocument } from "@/components/finance/invoice-document";
import { requireAdminSession } from "@/lib/auth/authorization";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { loadFinanceInvoice } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const session = await requireAdminSession(`/admin/finance/invoices/${accountId}`);
  const invoice = await loadFinanceInvoice(accountId);
  if (!invoice) notFound();
  if (!canFinanceDomainAction(session.user, invoice.domain, "view")) redirect("/admin?error=permission-denied");

  return (
    <InvoiceDocument
      backHref={paymentWorkspacePath(invoice.domain, "manual")}
      invoice={invoice}
      receiptBaseHref="/admin/finance/receipts"
    />
  );
}
