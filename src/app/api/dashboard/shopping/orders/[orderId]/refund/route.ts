import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { requiredText } from "@/lib/commerce/validation";
import { createDashboardNotification, notifySuperAdmins } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";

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
    const order = await db.commerceOrder.findFirst({
      where: {
        id: orderId,
        userId: session.user.id,
        status: "DELIVERED",
        paymentStatus: "PAID",
      },
      include: {
        refundRequests: { where: { status: { in: ["REQUESTED", "APPROVED", "COMPLETED"] } } },
      },
    });
    if (!order) {
      return commerceRedirect(request, "/dashboard/shopping/orders", "error", "A fully paid delivered order was not found.");
    }
    if (order.refundRequests.length) {
      return commerceRedirect(
        request,
        `/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}`,
        "error",
        "A refund request already exists for this order.",
      );
    }
    const refund = await db.refundRequest.create({
      data: {
        orderId: order.id,
        userId: session.user.id,
        amount: order.grandTotal,
        reason: requiredText(form, "reason", 1000),
      },
    });
    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "COMMERCE",
      targetType: "RefundRequest",
      targetId: refund.id,
      metadata: { orderId: order.id, amount: refund.amount.toString() },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    await createDashboardNotification({
      userId: session.user.id,
      fallbackEmail: order.customerEmail,
      dedupeKey: `refund:${refund.id}:requested`,
      kind: "INFO",
      department: "COMMERCE",
      title: "Refund request submitted",
      message: `${order.code} · ${order.currency} ${refund.amount.toString()}`,
      href: `/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}`,
    });
    await notifySuperAdmins({
      dedupeKey: `refund:${refund.id}:owner-requested`,
      kind: "ACTION",
      department: "COMMERCE",
      title: "New refund request",
      message: `${order.code} · ${order.currency} ${refund.amount.toString()} · ${refund.reason.slice(0, 160)}`,
      href: `/admin/commerce/orders/returns`,
      excludeUserId: session.user.id,
    });
    return commerceRedirect(
      request,
      `/dashboard/shopping/orders/detail?code=${encodeURIComponent(order.code)}`,
      "success",
      "Full refund request submitted.",
    );
  } catch (error) {
    console.error("Refund request failed", error);
    return commerceRedirect(request, "/dashboard/shopping/orders", "error", "Refund request could not be submitted.");
  }
}
