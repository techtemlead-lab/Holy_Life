import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { markThreadReadByCustomer, resolveChatVisitor } from "@/lib/chat/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const visitor = await resolveChatVisitor(request);
    const json = (await request.json().catch(() => null)) as { threadId?: unknown } | null;
    const threadId = typeof json?.threadId === "string" ? json.threadId.trim() : "";
    if (!threadId) {
      return NextResponse.json({ error: "Conversation ID is required." }, { status: 400 });
    }

    const updated = await markThreadReadByCustomer({
      threadId,
      user: visitor.user,
      guestTokenHash: visitor.guestTokenHash,
    });
    if (!updated) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Live chat customer read failed", error);
    return NextResponse.json({ error: "Could not mark messages read." }, { status: 500 });
  }
}
