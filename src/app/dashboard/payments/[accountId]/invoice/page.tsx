import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/finance/invoice-document";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { loadFinanceInvoice } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const session = await requireAuthenticatedSession(`/dashboard/payments/${accountId}/invoice`);
  const ownsAccount = await db.paymentAccount.findFirst({
    where: { id: accountId, userId: session.user.id },
    select: { id: true },
  });
  if (!ownsAccount) notFound();

  const invoice = await loadFinanceInvoice(accountId);
  if (!invoice || invoice.accountId !== accountId) notFound();

  return (
    <InvoiceDocument
      backHref="/dashboard/payments"
      invoice={invoice}
      receiptBaseHref={`/dashboard/payments/${accountId}/receipts`}
    />
  );
}
