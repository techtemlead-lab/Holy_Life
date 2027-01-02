import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { notifySuperAdmins } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { requiredSupportText } from "@/lib/support/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }): Promise<NextResponse> {
  const { ticketId } = await params;
  const path = `/dashboard/support/${ticketId}`;
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return appRedirectWithMessage("/login", "error", "Sign in to reply.", { returnTo: path });
    const form = await readForm(request);
    const message = requiredSupportText(form, "message", 4000);
    const ticket = await db.supportTicket.findFirst({ where: { id: ticketId, userId: session.user.id, status: { not: "CLOSED" } }, select: { id: true, status: true, code: true } });
    if (!ticket) throw new Error("This support ticket is unavailable or closed.");
    await db.$transaction([
      db.supportMessage.create({ data: { ticketId, authorUserId: session.user.id, body: message } }),
      db.supportTicket.update({ where: { id: ticketId }, data: { status: "OPEN", lastMessageAt: new Date(), resolvedAt: null } }),
    ]);
    await notifySuperAdmins({
      dedupeKey: `support-reply:${ticketId}:${Date.now()}`,
      kind: "ACTION",
      department: "SYSTEM",
      title: `Customer replied · ${ticket.code}`,
      message: message.slice(0, 500),
      href: `/admin/messages/support/${ticketId}`,
      excludeUserId: session.user.id,
    });
    return appRedirectWithMessage(path, "success", "Reply sent.");
  } catch (error) {
    console.error("Support reply failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "Reply could not be sent.");
  }
}
