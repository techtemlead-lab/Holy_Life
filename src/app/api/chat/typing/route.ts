import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { publishChatThreadEvent, publishStaffChatEvent } from "@/lib/chat/realtime";
import { assertVisitorOwnsThread, resolveChatVisitor } from "@/lib/chat/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const visitor = await resolveChatVisitor(request);
    const json = (await request.json().catch(() => null)) as {
      threadId?: unknown;
      isTyping?: unknown;
    } | null;
    const threadId = typeof json?.threadId === "string" ? json.threadId.trim() : "";
    if (!threadId) return NextResponse.json({ ok: false }, { status: 400 });

    const thread = await assertVisitorOwnsThread(threadId, visitor.user, visitor.guestTokenHash);
    if (!thread) return NextResponse.json({ ok: false }, { status: 404 });

    const event = {
      type: "typing" as const,
      threadId: thread.id,
      by: "customer" as const,
      name: thread.visitorName,
      isTyping: Boolean(json?.isTyping),
    };
    publishChatThreadEvent(thread.id, event);
    publishStaffChatEvent(event);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
