import { NextRequest, NextResponse } from "next/server";
import { getActiveIpBlock } from "@/lib/auth/ip-guard";
import { assertSameOrigin, clientIp } from "@/lib/auth/request";
import { consumeChatRateLimit } from "@/lib/chat/realtime";
import { resolveChatVisitor, sendVisitorMessage } from "@/lib/chat/service";
import { sanitizeChatAttachmentUrl, sanitizeChatBody } from "@/lib/chat/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const ip = clientIp(request);
    const activeBlock = await getActiveIpBlock(ip);
    if (activeBlock.blocked) {
      return NextResponse.json({ error: "Your IP is temporarily blocked." }, { status: 429 });
    }

    const visitor = await resolveChatVisitor(request);
    const rateKey = visitor.user ? `chat-msg:u:${visitor.user.id}` : `chat-msg:ip:${ip ?? "anon"}`;
    const rate = consumeChatRateLimit(rateKey, 20);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Sending too fast. Please wait ${rate.retryAfterSeconds}s.` },
        { status: 429 },
      );
    }

    const json = (await request.json().catch(() => null)) as {
      threadId?: unknown;
      body?: unknown;
      attachmentUrl?: unknown;
    } | null;

    const threadId = typeof json?.threadId === "string" ? json.threadId.trim() : "";
    const body = sanitizeChatBody(json?.body);
    const attachmentUrl = sanitizeChatAttachmentUrl(json?.attachmentUrl);

    if (!threadId) {
      return NextResponse.json({ error: "Conversation ID is required." }, { status: 400 });
    }
    if (!body && !attachmentUrl) {
      return NextResponse.json({ error: "Enter a message or attach an image." }, { status: 400 });
    }

    const result = await sendVisitorMessage({
      threadId,
      user: visitor.user,
      guestTokenHash: visitor.guestTokenHash,
      visitorIp: ip,
      body,
      attachmentUrl,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send message.";
    const status = message === "Conversation not found." ? 404 : message.includes("closed") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
