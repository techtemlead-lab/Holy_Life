import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { publishChatThreadEvent, publishStaffChatEvent } from "@/lib/chat/realtime";
import { canAccessLiveChatDesk, LIVE_CHAT_PERMISSIONS } from "@/lib/chat/service";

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
      return NextResponse.json({ ok: false }, { status: 403 });
    }
    const { threadId } = await context.params;
    const json = (await request.json().catch(() => null)) as { isTyping?: unknown } | null;
    const event = {
      type: "typing" as const,
      threadId,
      by: "staff" as const,
      name: session.user.name,
      isTyping: Boolean(json?.isTyping),
    };
    publishChatThreadEvent(threadId, event);
    publishStaffChatEvent(event);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
