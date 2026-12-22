import { notFound, redirect } from "next/navigation";
import { ReceiptDocument } from "@/components/finance/invoice-document";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { canFinanceDomainAction } from "@/lib/finance/department-access";
import { loadAdminFinanceReceipt } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ transactionId: string }> }) {
  const { transactionId } = await params;
  const session = await requireAdminSession(`/admin/finance/receipts/${transactionId}`);
  const receipt = await loadAdminFinanceReceipt(transactionId);
  if (!receipt) notFound();

  const hasDomainView =
    canFinanceDomainAction(session.user, receipt.invoice.domain, "view") ||
    hasPermission(session.user, "system.finance.billing.collect");
  const isDoctorOwner =
    !hasDomainView &&
    (isDoctorUser(session.user) || hasPermission(session.user, "system.finance.doctor-wallet.view")) &&
    receipt.invoice.referenceType === "Appointment" &&
    Boolean(
      await db.appointment.findFirst({
        where: { id: receipt.invoice.referenceId, doctor: { userId: session.user.id } },
        select: { id: true },
      }),
    );

  if (!hasDomainView && !isDoctorOwner) redirect("/admin?error=permission-denied");

  return <ReceiptDocument backHref={`/admin/finance/invoices/${receipt.invoice.accountId}`} receipt={receipt} />;
}
