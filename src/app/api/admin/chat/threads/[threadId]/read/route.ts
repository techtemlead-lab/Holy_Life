import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { canAccessLiveChatDesk, LIVE_CHAT_PERMISSIONS, markThreadReadByStaff } from "@/lib/chat/service";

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
    const ok = await markThreadReadByStaff(threadId);
    if (!ok) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Live chat staff read failed", error);
    return NextResponse.json({ error: "Could not mark read." }, { status: 500 });
  }
}
