import { NextRequest, NextResponse } from "next/server";
import type { SupportTicketPriority, SupportTicketStatus } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";

const STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"] as const;
const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

function resolveSafeReturnPath(rawReturnTo: string, ticketId: string): string {
  const detailPath = `/admin/messages/support/${ticketId}`;
  if (rawReturnTo === "/admin/messages/support") return rawReturnTo;
  if (rawReturnTo === detailPath) return detailPath;
  return detailPath;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ ticketId: string }> },
): Promise<NextResponse> {
  const { ticketId } = await params;
  let redirectPath = `/admin/messages/support/${ticketId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!hasPermission(session.user, "system.messaging.campaign.send") && !session.user.isSuperAdmin)
    ) {
      return appRedirectWithMessage(redirectPath, "error", "Support management permission is required.");
    }

    const form = await readForm(request);
    redirectPath = resolveSafeReturnPath(String(form.get("returnTo") ?? "").trim(), ticketId);

    const rawStatus = String(form.get("status") ?? "").trim();
    const rawPriority = String(form.get("priority") ?? "").trim();
    if (!STATUSES.includes(rawStatus as (typeof STATUSES)[number])) {
      throw new Error("Status is invalid.");
    }
    const status = rawStatus as SupportTicketStatus;

    let priority: SupportTicketPriority | undefined;
    if (rawPriority) {
      if (!PRIORITIES.includes(rawPriority as (typeof PRIORITIES)[number])) {
        throw new Error("Priority is invalid.");
      }
      priority = rawPriority as SupportTicketPriority;
    }

    const ticket = await db.supportTicket.update({
      where: { id: ticketId },
      data: {
        status,
        ...(priority ? { priority } : {}),
        resolvedAt: status === "RESOLVED" || status === "CLOSED" ? new Date() : null,
      },
      select: { userId: true, code: true, priority: true },
    });

    await createDashboardNotification({
      userId: ticket.userId,
      kind: status === "RESOLVED" || status === "CLOSED" ? "SUCCESS" : "INFO",
      department: "SYSTEM",
      dedupeKey: `support-status:${ticketId}:${Date.now()}`,
      title: `Support ticket ${ticket.code}`,
      message: `Ticket status changed to ${status.replaceAll("_", " ")}.`,
      href: `/dashboard/support/${ticketId}`,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "STATUS_CHANGE",
      department: "SYSTEM",
      targetType: "SupportTicket",
      targetId: ticketId,
      metadata: { status, priority: priority ?? ticket.priority },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    const successMessage = priority
      ? "Ticket status and priority updated."
      : `Ticket marked ${status.replaceAll("_", " ").toLowerCase()}.`;
    return appRedirectWithMessage(redirectPath, "success", successMessage);
  } catch (error) {
    console.error("Support status update failed", error);
    return appRedirectWithMessage(
      redirectPath,
      "error",
      error instanceof Error ? error.message : "Status could not be updated.",
    );
  }
}
