import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { financeRedirect } from "@/lib/finance/api";
import { canFinanceDomainAction, paymentWorkspacePath } from "@/lib/finance/department-access";
import { PaymentGatewayError, revalidateGatewayAttempt } from "@/lib/payments/gateway/service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<NextResponse> {
  let path = "/admin/finance";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return financeRedirect(request, path, "error", "Admin session is required.");
    }

    const { attemptId } = await params;
    const current = await db.paymentGatewayAttempt.findUnique({
      where: { id: attemptId },
      select: { account: { select: { domain: true } } },
    });
    if (!current) {
      return financeRedirect(request, path, "error", "Gateway payment attempt was not found.");
    }
    path = paymentWorkspacePath(current.account.domain, "online");
    if (!canFinanceDomainAction(session.user, current.account.domain, "gatewayManage")) {
      return financeRedirect(request, path, "error", "Gateway management permission is required for this department.");
    }

    const result = await revalidateGatewayAttempt(attemptId);

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: current.account.domain,
      targetType: "PaymentGatewayAttempt",
      targetId: attemptId,
      metadata: { action: "REVALIDATE", status: result.attempt.status },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return financeRedirect(request, path, "success", `Gateway attempt is ${result.attempt.status.toLowerCase().replaceAll("_", " ")}.`);
  } catch (error) {
    console.error("Gateway attempt revalidation failed", error);
    return financeRedirect(
      request,
      path,
      "error",
      error instanceof PaymentGatewayError ? error.message : "Gateway attempt could not be revalidated.",
    );
  }
}
