import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
): Promise<NextResponse> {
  assertSameOrigin(request);
  const path = paymentWorkspacePath("COMMERCE", "manual");
  const session = await getCurrentSession();
  if (!session || !canFinanceDomainAction(session.user, "COMMERCE", "view")) {
    return financeRedirect(request, path, "error", "E-commerce payment access is required.");
  }

  const { orderId } = await params;
  return financeRedirect(
    request,
    `${path}?search=${encodeURIComponent(orderId)}`,
    "error",
    "Direct order payment-status changes are disabled. Record or verify the payment in the auditable E-commerce payment workspace.",
  );
}
