import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import {
  generateSupportTicketCode,
  requiredSupportText,
  supportChoice,
} from "@/lib/support/validation";

const CATEGORIES = ["GENERAL", "ACCOUNT", "APPOINTMENT", "ORDER", "COURSE", "PAYMENT"] as const;
const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

async function createUniqueTicketCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateSupportTicketCode();
    const existing = await db.supportTicket.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  throw new Error("Could not allocate a unique support ticket code. Please try again.");
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const fallbackPath = "/admin/messages/support";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!hasPermission(session.user, "system.messaging.campaign.send") && !session.user.isSuperAdmin)
    ) {
      return appRedirectWithMessage(fallbackPath, "error", "Support management permission is required.");
    }

    const form = await readForm(request);
    const memberId = String(form.get("memberId") ?? "").trim();
    if (!memberId) throw new Error("Please select a member for this support ticket.");

    const member = await db.user.findFirst({
      where: { id: memberId, status: "ACTIVE" },
      select: { id: true, name: true },
    });
    if (!member) throw new Error("Selected member account was not found or is inactive.");

    const subject = requiredSupportText(form, "subject", 180);
    const message = requiredSupportText(form, "message", 4000);
    const category = supportChoice(form, "category", CATEGORIES, "GENERAL");
    const priority = supportChoice(form, "priority", PRIORITIES, "NORMAL");
    const code = await createUniqueTicketCode();

    const ticket = await db.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({
        data: {
          code,
          userId: member.id,
          subject,
          category,
          priority,
          status: "OPEN",
          lastMessageAt: new Date(),
        },
        select: { id: true, code: true },
      });

      await tx.supportMessage.create({
        data: {
          ticketId: created.id,
          authorUserId: session.user.id,
          body: message,
          isStaff: true,
        },
      });

      return created;
    });

    await createDashboardNotification({
      userId: member.id,
      kind: "ACTION",
      department: "SYSTEM",
      dedupeKey: `support-staff-open:${ticket.id}`,
      title: `Support ticket opened · ${ticket.code}`,
      message: `Our team opened a support ticket for you: ${subject}`,
      href: `/dashboard/support/${ticket.id}`,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "SYSTEM",
      targetType: "SupportTicket",
      targetId: ticket.id,
      metadata: {
        code: ticket.code,
        memberId: member.id,
        category,
        priority,
        createdByStaff: true,
      },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return appRedirectWithMessage(
      `/admin/messages/support/${ticket.id}`,
      "success",
      "Support ticket created for member.",
    );
  } catch (error) {
    console.error("Admin support ticket creation failed", error);
    return appRedirectWithMessage(
      fallbackPath,
      "error",
      error instanceof Error ? error.message : "Support ticket could not be created.",
    );
  }
}
