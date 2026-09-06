import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ appointmentId: string }> },
): Promise<NextResponse> {
  assertSameOrigin(request);
  const path = paymentWorkspacePath("HEALTHCARE", "manual");
  const session = await getCurrentSession();
  if (!session || !canFinanceDomainAction(session.user, "HEALTHCARE", "view")) {
    return financeRedirect(request, path, "error", "Appointment payment access is required.");
  }

  const { appointmentId } = await params;
  return financeRedirect(
    request,
    `${path}?search=${encodeURIComponent(appointmentId)}`,
    "error",
    "Direct appointment payment-status changes are disabled. Record or verify the payment in the auditable appointment payment workspace.",
  );
}
