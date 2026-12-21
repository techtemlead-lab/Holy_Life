import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { loadFinanceInvoice, loadFinanceReceipt } from "@/lib/finance/invoice";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const { accountId } = await params;
  const owns = await db.paymentAccount.findFirst({
    where: { id: accountId, userId: session.user.id },
    select: { id: true },
  });
  if (!owns) {
    return NextResponse.json({ error: "Payment account not found." }, { status: 404 });
  }

  const transactionId = request.nextUrl.searchParams.get("transactionId")?.trim() || "";
  if (transactionId) {
    const receipt = await loadFinanceReceipt(accountId, transactionId);
    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
    }
    return NextResponse.json(
      { kind: "receipt", receipt },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const invoice = await loadFinanceInvoice(accountId);
  if (!invoice || invoice.accountId !== accountId) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  return NextResponse.json(
    { kind: "invoice", invoice },
    { headers: { "Cache-Control": "no-store" } },
  );
}
