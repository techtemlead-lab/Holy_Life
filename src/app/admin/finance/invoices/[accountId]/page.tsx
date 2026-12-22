import { notFound, redirect } from "next/navigation";
import { InvoiceDocument } from "@/components/finance/invoice-document";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { loadFinanceInvoice } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const session = await requireAdminSession(`/admin/finance/invoices/${accountId}`);
  const invoice = await loadFinanceInvoice(accountId);
  if (!invoice) notFound();

  const hasDomainView =
    canFinanceDomainAction(session.user, invoice.domain, "view") ||
    hasPermission(session.user, "system.finance.billing.collect");
  const isDoctorOwner =
    !hasDomainView &&
    (isDoctorUser(session.user) || hasPermission(session.user, "system.finance.doctor-wallet.view")) &&
    invoice.referenceType === "Appointment" &&
    Boolean(
      await db.appointment.findFirst({
        where: { id: invoice.referenceId, doctor: { userId: session.user.id } },
        select: { id: true },
      }),
    );

  if (!hasDomainView && !isDoctorOwner) redirect("/admin?error=permission-denied");

  return (
    <InvoiceDocument
      backHref={hasDomainView ? paymentWorkspacePath(invoice.domain, "manual") : "/admin/healthcare/finance"}
      invoice={invoice}
      pdfHref={`/api/admin/finance/invoices/${accountId}/pdf`}
      receiptBaseHref="/admin/finance/receipts"
    />
  );
}
