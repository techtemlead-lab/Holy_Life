import { CommerceOrderStatus } from "@/generated/prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { transitionOrderStatus, updateOrderTracking } from "@/lib/commerce/service";
import { type CommerceOrderState } from "@/lib/commerce/status";
import {
  parseEstimatedDeliveryDate,
  safeAdminOrdersReturnPath,
  sanitizeTrackingUrl,
} from "@/lib/commerce/tracking";
import { optionalText, requiredText } from "@/lib/commerce/validation";
import { createDashboardNotification } from "@/lib/dashboard/notifications";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
): Promise<NextResponse> {
  const { orderId } = await params;
  const defaultPath = `/admin/commerce/orders/${orderId}`;
  let redirectPath = defaultPath;

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "commerce.orders.order.update-status")) {
      return commerceRedirect(request, defaultPath, "error", "Order status permission is required.");
    }

    const form = await readForm(request);
    redirectPath = safeAdminOrdersReturnPath(optionalText(form, "returnTo", 300), defaultPath);

    const intent = optionalText(form, "intent", 30);
    const note = optionalText(form, "note", 500);
    const hasCourierName = form.has("courierName");
    const hasTrackingNumber = form.has("trackingNumber");
    const hasTrackingUrl = form.has("trackingUrl");
    const hasEstimatedDelivery = form.has("estimatedDeliveryAt");

    const courierName = hasCourierName ? optionalText(form, "courierName", 120) : null;
    const trackingNumber = hasTrackingNumber ? optionalText(form, "trackingNumber", 120) : null;
    const trackingUrl = hasTrackingUrl
      ? sanitizeTrackingUrl(optionalText(form, "trackingUrl", 500))
      : null;
    const estimatedDeliveryAt = hasEstimatedDelivery
      ? parseEstimatedDeliveryDate(optionalText(form, "estimatedDeliveryAt", 40))
      : null;

    if (intent === "tracking") {
      const result = await updateOrderTracking({
        orderId,
        actorId: session.user.id,
        courierName,
        trackingNumber,
        trackingUrl,
        estimatedDeliveryAt,
        note,
      });

      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "COMMERCE",
        targetType: "CommerceOrder",
        targetId: result.order.id,
        metadata: {
          type: "TRACKING_UPDATE",
          courierName,
          trackingNumber,
          trackingUrl,
          estimatedDeliveryAt: estimatedDeliveryAt?.toISOString() ?? null,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });

      await createDashboardNotification({
        userId: result.order.userId,
        fallbackEmail: result.order.customerEmail,
        dedupeKey: `order:${result.order.id}:tracking:${trackingNumber ?? courierName ?? Date.now()}`,
        kind: "INFO",
        department: "COMMERCE",
        title: "Shipment tracking updated",
        message: [result.order.code, courierName, trackingNumber].filter(Boolean).join(" · "),
        href: `/dashboard/shopping/orders/detail?code=${encodeURIComponent(result.order.code)}#tracking`,
      });

      return commerceRedirect(request, redirectPath, "success", "Shipment tracking details saved.");
    }

    const next = requiredText(form, "status", 30);
    if (!Object.values(CommerceOrderStatus).includes(next as CommerceOrderStatus)) {
      return commerceRedirect(request, redirectPath, "error", "Order status is invalid.");
    }

    const result = await transitionOrderStatus({
      orderId,
      nextStatus: next as CommerceOrderState,
      actorId: session.user.id,
      note,
      tracking: {
        courierName,
        trackingNumber,
        trackingUrl,
        estimatedDeliveryAt,
        updateCourierName: hasCourierName,
        updateTrackingNumber: hasTrackingNumber,
        updateTrackingUrl: hasTrackingUrl,
        updateEstimatedDeliveryAt: hasEstimatedDelivery,
      },
    });

    if (!result.changed) {
      return commerceRedirect(request, redirectPath, "success", "Order status is unchanged.");
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "COMMERCE",
      targetType: "CommerceOrder",
      targetId: result.order.id,
      metadata: {
        from: result.previousStatus,
        to: next,
        ...(result.order.courierName ? { courierName: result.order.courierName } : {}),
        ...(result.order.trackingNumber ? { trackingNumber: result.order.trackingNumber } : {}),
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    const trackingSnippet = [result.order.courierName, result.order.trackingNumber]
      .filter(Boolean)
      .join(" · ");

    await createDashboardNotification({
      userId: result.order.userId,
      fallbackEmail: result.order.customerEmail,
      dedupeKey: `order:${result.order.id}:status:${next}`,
      kind: next === "CANCELLED" ? "WARNING" : next === "DELIVERED" ? "SUCCESS" : "INFO",
      department: "COMMERCE",
      title: `Order ${next.replaceAll("_", " ").toLowerCase()}`,
      message: trackingSnippet ? `${result.order.code} · ${trackingSnippet}` : result.order.code,
      href: `/dashboard/shopping/orders/detail?code=${encodeURIComponent(result.order.code)}#tracking`,
    });

    return commerceRedirect(
      request,
      redirectPath,
      "success",
      `Order ${result.order.code} moved to ${next}.`,
    );
  } catch (error) {
    console.error("Order status update failed", error);
    return commerceRedirect(
      request,
      redirectPath,
      "error",
      error instanceof Error ? error.message : "Order status could not be updated.",
    );
  }
}
