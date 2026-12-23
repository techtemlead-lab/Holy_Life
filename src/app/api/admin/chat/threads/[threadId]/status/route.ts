import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { canAccessLiveChatDesk, LIVE_CHAT_PERMISSIONS, updateStaffChatThread } from "@/lib/chat/service";
import type { ChatStatusValue } from "@/lib/chat/types";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = new Set<ChatStatusValue>(["OPEN", "ASSIGNED", "RESOLVED", "CLOSED"]);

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
      status?: unknown;
      assignedStaffId?: unknown;
    } | null;

    const statusRaw = typeof json?.status === "string" ? json.status.toUpperCase() : undefined;
    const status = statusRaw && ALLOWED_STATUSES.has(statusRaw as ChatStatusValue)
      ? (statusRaw as ChatStatusValue)
      : undefined;
    const assignedStaffId =
      json?.assignedStaffId === null
        ? null
        : typeof json?.assignedStaffId === "string"
          ? json.assignedStaffId.trim() || null
          : undefined;

    if (!status && assignedStaffId === undefined) {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }

    const result = await updateStaffChatThread({
      threadId,
      staffUser: session.user,
      status,
      assignedStaffId,
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "SYSTEM",
      targetType: "LiveChatThread",
      targetId: threadId,
      metadata: { status: result.thread.status, assignedStaffId: result.thread.assignedStaffId },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update conversation.";
    return NextResponse.json({ error: message }, { status: message === "Conversation not found." ? 404 : 500 });
  }
}
