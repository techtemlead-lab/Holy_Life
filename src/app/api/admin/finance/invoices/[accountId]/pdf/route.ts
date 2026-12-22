import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { getCurrentSession, hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { canFinanceDomainAction } from "@/lib/finance/department-access";
import { loadFinanceInvoice } from "@/lib/finance/invoice";
import { buildFinanceInvoicePdf } from "@/lib/finance/pdf";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> },
): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) return Response.json({ error: "Sign in is required." }, { status: 401 });

  const { accountId } = await params;
  const invoice = await loadFinanceInvoice(accountId);
  if (!invoice) return Response.json({ error: "Invoice not found." }, { status: 404 });

  const isDoctorOwner =
    (isDoctorUser(session.user) || hasPermission(session.user, "system.finance.doctor-wallet.view")) &&
    invoice.referenceType === "Appointment" &&
    Boolean(
      await db.appointment.findFirst({
        where: { id: invoice.referenceId, doctor: { userId: session.user.id } },
        select: { id: true },
      }),
    );

  const isAllowed =
    canFinanceDomainAction(session.user, invoice.domain, "view") ||
    hasPermission(session.user, "system.finance.billing.collect") ||
    isDoctorOwner;

  if (!isAllowed) {
    return Response.json({ error: "Invoice access denied." }, { status: 403 });
  }

  await writeAuditLog({
    actorId: session.user.id,
    action: "EXPORT",
    department: invoice.domain === "HEALTHCARE" ? "HEALTHCARE" : "SYSTEM",
    targetType: "FinanceInvoicePdf",
    targetId: accountId,
    metadata: { invoiceNumber: invoice.invoiceNumber, referenceCode: invoice.referenceCode },
  });

  const pdfBytes = buildFinanceInvoicePdf(invoice);
  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
