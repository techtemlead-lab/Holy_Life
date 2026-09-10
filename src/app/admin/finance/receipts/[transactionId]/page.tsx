import { notFound, redirect } from "next/navigation";
import { ReceiptDocument } from "@/components/finance/invoice-document";
import { requireAdminSession } from "@/lib/auth/authorization";
import { canFinanceDomainAction } from "@/lib/finance/department-access";
import { loadAdminFinanceReceipt } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ transactionId: string }> }) {
  const { transactionId } = await params;
  const session = await requireAdminSession(`/admin/finance/receipts/${transactionId}`);
  const receipt = await loadAdminFinanceReceipt(transactionId);
  if (!receipt) notFound();
  if (!canFinanceDomainAction(session.user, receipt.invoice.domain, "view")) redirect("/admin?error=permission-denied");

  return <ReceiptDocument backHref={`/admin/finance/invoices/${receipt.invoice.accountId}`} receipt={receipt} />;
}
