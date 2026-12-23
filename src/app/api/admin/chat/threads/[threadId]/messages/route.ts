import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { canAccessLiveChatDesk, LIVE_CHAT_PERMISSIONS, sendStaffReply } from "@/lib/chat/service";
import { sanitizeChatAttachmentUrl, sanitizeChatBody } from "@/lib/chat/types";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ threadId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!session.user.isSuperAdmin &&
        !LIVE_CHAT_PERMISSIONS.some((perm) => hasPermission(session.user, perm)) &&
        !canAccessLiveChatDesk(session.user))
    ) {
      return NextResponse.json({ error: "Permission denied." }, { status: 403 });
    }

    const { threadId } = await context.params;
    const json = (await request.json().catch(() => null)) as {
      body?: unknown;
      attachmentUrl?: unknown;
    } | null;
    const body = sanitizeChatBody(json?.body);
    const attachmentUrl = sanitizeChatAttachmentUrl(json?.attachmentUrl);

    if (!body && !attachmentUrl) {
      return NextResponse.json({ error: "Enter a reply or attach an image." }, { status: 400 });
    }

    const result = await sendStaffReply({
      threadId,
      staffUser: session.user,
      body,
      attachmentUrl,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "SYSTEM",
      targetType: "LiveChatMessage",
      targetId: result.message.id,
      metadata: { threadId, threadCode: result.thread.code },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send reply.";
    return NextResponse.json({ error: message }, { status: message === "Conversation not found." ? 404 : 500 });
  }
}
