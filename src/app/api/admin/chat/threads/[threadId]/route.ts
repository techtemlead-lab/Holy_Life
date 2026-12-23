import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessLiveChatDesk, getStaffChatThreadDetail } from "@/lib/chat/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ threadId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || !canAccessLiveChatDesk(session.user)) {
    return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  }
  const { threadId } = await context.params;
  const detail = await getStaffChatThreadDetail(threadId);
  if (!detail) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ...detail });
}
