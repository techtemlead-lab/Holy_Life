import { notFound } from "next/navigation";
import { ReceiptDocument } from "@/components/finance/invoice-document";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { loadFinanceReceipt } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ accountId: string; transactionId: string }> }) {
  const { accountId, transactionId } = await params;
  const session = await requireAuthenticatedSession(`/dashboard/payments/${accountId}/receipts/${transactionId}`);
  const ownership = await db.paymentAccount.findFirst({
    where: { id: accountId, userId: session.user.id },
    select: { id: true },
  });
  if (!ownership) notFound();

  const receipt = await loadFinanceReceipt(accountId, transactionId);
  if (!receipt) notFound();
  return <ReceiptDocument backHref={`/dashboard/payments/${accountId}/invoice`} receipt={receipt} />;
}
