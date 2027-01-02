import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/auth/audit";
import { notifySuperAdmins } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { generateSupportTicketCode, requiredSupportText, supportChoice } from "@/lib/support/validation";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

const CATEGORIES = ["GENERAL", "ACCOUNT", "APPOINTMENT", "ORDER", "COURSE", "PAYMENT"] as const;
const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

async function createTicketCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateSupportTicketCode();
    const exists = await db.supportTicket.findUnique({ where: { code }, select: { id: true } });
    if (!exists) return code;
  }
  throw new Error("Could not allocate a support ticket code. Try again.");
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/dashboard/support";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return appRedirectWithMessage("/login", "error", "Sign in to contact support.", { returnTo: path });
    const runtimeSettings = await applicationRuntimeSettings();
    if (!runtimeSettings.supportTicketsEnabled) throw new Error("Support ticket creation is currently disabled.");
    const openCount = await db.supportTicket.count({ where: { userId: session.user.id, status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_USER"] } } });
    if (openCount >= runtimeSettings.maxOpenSupportTicketsPerMember) throw new Error(`You already have ${openCount} open support tickets. Reply to an existing ticket before creating another.`);
    const form = await readForm(request);
    const subject = requiredSupportText(form, "subject", 180);
    const message = requiredSupportText(form, "message", 4000);
    const category = supportChoice(form, "category", CATEGORIES, "GENERAL");
    const priority = supportChoice(form, "priority", PRIORITIES, "NORMAL");
    const code = await createTicketCode();
    const ticket = await db.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({ data: { code, userId: session.user.id, subject, category, priority } });
      await tx.supportMessage.create({ data: { ticketId: created.id, authorUserId: session.user.id, body: message } });
      return created;
    });
    await writeAuditLog({ actorId: session.user.id, action: "CREATE", department: "SYSTEM", targetType: "SupportTicket", targetId: ticket.id, metadata: { code, category, priority }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    await notifySuperAdmins({
      dedupeKey: `support-ticket:${ticket.id}:owner-created`,
      kind: "ACTION",
      department: "SYSTEM",
      title: `New support ticket · ${code}`,
      message: `${subject}\n\n${message.slice(0, 400)}`,
      href: `/admin/messages/support/${ticket.id}`,
      excludeUserId: session.user.id,
    });
    return appRedirectWithMessage(`/dashboard/support/${ticket.id}`, "success", "Support ticket created.");
  } catch (error) {
    console.error("Support ticket creation failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Support ticket could not be created.");
  }
}
