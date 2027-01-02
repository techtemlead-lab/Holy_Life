import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { CommerceError, transitionOrderStatus } from "@/lib/commerce/service";
import { optionalText } from "@/lib/commerce/validation";
import { createDashboardNotification, notifySuperAdmins } from "@/lib/dashboard/notifications";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) return NextResponse.redirect(appUrl("/login?returnTo=/dashboard/shopping/orders"), 303);
  try {
    assertSameOrigin(request);
    const { orderId } = await params;
    const form = await readForm(request);
    const reason = optionalText(form, "reason", 500);
    const result = await transitionOrderStatus({
      orderId,
      nextStatus: "CANCELLED",
      actorId: session.user.id,
      note: reason || "Cancelled by customer.",
      customerUserId: session.user.id,
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "COMMERCE",
      targetType: "CommerceOrder",
      targetId: result.order.id,
      metadata: { from: result.previousStatus, to: "CANCELLED" },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    await createDashboardNotification({
      userId: session.user.id,
      fallbackEmail: result.order.customerEmail,
      dedupeKey: `order:${result.order.id}:status:CANCELLED`,
      kind: "WARNING",
      department: "COMMERCE",
      title: "Order cancelled",
      message: reason ? `${result.order.code} · ${reason}` : result.order.code,
      href: `/dashboard/shopping/orders/detail?code=${encodeURIComponent(result.order.code)}`,
    });
    await notifySuperAdmins({
      dedupeKey: `order:${result.order.id}:owner-cancelled`,
      kind: "WARNING",
      department: "COMMERCE",
      title: "Order cancelled by customer",
      message: reason ? `${result.order.code} · ${reason}` : result.order.code,
      href: `/admin/commerce/orders/${result.order.id}`,
      excludeUserId: session.user.id,
    });
    return commerceRedirect(request, "/dashboard/shopping/orders", "success", `Order ${result.order.code} cancelled.`);
  } catch (error) {
    console.error("Order cancellation failed", error);
    return commerceRedirect(
      request,
      "/dashboard/shopping/orders",
      "error",
      error instanceof CommerceError ? error.message : "Order could not be cancelled.",
    );
  }
}
